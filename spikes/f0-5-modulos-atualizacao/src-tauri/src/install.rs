//! Instalador de módulo em etapas, com quarentena e reversão (Tarefa 6).
//!
//! Ordem obrigatória (design.md §4; Seção 6 item 5; Seção 21 "Instalação em
//! etapas"), tratando o `.plotfast-module` como entrada **não confiável**:
//!   1. baixar o asset para uma pasta **temporária**;
//!   2. conferir **SHA-256** contra o `registry.json`;
//!   3. conferir a **assinatura** do pacote (Ed25519) com a pública de módulos;
//!   4. **ZIP seguro**: `validate_header_consistency` (corrige a divergência
//!      header local × diretório central, RUSTSEC-2026-0548) + extração com
//!      checagem de path traversal; validar `manifest.json`;
//!   5. **filtro de compatibilidade** (`engines.plotfast` vs. versão do app);
//!   6. só então trocar a versão ativa (somente leitura), guardando a anterior.
//!
//! Falha em 2–4 ⇒ **quarentena** (pasta separada) + mensagem clara, sem ativar.
//! Incompatível (5) ⇒ **não instala** e sugere atualizar o app (não é quarentena).
//! Reverter ⇒ reativa a `previous` **sem baixar nada**.

use crate::registry::{self, verify_signature};
use sha2::{Digest, Sha256};
use std::io::Read;
use std::path::{Component, Path, PathBuf};

/// Etapa alcançada / onde parou. Serializa em kebab-case para a UI.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Stage {
    Sha256Checked,
    SignatureChecked,
    Unpacked,
    ManifestValidated,
    Activated,
    Quarantined,
    Incompatible,
}

impl Stage {
    pub fn as_str(self) -> &'static str {
        match self {
            Stage::Sha256Checked => "sha256-checked",
            Stage::SignatureChecked => "signature-checked",
            Stage::Unpacked => "unpacked",
            Stage::ManifestValidated => "manifest-validated",
            Stage::Activated => "activated",
            Stage::Quarantined => "quarantined",
            Stage::Incompatible => "incompatible",
        }
    }
}

/// Resultado de uma operação de instalação/reversão (campos espelham o TS).
#[derive(Debug)]
pub struct Outcome {
    pub id: String,
    pub version: String,
    pub stage: Stage,
    pub message: String,
    pub previous_version: Option<String>,
}

#[derive(Debug)]
pub enum InstallError {
    Registry(String),
    Http(String),
    /// Quarentena: a etapa que falhou + mensagem clara.
    Quarantined(Stage, String),
    /// Compat: engines.plotfast não cobre o app.
    Incompatible(String),
    Io(String),
    NotFound(String),
}

impl std::fmt::Display for InstallError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            InstallError::Registry(e) => write!(f, "registro: {e}"),
            InstallError::Http(e) => write!(f, "download: {e}"),
            InstallError::Quarantined(s, m) => {
                write!(f, "pacote em quarentena na etapa {}: {m}", s.as_str())
            }
            InstallError::Incompatible(m) => write!(f, "{m}"),
            InstallError::Io(e) => write!(f, "io: {e}"),
            InstallError::NotFound(e) => write!(f, "{e}"),
        }
    }
}

fn sha256_hex(bytes: &[u8]) -> String {
    let mut h = Sha256::new();
    h.update(bytes);
    hex::encode(h.finalize())
}

/// Localiza a entrada do registro por id + a assinatura do pacote, numa única
/// busca com a assinatura do índice já validada (sem segundo GET não confiável).
fn find_entry(base_url: &str, id: &str) -> Result<(crate::ModuleEntry, String), InstallError> {
    registry::entry_with_pkg_signature(base_url, registry::APP_VERSION, id)
        .map_err(|e| InstallError::Registry(e.to_string()))?
        .ok_or_else(|| InstallError::NotFound(format!("módulo {id} não está no registro")))
}

/// Baixa o asset (bytes do ZIP) da URL do registro. Sem API do GitHub.
fn download(url: &str) -> Result<Vec<u8>, InstallError> {
    let agent = ureq::Agent::config_builder()
        .http_status_as_error(false)
        .build()
        .new_agent();
    let mut resp = agent
        .get(url)
        .call()
        .map_err(|e| InstallError::Http(e.to_string()))?;
    if resp.status().as_u16() != 200 {
        return Err(InstallError::Http(format!(
            "status {}",
            resp.status().as_u16()
        )));
    }
    let mut buf = Vec::new();
    resp.body_mut()
        .as_reader()
        .read_to_end(&mut buf)
        .map_err(|e| InstallError::Http(e.to_string()))?;
    Ok(buf)
}

/// Move os bytes do pacote recusado para a quarentena e devolve o erro de etapa.
fn quarantine(data_dir: &Path, id: &str, bytes: &[u8], stage: Stage, msg: &str) -> InstallError {
    let qdir = data_dir.join("quarantine");
    let _ = std::fs::create_dir_all(&qdir);
    let qpath = qdir.join(format!("{id}-{}.rejeitado", stage.as_str()));
    let _ = std::fs::write(&qpath, bytes);
    InstallError::Quarantined(stage, msg.to_string())
}

/// Caminho da versão ativa / anterior de um módulo sob o data dir.
fn active_dir(data_dir: &Path, id: &str) -> PathBuf {
    data_dir.join("modules").join(id).join("active")
}
fn previous_dir(data_dir: &Path, id: &str) -> PathBuf {
    data_dir.join("modules").join(id).join("previous")
}
fn version_marker(dir: &Path) -> PathBuf {
    dir.join(".version")
}

fn read_version(dir: &Path) -> Option<String> {
    std::fs::read_to_string(version_marker(dir))
        .ok()
        .map(|s| s.trim().to_string())
}

/// Extrai o ZIP **com segurança** num diretório destino: valida a consistência
/// dos headers (local × central) e recusa qualquer caminho fora do destino
/// (path traversal / absolutos). Devolve o conteúdo de `manifest.json`.
fn safe_extract(zip_bytes: &[u8], dest: &Path) -> Result<String, String> {
    let reader = std::io::Cursor::new(zip_bytes);
    let mut archive = zip::ZipArchive::new(reader).map_err(|e| format!("abrir ZIP: {e}"))?;

    // Segurança do ZIP não confiável: cobre a divergência header local × central
    // (RUSTSEC-2026-0548) antes de escrever qualquer byte.
    archive
        .validate_header_consistency()
        .map_err(|e| format!("consistência de headers: {e}"))?;

    std::fs::create_dir_all(dest).map_err(|e| e.to_string())?;
    let mut manifest = None;

    for i in 0..archive.len() {
        let mut file = archive.by_index(i).map_err(|e| e.to_string())?;
        // Nome bruto (para mensagens) e nome seguro (confinado ao destino).
        let raw_name = file.name().map(|c| c.into_owned()).unwrap_or_default();
        let is_dir = file.is_dir();
        let name = file
            .enclosed_name()
            .ok_or_else(|| format!("nome de entrada inseguro: {raw_name}"))?;

        // Dupla checagem: nenhum componente `..` ou raiz absoluta.
        if name.components().any(|c| {
            matches!(
                c,
                Component::ParentDir | Component::RootDir | Component::Prefix(_)
            )
        }) {
            return Err(format!("entrada com caminho inseguro: {raw_name}"));
        }

        let outpath = dest.join(&name);
        let is_manifest = name == Path::new("manifest.json");
        if is_dir {
            std::fs::create_dir_all(&outpath).map_err(|e| e.to_string())?;
            continue;
        }
        if let Some(parent) = outpath.parent() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        let mut contents = Vec::new();
        file.read_to_end(&mut contents).map_err(|e| e.to_string())?;
        if is_manifest {
            manifest = Some(String::from_utf8_lossy(&contents).into_owned());
        }
        std::fs::write(&outpath, &contents).map_err(|e| e.to_string())?;
    }

    manifest.ok_or_else(|| "manifest.json ausente no pacote".to_string())
}

/// Marca um diretório (e tudo dentro) como **somente leitura** (sem admin).
fn set_readonly_recursive(dir: &Path) -> std::io::Result<()> {
    for entry in std::fs::read_dir(dir)? {
        let p = entry?.path();
        if p.is_dir() {
            set_readonly_recursive(&p)?;
        } else {
            let mut perms = std::fs::metadata(&p)?.permissions();
            perms.set_readonly(true);
            std::fs::set_permissions(&p, perms)?;
        }
    }
    Ok(())
}

/// Limpa um diretório tornando-o gravável antes (necessário no Windows p/ apagar
/// arquivos que nós mesmos marcamos somente leitura ao instalar).
// `set_readonly(false)` é intencional aqui: no Windows o bit só-leitura impede
// apagar o próprio arquivo; limpamos antes de remover nossos diretórios de
// módulo. Não é uma permissão de segurança de conteúdo de terceiros.
#[allow(clippy::permissions_set_readonly_false)]
fn remove_dir_all_rw(dir: &Path) -> std::io::Result<()> {
    if !dir.exists() {
        return Ok(());
    }
    fn clear(dir: &Path) -> std::io::Result<()> {
        for entry in std::fs::read_dir(dir)? {
            let p = entry?.path();
            if p.is_dir() {
                clear(&p)?;
            } else {
                let mut perms = std::fs::metadata(&p)?.permissions();
                if perms.readonly() {
                    perms.set_readonly(false);
                    std::fs::set_permissions(&p, perms)?;
                }
            }
        }
        Ok(())
    }
    clear(dir)?;
    std::fs::remove_dir_all(dir)
}

/// Instala (ou atualiza) o módulo `id` em etapas. `data_dir` é a pasta de dados
/// do usuário (no spike, um diretório de teste).
pub fn install(base_url: &str, data_dir: &Path, id: &str) -> Result<Outcome, InstallError> {
    let (entry, pkg_sig) = find_entry(base_url, id)?;

    // 5 (adiantado como pré-filtro): incompatível ⇒ não instala, sugere atualizar.
    if !registry::range_matches(&entry.engines_plotfast, registry::APP_VERSION) {
        return Err(InstallError::Incompatible(format!(
            "módulo {} v{} exige plotfast {}; o app é {} — atualize o app primeiro",
            entry.id,
            entry.version,
            entry.engines_plotfast,
            registry::APP_VERSION
        )));
    }

    // 1. baixar para memória (temp lógico).
    let zip_bytes = download(&entry.url)?;

    // 2. SHA-256 vs. registry.
    let got = sha256_hex(&zip_bytes);
    if !got.eq_ignore_ascii_case(&entry.sha256) {
        return Err(quarantine(
            data_dir,
            id,
            &zip_bytes,
            Stage::Sha256Checked,
            &format!(
                "SHA-256 divergente (esperado {}, obtido {got})",
                entry.sha256
            ),
        ));
    }

    // 3. assinatura do pacote (Ed25519) sobre os bytes do ZIP.
    if !verify_signature(&zip_bytes, &pkg_sig) {
        return Err(quarantine(
            data_dir,
            id,
            &zip_bytes,
            Stage::SignatureChecked,
            "assinatura do pacote inválida",
        ));
    }

    // 4. ZIP seguro + validar manifest.
    let tmp = data_dir.join("tmp").join(format!("{id}-{}", entry.version));
    let _ = remove_dir_all_rw(&tmp);
    let manifest_str = match safe_extract(&zip_bytes, &tmp) {
        Ok(m) => m,
        Err(e) => {
            let _ = remove_dir_all_rw(&tmp);
            return Err(quarantine(data_dir, id, &zip_bytes, Stage::Unpacked, &e));
        }
    };
    let manifest: serde_json::Value = match serde_json::from_str(&manifest_str) {
        Ok(v) => v,
        Err(e) => {
            let _ = remove_dir_all_rw(&tmp);
            return Err(quarantine(
                data_dir,
                id,
                &zip_bytes,
                Stage::ManifestValidated,
                &format!("manifest.json inválido: {e}"),
            ));
        }
    };
    // Identidade e faixa de compatibilidade do pacote precisam concordar com
    // o registro assinado; não confiar apenas no filtro aplicado ao registry.
    let man_id = manifest.get("id").and_then(|v| v.as_str()).unwrap_or("");
    let man_engine = manifest
        .get("engines")
        .and_then(|v| v.get("plotfast"))
        .and_then(|v| v.as_str())
        .unwrap_or("");
    if man_id != entry.id
        || man_engine.is_empty()
        || man_engine != entry.engines_plotfast
        || !registry::range_matches(man_engine, registry::APP_VERSION)
    {
        let _ = remove_dir_all_rw(&tmp);
        return Err(quarantine(
            data_dir,
            id,
            &zip_bytes,
            Stage::ManifestValidated,
            &format!(
                "id/engines.plotfast do manifesto não correspondem ao registro ou ao app (id={man_id}, engines.plotfast={man_engine})"
            ),
        ));
    }
    // version do manifesto == version do registro (coerência com a tag).
    let man_ver = manifest
        .get("version")
        .and_then(|v| v.as_str())
        .unwrap_or("");
    if man_ver != entry.version {
        let _ = remove_dir_all_rw(&tmp);
        return Err(quarantine(
            data_dir,
            id,
            &zip_bytes,
            Stage::ManifestValidated,
            &format!(
                "version do manifesto ({man_ver}) != registro ({})",
                entry.version
            ),
        ));
    }

    // 6. trocar a versão ativa, guardando a anterior.
    let active = active_dir(data_dir, id);
    let previous = previous_dir(data_dir, id);
    let prev_version = read_version(&active);

    if active.exists() {
        // guarda a anterior (sobrescreve a previous antiga).
        let _ = remove_dir_all_rw(&previous);
        std::fs::create_dir_all(previous.parent().unwrap())
            .map_err(|e| InstallError::Io(e.to_string()))?;
        std::fs::rename(&active, &previous).map_err(|e| InstallError::Io(e.to_string()))?;
    }
    std::fs::create_dir_all(active.parent().unwrap())
        .map_err(|e| InstallError::Io(e.to_string()))?;
    std::fs::rename(&tmp, &active).map_err(|e| InstallError::Io(e.to_string()))?;
    std::fs::write(version_marker(&active), &entry.version)
        .map_err(|e| InstallError::Io(e.to_string()))?;

    // somente leitura após instalado (sem admin).
    set_readonly_recursive(&active).map_err(|e| InstallError::Io(e.to_string()))?;

    Ok(Outcome {
        id: entry.id,
        version: entry.version,
        stage: Stage::Activated,
        message: "instalado e ativado".into(),
        previous_version: prev_version,
    })
}

/// Reverte para a versão anterior guardada no disco, **sem baixar nada**.
pub fn revert(data_dir: &Path, id: &str) -> Result<Outcome, InstallError> {
    let active = active_dir(data_dir, id);
    let previous = previous_dir(data_dir, id);
    if !previous.exists() {
        return Err(InstallError::NotFound(format!(
            "não há versão anterior de {id} para reverter"
        )));
    }
    let cur = read_version(&active);
    let prev_v = read_version(&previous);

    // troca active <-> previous via diretório temporário.
    let swap = data_dir.join("modules").join(id).join(".swap");
    let _ = remove_dir_all_rw(&swap);
    if active.exists() {
        std::fs::rename(&active, &swap).map_err(|e| InstallError::Io(e.to_string()))?;
    }
    std::fs::rename(&previous, &active).map_err(|e| InstallError::Io(e.to_string()))?;
    if swap.exists() {
        std::fs::rename(&swap, &previous).map_err(|e| InstallError::Io(e.to_string()))?;
    }

    Ok(Outcome {
        id: id.to_string(),
        version: prev_v.clone().unwrap_or_default(),
        stage: Stage::Activated,
        message: format!(
            "revertido para a versão anterior ({}); a versão {} ficou como anterior",
            prev_v.clone().unwrap_or_default(),
            cur.clone().unwrap_or_default()
        ),
        previous_version: cur,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use zip::write::SimpleFileOptions;
    use zip::{CompressionMethod, ZipWriter};

    /// Monta um ZIP com uma entrada de nome arbitrário (para testar segurança).
    fn zip_with_entry(name: &str, contents: &[u8]) -> Vec<u8> {
        let cursor = std::io::Cursor::new(Vec::new());
        let mut zip = ZipWriter::new(cursor);
        let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
        zip.start_file(name, opts).unwrap();
        zip.write_all(contents).unwrap();
        zip.finish().unwrap().into_inner()
    }

    #[test]
    fn safe_extract_rejects_path_traversal() {
        // Uma entrada com `..` tenta escapar do destino; deve ser recusada.
        let bytes = zip_with_entry("../escape.txt", b"malicioso");
        let dir = std::env::temp_dir().join("pf-f0-5-safe-extract-test");
        let _ = remove_dir_all_rw(&dir);
        let r = safe_extract(&bytes, &dir);
        assert!(r.is_err(), "ZIP com `..` deveria ser recusado");
        // Nada deve ter sido escrito fora do destino.
        assert!(!dir.join("..").join("escape.txt").exists());
        let _ = remove_dir_all_rw(&dir);
    }

    #[test]
    fn safe_extract_requires_manifest() {
        // ZIP válido mas sem manifest.json → erro claro (não ativa nada).
        let bytes = zip_with_entry("main.js", b"export const x=1;");
        let dir = std::env::temp_dir().join("pf-f0-5-safe-extract-nomanifest");
        let _ = remove_dir_all_rw(&dir);
        let r = safe_extract(&bytes, &dir);
        assert!(r.is_err(), "sem manifest.json deveria falhar");
        let _ = remove_dir_all_rw(&dir);
    }

    #[test]
    fn stage_strings_match_contract() {
        assert_eq!(Stage::Sha256Checked.as_str(), "sha256-checked");
        assert_eq!(Stage::SignatureChecked.as_str(), "signature-checked");
        assert_eq!(Stage::Activated.as_str(), "activated");
        assert_eq!(Stage::Quarantined.as_str(), "quarantined");
    }
}
