//! Atualização do app por `latest.json` (Tarefa 8).
//!
//! Lógica própria e testável do que o atualizador faz (design.md §1/§7); em
//! produção a instalação em si é do `tauri-plugin-updater`, mas aqui exercitamos
//! as regras do gate de forma reprodutível:
//!   - **endpoints [domínio, Pages]**: o segundo só é tentado após o primeiro
//!     responder fora de 2XX (Seção 21);
//!   - **valida o arquivo inteiro antes de comparar**: toda plataforma precisa de
//!     `url` + `signature`; uma incompleta invalida o `latest.json` inteiro;
//!   - **comparador não rebaixa**: só `version > current` é oferecido;
//!   - **assinatura obrigatória (minisign), ativa → reserva**, nunca desligável;
//!   - rotação: uma versão assinada só pela **reserva** ainda verifica.
//!
//! A assinatura do updater (minisign) é sobre os BYTES do artefato de atualização
//! (o mesmo que o `tauri signer sign` produz e que vai no campo `signature`).

use crate::keys::{UPDATER_PUBKEY_ACTIVE, UPDATER_PUBKEY_BACKUP};
use base64::{engine::general_purpose::STANDARD, Engine};
use minisign_verify::{PublicKey, Signature};

/// Alvo da plataforma atual (`<os>-<arch>`), como as chaves do `latest.json`.
pub fn current_target() -> String {
    let os = if cfg!(target_os = "windows") {
        "windows"
    } else if cfg!(target_os = "macos") {
        "darwin"
    } else {
        "linux"
    };
    let arch = if cfg!(target_arch = "x86_64") {
        "x86_64"
    } else if cfg!(target_arch = "aarch64") {
        "aarch64"
    } else {
        "unknown"
    };
    format!("{os}-{arch}")
}

#[derive(Debug, PartialEq, Eq)]
pub enum UpdateError {
    /// Nenhum endpoint respondeu 2XX.
    AllEndpointsFailed,
    /// `latest.json` malformado ou com plataforma incompleta (arquivo inteiro inválido).
    InvalidManifest(String),
    /// Assinatura do artefato não confere com a ativa nem com a reserva.
    BadSignature,
}

impl std::fmt::Display for UpdateError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            UpdateError::AllEndpointsFailed => {
                write!(
                    f,
                    "nenhum endereço de atualização respondeu; tente mais tarde"
                )
            }
            UpdateError::InvalidManifest(e) => write!(f, "latest.json inválido: {e}"),
            UpdateError::BadSignature => write!(
                f,
                "assinatura da atualização inválida — recusada; baixe pela página oficial"
            ),
        }
    }
}

/// Uma entrada de plataforma do `latest.json`.
#[derive(Debug, Clone)]
pub struct PlatformEntry {
    pub url: String,
    pub signature: String,
}

/// `latest.json` já parseado e **validado inteiro** (toda plataforma com url+sig).
#[derive(Debug, Clone)]
pub struct LatestManifest {
    pub version: String,
    pub notes: Option<String>,
    pub platforms: std::collections::BTreeMap<String, PlatformEntry>,
}

/// Faz o parse e valida o arquivo **inteiro**: cada plataforma precisa de `url` e
/// `signature` não vazios. Falta em qualquer uma invalida tudo (Seção 21).
pub fn parse_and_validate(body: &[u8]) -> Result<LatestManifest, UpdateError> {
    let v: serde_json::Value =
        serde_json::from_slice(body).map_err(|e| UpdateError::InvalidManifest(e.to_string()))?;
    let version = v
        .get("version")
        .and_then(|x| x.as_str())
        .ok_or_else(|| UpdateError::InvalidManifest("campo `version` ausente".into()))?
        .to_string();
    let platforms_obj = v
        .get("platforms")
        .and_then(|x| x.as_object())
        .ok_or_else(|| UpdateError::InvalidManifest("campo `platforms` ausente".into()))?;
    if platforms_obj.is_empty() {
        return Err(UpdateError::InvalidManifest("sem plataformas".into()));
    }
    let mut platforms = std::collections::BTreeMap::new();
    for (name, entry) in platforms_obj {
        let url = entry.get("url").and_then(|x| x.as_str()).unwrap_or("");
        let signature = entry
            .get("signature")
            .and_then(|x| x.as_str())
            .unwrap_or("");
        if url.is_empty() || signature.is_empty() {
            // arquivo inteiro inválido se UMA plataforma está incompleta.
            return Err(UpdateError::InvalidManifest(format!(
                "plataforma {name} sem url/signature"
            )));
        }
        platforms.insert(
            name.clone(),
            PlatformEntry {
                url: url.to_string(),
                signature: signature.to_string(),
            },
        );
    }
    let notes = v
        .get("notes")
        .and_then(|x| x.as_str())
        .map(|s| s.to_string());
    Ok(LatestManifest {
        version,
        notes,
        platforms,
    })
}

/// Comparador SemVer **que não rebaixa**: `true` só se `candidate > current`.
pub fn is_newer(candidate: &str, current: &str) -> bool {
    match (parse_ver(candidate), parse_ver(current)) {
        (Some(c), Some(cur)) => c > cur,
        _ => false,
    }
}

fn parse_ver(s: &str) -> Option<(u64, u64, u64)> {
    let core = s.split('-').next().unwrap_or(s);
    let mut it = core.split('.');
    let a = it.next()?.trim().parse().ok()?;
    let b = it.next().unwrap_or("0").trim().parse().ok()?;
    let c = it.next().unwrap_or("0").trim().parse().ok()?;
    Some((a, b, c))
}

/// Verifica a assinatura minisign do artefato (bytes) contra a pública ativa e,
/// se falhar, a **reserva** (rotação). A conferência **não se desliga** (Seção 4/21).
pub fn verify_update_signature(artifact: &[u8], sig_b64: &str) -> bool {
    for pub_b64 in [UPDATER_PUBKEY_ACTIVE, UPDATER_PUBKEY_BACKUP] {
        if verify_one(pub_b64, artifact, sig_b64) {
            return true;
        }
    }
    false
}

/// Verifica contra UMA chave pública (formato do `tauri signer`).
fn verify_one(pub_full_b64: &str, artifact: &[u8], sig_b64: &str) -> bool {
    // A pública embutida é o `.pub` inteiro em base64 (comentário + linha da
    // chave). minisign-verify quer só a LINHA da chave (sem o comentário).
    let Some(key_line) = minisign_key_line(pub_full_b64) else {
        return false;
    };
    let Ok(pk) = PublicKey::from_base64(&key_line) else {
        return false;
    };
    // O `.sig` do tauri é base64 do bloco minisign inteiro; decodifica p/ texto.
    let Ok(sig_bytes) = STANDARD.decode(sig_b64.trim()) else {
        return false;
    };
    let Ok(sig_text) = String::from_utf8(sig_bytes) else {
        return false;
    };
    let Ok(sig) = Signature::decode(&sig_text) else {
        return false;
    };
    pk.verify(artifact, &sig, false).is_ok()
}

/// Extrai a linha da chave minisign de um `.pub` inteiro codificado em base64
/// (duas linhas: comentário + chave). Devolve só a 2ª linha (a chave).
fn minisign_key_line(pub_full_b64: &str) -> Option<String> {
    let decoded = STANDARD.decode(pub_full_b64.trim()).ok()?;
    let text = String::from_utf8(decoded).ok()?;
    text.lines().nth(1).map(|s| s.trim().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn comparator_does_not_downgrade() {
        assert!(is_newer("0.2.0", "0.1.0")); // maior → oferece
        assert!(!is_newer("0.1.0", "0.1.0")); // igual → não
        assert!(!is_newer("0.0.9", "0.1.0")); // menor → não
        assert!(is_newer("1.0.0", "0.9.9"));
        assert!(!is_newer("abc", "0.1.0")); // inválido → não
    }

    #[test]
    fn whole_file_validation_rejects_incomplete_platform() {
        // uma plataforma sem signature invalida TUDO.
        let bad = br#"{"version":"1.0.0","platforms":{
            "windows-x86_64":{"url":"u","signature":"s"},
            "darwin-x86_64":{"url":"u2"}
        }}"#;
        assert!(matches!(
            parse_and_validate(bad),
            Err(UpdateError::InvalidManifest(_))
        ));
        // completa → ok.
        let good = br#"{"version":"1.0.0","platforms":{
            "windows-x86_64":{"url":"u","signature":"s"}
        }}"#;
        assert!(parse_and_validate(good).is_ok());
    }

    #[test]
    fn invalid_signature_is_rejected() {
        assert!(!verify_update_signature(b"artefato", ""));
        assert!(!verify_update_signature(b"artefato", "bm90LWEtc2ln"));
    }
}
