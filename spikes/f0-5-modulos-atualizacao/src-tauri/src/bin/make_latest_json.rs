//! Spike 5 (F0-5) — Tarefa 9: gera o `latest.json` do atualizador **sem segredos**.
//!
//! Equivalente ao `tools/make-latest-json` do plano (Seção 21): roda no último job
//! (o do Pages), **depois** da release publicada, lendo apenas as **URLs dos
//! assets** e os arquivos **`.sig`** já publicados — nunca a chave privada. É o
//! complemento de `uploadUpdaterJson: false` no `tauri-action`: o `latest.json`
//! mora no Pages, não na release (Seção 20).
//!
//! Entrada: um diretório de release com os artefatos e seus `.sig` irmãos, mais
//! um mapa `arquivo = <os>-<arch>`, a versão, a URL base e as notas por idioma.
//! Saída: um `latest.json` por idioma (ex.: `updates/stable/pt-BR/latest.json`).
//!
//! Uso: `make_latest_json <release-dir> <out-dir> <version> <base-url>`
//! O mapa plataforma↔arquivo e as notas vêm de `release.toml`-like? Para o spike,
//! inferimos a plataforma do sufixo do nome do artefato (como o Tauri nomeia) e
//! usamos notas fixas de teste por idioma.

use std::collections::BTreeMap;
use std::path::Path;

/// Deduz o alvo `<os>-<arch>` pelo sufixo/nome do artefato (convenção do Tauri).
/// Retorna `None` para arquivos que não são artefatos de atualização.
fn target_from_name(name: &str) -> Option<&'static str> {
    let n = name.to_ascii_lowercase();
    if n.ends_with(".sig") {
        return None;
    }
    // Sufixos de alvo que o Tauri usa no nome dos artefatos.
    if n.contains("x86_64-pc-windows") || n.ends_with("-setup.exe") || n.ends_with(".nsis.zip") {
        Some("windows-x86_64")
    } else if n.contains("aarch64-apple-darwin") {
        Some("darwin-aarch64")
    } else if n.contains("x86_64-apple-darwin") {
        Some("darwin-x86_64")
    } else if n.ends_with(".appimage") {
        Some("linux-x86_64")
    } else {
        None
    }
}

/// RFC 3339 simples (UTC) a partir do tempo do sistema, sem dependência externa.
fn rfc3339_now() -> String {
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    // Conversão civil (algoritmo de Howard Hinnant), UTC.
    let days = (secs / 86400) as i64;
    let rem = (secs % 86400) as i64;
    let (h, mi, s) = (rem / 3600, (rem % 3600) / 60, rem % 60);
    let z = days + 719468;
    let era = if z >= 0 { z } else { z - 146096 } / 146097;
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = if m <= 2 { y + 1 } else { y };
    format!("{y:04}-{m:02}-{d:02}T{h:02}:{mi:02}:{s:02}Z")
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.len() != 5 {
        eprintln!("uso: make_latest_json <release-dir> <out-dir> <version> <base-url>");
        std::process::exit(2);
    }
    let release_dir = Path::new(&args[1]);
    let out_dir = Path::new(&args[2]);
    let version = &args[3];
    let base_url = args[4].trim_end_matches('/').to_string();

    // Varre os artefatos; para cada um, lê o `.sig` irmão (já publicado).
    let mut platforms: BTreeMap<String, (String, String)> = BTreeMap::new(); // target -> (url, sig)
    for entry in std::fs::read_dir(release_dir).expect("ler release-dir") {
        let p = entry.unwrap().path();
        let name = p.file_name().unwrap().to_string_lossy().to_string();
        let Some(target) = target_from_name(&name) else {
            continue;
        };
        let sig_path = p.with_file_name(format!("{name}.sig"));
        let sig = match std::fs::read_to_string(&sig_path) {
            Ok(s) => s.trim().to_string(),
            Err(_) => {
                eprintln!("AVISO: artefato {name} sem .sig irmão; pulado");
                continue;
            }
        };
        let url = format!("{base_url}/{name}");
        platforms.insert(target.to_string(), (url, sig));
    }

    if platforms.is_empty() {
        eprintln!("ERRO: nenhum artefato com .sig encontrado em {release_dir:?}");
        std::process::exit(1);
    }

    // Notas por idioma (no plano vêm de docs/releases/app/; teste aqui).
    let notes_by_lang = [
        ("pt-BR", format!("Versão {version} (notas de teste).")),
        ("en", format!("Version {version} (test notes).")),
        ("es", format!("Versión {version} (notas de prueba).")),
    ];
    let pub_date = rfc3339_now();

    for (lang, notes) in notes_by_lang {
        let plats: serde_json::Map<String, serde_json::Value> = platforms
            .iter()
            .map(|(t, (url, sig))| {
                (
                    t.clone(),
                    serde_json::json!({ "url": url, "signature": sig }),
                )
            })
            .collect();
        let doc = serde_json::json!({
            "version": version,
            "notes": notes,
            "pub_date": pub_date,
            "platforms": plats,
        });
        // updates/stable/<lang>/latest.json (um por idioma; canal stable no spike).
        let dir = out_dir.join("updates").join("stable").join(lang);
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("latest.json");
        let mut s = serde_json::to_string_pretty(&doc).unwrap();
        s.push('\n');
        std::fs::write(&path, s).unwrap();
        println!(
            "gravado {} ({} plataforma(s))",
            path.display(),
            platforms.len()
        );
    }
    // Nenhum segredo foi lido: só nomes de arquivo, URLs e `.sig` públicos.
    println!("latest.json gerado SEM segredos (só url + .sig publicados).");
}
