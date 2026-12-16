//! Cliente do registro de módulos (Tarefa 5).
//!
//! Baixa o `registry.json` + `registry.json.sig` de um servidor **estático**
//! (sem API do GitHub, Seção 6 item 4), com **ETag** (304 quando não muda), e
//! **valida a assinatura** com a chave pública de módulos (ativa → reserva)
//! **antes** de confiar em qualquer campo. Só então monta a lista, marcando a
//! compatibilidade via `engines.plotfast` (filtro: incompatível não é oferecido).
//!
//! O download/instalação do pacote é a Tarefa 6; aqui só listamos.

use crate::keys::MODULE_PUBKEYS;
use crate::ModuleEntry;
use base64::{engine::general_purpose::STANDARD, Engine};
use ed25519_compact::{PublicKey, Signature};
use std::io::Read;

/// Versão do app de teste (para o filtro de compatibilidade). Em produção viria
/// do `tauri.conf.json`/`CARGO_PKG_VERSION`; aqui fixa para o spike.
pub const APP_VERSION: &str = "0.1.0";

/// Erros do cliente, com mensagem clara para a UI (nada é listado em falha).
#[derive(Debug)]
pub enum RegistryError {
    Http(String),
    /// Assinatura do `registry.json` não confere com nenhuma pública (ativa/reserva).
    BadSignature,
    /// JSON malformado (só reportado **depois** de a assinatura conferir).
    BadJson(String),
}

impl std::fmt::Display for RegistryError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            RegistryError::Http(e) => write!(f, "falha de rede ao buscar o registro: {e}"),
            RegistryError::BadSignature => write!(
                f,
                "assinatura do registry.json inválida — o registro não é confiável e nada foi listado"
            ),
            RegistryError::BadJson(e) => write!(f, "registry.json malformado: {e}"),
        }
    }
}

/// Resultado de uma busca: ou os bytes novos (+ ETag), ou "não mudou" (304).
pub enum Fetch {
    Modified {
        body: Vec<u8>,
        sig: String,
        etag: Option<String>,
    },
    NotModified,
}

/// `GET registry.json` e `registry.json.sig` com ETag condicional. Sem API do
/// GitHub: apenas HTTP GET de JSON estático. 304 → `NotModified`.
pub fn fetch(base_url: &str, etag_cache: Option<&str>) -> Result<Fetch, RegistryError> {
    let agent = ureq::Agent::config_builder()
        .http_status_as_error(false) // inspeciona status em vez de erro opaco
        .build()
        .new_agent();

    let url = format!("{}/registry.json", base_url.trim_end_matches('/'));
    let mut req = agent.get(&url);
    if let Some(tag) = etag_cache {
        req = req.header("If-None-Match", tag);
    }
    let mut resp = req.call().map_err(|e| RegistryError::Http(e.to_string()))?;

    let status = resp.status().as_u16();
    if status == 304 {
        return Ok(Fetch::NotModified);
    }
    if status != 200 {
        return Err(RegistryError::Http(format!("status {status}")));
    }
    let etag = resp
        .headers()
        .get("etag")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.to_string());

    let mut body = Vec::new();
    resp.body_mut()
        .as_reader()
        .read_to_end(&mut body)
        .map_err(|e| RegistryError::Http(e.to_string()))?;

    // A assinatura destacada é um arquivo estático ao lado.
    let sig_url = format!("{}/registry.json.sig", base_url.trim_end_matches('/'));
    let mut sresp = agent
        .get(&sig_url)
        .call()
        .map_err(|e| RegistryError::Http(e.to_string()))?;
    if sresp.status().as_u16() != 200 {
        return Err(RegistryError::Http(format!(
            "registry.json.sig status {}",
            sresp.status().as_u16()
        )));
    }
    let sig = sresp
        .body_mut()
        .read_to_string()
        .map_err(|e| RegistryError::Http(e.to_string()))?;

    Ok(Fetch::Modified { body, sig, etag })
}

/// Verifica a assinatura destacada do `registry.json` contra a lista de públicas
/// de módulos (ativa → reserva). `true` se **alguma** valida.
pub fn verify_signature(body: &[u8], sig_b64: &str) -> bool {
    let Ok(raw) = STANDARD.decode(sig_b64.trim()) else {
        return false;
    };
    let Ok(sig) = Signature::from_slice(&raw) else {
        return false;
    };
    for pk_b64 in MODULE_PUBKEYS {
        let Ok(pk_bytes) = STANDARD.decode(pk_b64) else {
            continue;
        };
        let Ok(pk) = PublicKey::from_slice(&pk_bytes) else {
            continue;
        };
        if pk.verify(body, &sig).is_ok() {
            return true;
        }
    }
    false
}

/// Converte o JSON (já com assinatura conferida) em `ModuleEntry`s, marcando a
/// compatibilidade pelo `engines.plotfast` contra `app_version`.
pub fn parse_and_filter(body: &[u8], app_version: &str) -> Result<Vec<ModuleEntry>, RegistryError> {
    let v: serde_json::Value =
        serde_json::from_slice(body).map_err(|e| RegistryError::BadJson(e.to_string()))?;
    let modules = v
        .get("modules")
        .and_then(|m| m.as_array())
        .ok_or_else(|| RegistryError::BadJson("campo `modules` ausente".into()))?;

    let mut out = Vec::with_capacity(modules.len());
    for m in modules {
        let get = |k: &str| m.get(k).and_then(|x| x.as_str()).unwrap_or("").to_string();
        let engines = get("enginesPlotfast");
        let compatible = range_matches(&engines, app_version);
        out.push(ModuleEntry {
            id: get("id"),
            name: get("name"),
            version: get("version"),
            engines_plotfast: engines,
            url: get("url"),
            sha256: get("sha256"),
            size_bytes: m.get("sizeBytes").and_then(|x| x.as_u64()).unwrap_or(0),
            installed: false, // o estado local entra na Tarefa 6
            compatible,
        });
    }
    Ok(out)
}

/// Lista mais o ETag da resposta (para o cache condicional).
pub type ListedWithEtag = (Vec<ModuleEntry>, Option<String>);

/// Fluxo completo: busca → **valida assinatura antes de confiar** → parse+filtro.
/// `None` ⇒ 304 (índice não mudou): o chamador reusa a última lista.
pub fn list(
    base_url: &str,
    etag_cache: Option<&str>,
    app_version: &str,
) -> Result<Option<ListedWithEtag>, RegistryError> {
    match fetch(base_url, etag_cache)? {
        Fetch::NotModified => Ok(None),
        Fetch::Modified { body, sig, etag } => {
            // ORDEM OBRIGATÓRIA: assinatura primeiro; só depois parse.
            if !verify_signature(&body, &sig) {
                return Err(RegistryError::BadSignature);
            }
            let entries = parse_and_filter(&body, app_version)?;
            Ok(Some((entries, etag)))
        }
    }
}

/// Busca e **valida a assinatura do índice**, devolvendo a entrada do módulo
/// `id` junto com a `signature` do PACOTE (campo do registro já verificado).
/// O instalador (Tarefa 6) usa isto para não dar um segundo GET não verificado.
pub fn entry_with_pkg_signature(
    base_url: &str,
    app_version: &str,
    id: &str,
) -> Result<Option<(ModuleEntry, String)>, RegistryError> {
    let (body, sig) = match fetch(base_url, None)? {
        Fetch::NotModified => return Ok(None), // sem ETag aqui; não deve ocorrer
        Fetch::Modified { body, sig, .. } => (body, sig),
    };
    if !verify_signature(&body, &sig) {
        return Err(RegistryError::BadSignature);
    }
    // JSON agora é confiável.
    let v: serde_json::Value =
        serde_json::from_slice(&body).map_err(|e| RegistryError::BadJson(e.to_string()))?;
    let entries = parse_and_filter(&body, app_version)?;
    let Some(entry) = entries.into_iter().find(|m| m.id == id) else {
        return Ok(None);
    };
    let pkg_sig = v
        .get("modules")
        .and_then(|m| m.as_array())
        .and_then(|arr| {
            arr.iter()
                .find(|m| m.get("id").and_then(|x| x.as_str()) == Some(id))
        })
        .and_then(|m| m.get("signature"))
        .and_then(|s| s.as_str())
        .ok_or_else(|| RegistryError::BadJson(format!("signature do módulo {id} ausente")))?
        .to_string();
    Ok(Some((entry, pkg_sig)))
}

// --- Comparador SemVer mínimo para `engines.plotfast` ---
//
// Suporta um conjunto de comparadores separados por espaço, ex.:
// ">=0.1.0 <0.2.0". Cada um: `>=`, `<=`, `>`, `<`, `=` (ou sem operador = `=`).
// Suficiente para o spike; a Fase 1 pode trocar por uma crate de semver (passa
// por cargo-deny). Evita adicionar dependência agora.

/// Versão `major.minor.patch` simples (sem pré-lançamento — fora do escopo aqui).
fn parse_version(s: &str) -> Option<(u64, u64, u64)> {
    let core = s.split('-').next().unwrap_or(s); // ignora pré-lançamento
    let mut it = core.split('.');
    let a = it.next()?.trim().parse().ok()?;
    let b = it.next().unwrap_or("0").trim().parse().ok()?;
    let c = it.next().unwrap_or("0").trim().parse().ok()?;
    if it.next().is_some() {
        return None;
    }
    Some((a, b, c))
}

/// `true` se `version` satisfaz TODOS os comparadores da faixa.
pub fn range_matches(range: &str, version: &str) -> bool {
    let Some(v) = parse_version(version) else {
        return false;
    };
    let mut any = false;
    for term in range.split_whitespace() {
        any = true;
        let (op, rest) = split_op(term);
        let Some(bound) = parse_version(rest) else {
            return false;
        };
        let ord = v.cmp(&bound);
        let ok = match op {
            ">=" => ord != std::cmp::Ordering::Less,
            "<=" => ord != std::cmp::Ordering::Greater,
            ">" => ord == std::cmp::Ordering::Greater,
            "<" => ord == std::cmp::Ordering::Less,
            "=" => ord == std::cmp::Ordering::Equal,
            _ => return false,
        };
        if !ok {
            return false;
        }
    }
    any // faixa vazia não casa com nada
}

fn split_op(term: &str) -> (&str, &str) {
    for op in [">=", "<=", ">", "<", "="] {
        if let Some(rest) = term.strip_prefix(op) {
            return (op, rest);
        }
    }
    ("=", term)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn range_filter_basics() {
        // App 0.1.0 dentro de >=0.1.0 <0.2.0.
        assert!(range_matches(">=0.1.0 <0.2.0", "0.1.0"));
        assert!(range_matches(">=0.1.0 <0.2.0", "0.1.9"));
        // 0.2.0 fora (limite superior exclusivo) → incompatível.
        assert!(!range_matches(">=0.1.0 <0.2.0", "0.2.0"));
        // 0.0.9 abaixo do mínimo → incompatível (sugere atualizar o app).
        assert!(!range_matches(">=0.1.0 <0.2.0", "0.0.9"));
        // Operadores soltos.
        assert!(range_matches(">=1.0.0", "1.2.3"));
        assert!(range_matches("=0.1.0", "0.1.0"));
        assert!(!range_matches("=0.1.0", "0.1.1"));
        // Faixa inválida/vazia não casa.
        assert!(!range_matches("", "0.1.0"));
        assert!(!range_matches(">=abc", "0.1.0"));
    }

    #[test]
    fn parse_and_filter_marks_compatibility() {
        let body = br#"{"modules":[
            {"id":"a","name":"A","version":"1.0.0","enginesPlotfast":">=0.1.0 <0.2.0",
             "url":"u","sha256":"h","sizeBytes":10},
            {"id":"b","name":"B","version":"2.0.0","enginesPlotfast":">=0.2.0 <0.3.0",
             "url":"u2","sha256":"h2","sizeBytes":20}
        ]}"#;
        let list = parse_and_filter(body, "0.1.0").unwrap();
        assert_eq!(list.len(), 2);
        assert!(list[0].compatible, "a: 0.1.0 ∈ [0.1.0,0.2.0)");
        assert!(!list[1].compatible, "b: 0.1.0 ∉ [0.2.0,0.3.0)");
    }

    #[test]
    fn signature_gate_rejects_tampered_body() {
        // Sem uma assinatura válida real aqui (precisa da chave privada), o ponto
        // é: assinatura vazia/ inválida nunca passa. (O caso feliz é exercitado
        // pelo teste de integração que sobe um servidor com os assets reais.)
        assert!(!verify_signature(b"qualquer coisa", ""));
        assert!(!verify_signature(b"qualquer coisa", "bm90LWEtc2ln"));
    }
}
