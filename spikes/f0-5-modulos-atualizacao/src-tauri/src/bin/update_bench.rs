//! Spike 5 (F0-5) — Tarefa 8: harness sem GUI da atualização por `latest.json`.
//!
//! Exercita, sem rede externa (127.0.0.1) e sem GUI:
//!   - **fallback de endpoint**: o 1º responde 500 → o 2º (200) é usado;
//!   - **comparador não rebaixa**: versão maior oferece; igual/menor não;
//!   - **validação do arquivo inteiro**: plataforma sem `signature` invalida tudo;
//!   - **assinatura obrigatória ativa → reserva** (rotação): artefato assinado
//!     pela ativa verifica; assinado só pela **reserva** também verifica;
//!     assinatura errada é recusada.
//!
//! Lê os artefatos/assinaturas de teste gerados com `tauri signer sign`
//! (`app-update-test.bin[.sig]` = ativa; `app-update-test-backup.bin[.sig]` = reserva).
//!
//! Uso: `update_bench <keydir>`

use plotfast_spike_f0_5_lib::app_update::{self, UpdateError};
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::Path;
use std::sync::{mpsc, Arc};

/// Serve um corpo fixo para GET /latest.json com um status configurável; outras
/// rotas → 404. Para o fallback, o 1º servidor responde 500.
fn serve(status_line: &'static str, body: Vec<u8>) -> (u16, mpsc::Sender<()>) {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    listener.set_nonblocking(true).unwrap();
    let port = listener.local_addr().unwrap().port();
    let (tx, rx) = mpsc::channel::<()>();
    let body = Arc::new(body);
    std::thread::spawn(move || loop {
        if rx.try_recv().is_ok() {
            break;
        }
        match listener.accept() {
            Ok((mut s, _)) => {
                let mut buf = [0u8; 1024];
                let _ = s.read(&mut buf);
                respond(&mut s, status_line, &body);
            }
            Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                std::thread::sleep(std::time::Duration::from_millis(5))
            }
            Err(_) => break,
        }
    });
    (port, tx)
}

fn respond(s: &mut TcpStream, status_line: &str, body: &[u8]) {
    let head = format!(
        "HTTP/1.1 {status_line}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        body.len()
    );
    let _ = s.write_all(head.as_bytes());
    let _ = s.write_all(body);
    let _ = s.flush();
}

fn latest_json(version: &str, target: &str, sig: &str) -> Vec<u8> {
    serde_json::json!({
        "version": version,
        "notes": "teste",
        "platforms": { target: { "url": format!("http://127.0.0.1/app-{version}.bin"), "signature": sig } }
    })
    .to_string()
    .into_bytes()
}

fn read_sig(path: &Path) -> String {
    std::fs::read_to_string(path)
        .expect("ler .sig")
        .trim()
        .to_string()
}

fn main() {
    let keydir = std::env::args().nth(1).expect("uso: update_bench <keydir>");
    let keydir = Path::new(&keydir);
    let target = app_update::current_target();
    let active_art = std::fs::read(keydir.join("app-update-test.bin")).expect("artefato ativa");
    let active_sig = read_sig(&keydir.join("app-update-test.bin.sig"));
    let backup_art =
        std::fs::read(keydir.join("app-update-test-backup.bin")).expect("artefato reserva");
    let backup_sig = read_sig(&keydir.join("app-update-test-backup.bin.sig"));

    let mut fail = 0;

    // --- 1. fallback de endpoint: 1º=500, 2º=200 ---
    let body = latest_json("0.2.0", &target, &active_sig);
    let (p_bad, stop_bad) = serve("500 Internal Server Error", b"erro".to_vec());
    let (p_ok, stop_ok) = serve("200 OK", body.clone());
    let eps = vec![
        format!("http://127.0.0.1:{p_bad}/latest.json"),
        format!("http://127.0.0.1:{p_ok}/latest.json"),
    ];
    // replica a lógica de fetch do núcleo (o 2º só após não-2XX do 1º):
    let fetched = fetch_with_fallback(&eps);
    let _ = (stop_bad.send(()), stop_ok.send(()));
    match fetched {
        Some(b) if b == body => println!("1. fallback de endpoint: 1º 500 → 2º 200 usado: OK"),
        _ => {
            eprintln!("1. ERRO: fallback não pegou o 2º endpoint");
            fail += 1;
        }
    }

    // --- 2. comparador não rebaixa ---
    let m = app_update::parse_and_validate(&body).unwrap();
    let checks = [
        ("0.1.0", true, "maior"),
        ("0.2.0", false, "igual"),
        ("0.3.0", false, "menor"),
    ];
    for (current, expect_offer, label) in checks {
        let offer = app_update::is_newer(&m.version, current);
        if offer == expect_offer {
            println!(
                "2. comparador {label}: app {current} vs {} → oferece={offer}: OK",
                m.version
            );
        } else {
            eprintln!("2. ERRO {label}: esperava oferece={expect_offer}");
            fail += 1;
        }
    }

    // --- 3. validação do arquivo inteiro ---
    let incomplete = br#"{"version":"0.2.0","platforms":{"windows-x86_64":{"url":"u"}}}"#;
    match app_update::parse_and_validate(incomplete) {
        Err(UpdateError::InvalidManifest(_)) => {
            println!("3. plataforma incompleta → latest.json inteiro inválido: OK")
        }
        other => {
            eprintln!("3. ERRO: esperava InvalidManifest; veio {other:?}");
            fail += 1;
        }
    }

    // --- 4. assinatura obrigatória ativa → reserva (rotação) ---
    if app_update::verify_update_signature(&active_art, &active_sig) {
        println!("4a. artefato assinado pela ATIVA verifica: OK");
    } else {
        eprintln!("4a. ERRO: assinatura da ativa não verificou");
        fail += 1;
    }
    if app_update::verify_update_signature(&backup_art, &backup_sig) {
        println!("4b. rotação: artefato assinado só pela RESERVA verifica: OK");
    } else {
        eprintln!("4b. ERRO: assinatura da reserva não verificou");
        fail += 1;
    }
    // artefato ADULTERADO (1 byte) → assinatura (ativa) não confere mais.
    let mut tampered = active_art.clone();
    *tampered.last_mut().unwrap() ^= 0x01;
    if !app_update::verify_update_signature(&tampered, &active_sig) {
        println!("4c. artefato adulterado recusado (nem ativa nem reserva validam): OK");
    } else {
        eprintln!("4c. ERRO: deveria recusar artefato adulterado");
        fail += 1;
    }

    if fail == 0 {
        println!("\nTODOS OS CASOS OK (fallback, comparador, arquivo inteiro, assinatura ativa→reserva).");
    } else {
        eprintln!("\n{fail} caso(s) falharam.");
        std::process::exit(1);
    }
}

/// Mesma regra do núcleo: tenta em ordem; o próximo só após não-2XX.
fn fetch_with_fallback(endpoints: &[String]) -> Option<Vec<u8>> {
    let agent = ureq::Agent::config_builder()
        .http_status_as_error(false)
        .build()
        .new_agent();
    for ep in endpoints {
        let Ok(mut resp) = agent.get(ep).call() else {
            continue;
        };
        if resp.status().as_u16() / 100 != 2 {
            continue;
        }
        let mut body = Vec::new();
        if resp.body_mut().as_reader().read_to_end(&mut body).is_ok() {
            return Some(body);
        }
    }
    None
}
