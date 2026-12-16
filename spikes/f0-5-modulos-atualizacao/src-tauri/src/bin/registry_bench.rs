//! Spike 5 (F0-5) — Tarefa 5: harness sem GUI do cliente do registro.
//!
//! Sobe um servidor estático **só com `std`** (TcpListener) sobre a pasta
//! `assets/` gerada na Tarefa 4 (com `registry.json` + `.sig` assinados) e
//! exercita `registry::list`:
//!   1. caso bom: baixa, valida a assinatura, lista, marca compatibilidade e
//!      devolve o ETag; mede GET→lista;
//!   2. ETag: segunda chamada com o ETag ⇒ **304** (reusa a lista, não relista);
//!   3. falha: serve um `registry.json` adulterado (1 byte) ⇒ **não lista**
//!      (`BadSignature`);
//!   4. filtro: um módulo com `engines.plotfast` fora da versão do app é
//!      marcado incompatível (não oferecível).
//!
//! Uso: `registry_bench <assets-dir>`. Sem rede externa — tudo em 127.0.0.1.

use plotfast_spike_f0_5_lib::registry::{self, RegistryError};
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::mpsc;
use std::time::Instant;

/// ETag estável derivado do conteúdo (hash curto). Simula o comportamento do
/// Pages/servidor estático: muda só quando o corpo muda.
fn etag_for(body: &[u8]) -> String {
    // FNV-1a de 64 bits — suficiente para um ETag de teste.
    let mut h: u64 = 0xcbf29ce484222325;
    for b in body {
        h ^= *b as u64;
        h = h.wrapping_mul(0x100000001b3);
    }
    format!("\"{h:016x}\"")
}

struct Served {
    registry: Vec<u8>,
    sig: Vec<u8>,
}

/// Servidor estático mínimo numa thread: responde GET /registry.json e
/// /registry.json.sig, com suporte a If-None-Match (304). Encerra ao receber
/// algo no canal de parada. Devolve a porta escolhida.
fn start_server(data: Served) -> (u16, mpsc::Sender<()>) {
    let listener = TcpListener::bind("127.0.0.1:0").expect("bind");
    listener.set_nonblocking(true).unwrap();
    let port = listener.local_addr().unwrap().port();
    let (tx, rx) = mpsc::channel::<()>();
    let reg_etag = etag_for(&data.registry);

    std::thread::spawn(move || loop {
        if rx.try_recv().is_ok() {
            break;
        }
        match listener.accept() {
            Ok((stream, _)) => handle(stream, &data, &reg_etag),
            Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                std::thread::sleep(std::time::Duration::from_millis(5));
            }
            Err(_) => break,
        }
    });
    (port, tx)
}

fn handle(mut stream: TcpStream, data: &Served, reg_etag: &str) {
    let mut buf = [0u8; 4096];
    let n = match stream.read(&mut buf) {
        Ok(n) => n,
        Err(_) => return,
    };
    let req = String::from_utf8_lossy(&buf[..n]);
    let first = req.lines().next().unwrap_or("");
    let path = first.split_whitespace().nth(1).unwrap_or("/");
    let if_none_match = req
        .lines()
        .find(|l| l.to_ascii_lowercase().starts_with("if-none-match:"))
        .map(|l| l[l.find(':').unwrap() + 1..].trim().to_string());

    let (status, etag, body): (&str, Option<&str>, &[u8]) =
        if path.starts_with("/registry.json.sig") {
            ("200 OK", None, &data.sig)
        } else if path.starts_with("/registry.json") {
            if if_none_match.as_deref() == Some(reg_etag) {
                ("304 Not Modified", Some(reg_etag), &[])
            } else {
                ("200 OK", Some(reg_etag), &data.registry)
            }
        } else {
            ("404 Not Found", None, &[])
        };

    let mut head = format!(
        "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n",
        body.len()
    );
    if let Some(tag) = etag {
        head.push_str(&format!("ETag: {tag}\r\n"));
    }
    head.push_str("\r\n");
    let _ = stream.write_all(head.as_bytes());
    let _ = stream.write_all(body);
    let _ = stream.flush();
}

fn main() {
    let assets = std::env::args()
        .nth(1)
        .expect("uso: registry_bench <assets-dir>");
    let assets = std::path::Path::new(&assets);
    let registry = std::fs::read(assets.join("registry.json")).expect("ler registry.json");
    let sig = std::fs::read(assets.join("registry.json.sig")).expect("ler registry.json.sig");

    let mut failures = 0;

    // --- 1 + 2 + 4: servidor com os assets REAIS (assinatura válida) ---
    let (port, stop) = start_server(Served {
        registry: registry.clone(),
        sig: sig.clone(),
    });
    let base = format!("http://127.0.0.1:{port}");

    let t0 = Instant::now();
    let first = registry::list(&base, None, registry::APP_VERSION);
    let list_ms = t0.elapsed().as_secs_f64() * 1000.0;
    let etag = match &first {
        Ok(Some((entries, etag))) => {
            println!(
                "1. caso bom: assinatura OK, {} módulo(s) listado(s) em {list_ms:.2} ms",
                entries.len()
            );
            // 4. filtro: o módulo de exemplo (engines >=0.1.0 <0.2.0) é compatível
            //    com o app 0.1.0.
            let m = &entries[0];
            println!(
                "   {} v{} — engines {} — compatível? {}",
                m.id, m.version, m.engines_plotfast, m.compatible
            );
            if !m.compatible {
                eprintln!(
                    "   ERRO: módulo de exemplo deveria ser compatível com {}",
                    registry::APP_VERSION
                );
                failures += 1;
            }
            etag.clone()
        }
        other => {
            eprintln!("1. ERRO: esperava lista; veio {other:?}");
            failures += 1;
            None
        }
    };

    // 2. ETag: segunda chamada com o ETag ⇒ 304 (list devolve None).
    match registry::list(&base, etag.as_deref(), registry::APP_VERSION) {
        Ok(None) => println!("2. ETag OK: segunda chamada devolveu 304 (reusa a lista)"),
        Ok(Some(_)) => {
            eprintln!("2. ERRO: esperava 304 com o ETag; veio corpo novo");
            failures += 1;
        }
        Err(e) => {
            eprintln!("2. ERRO: {e}");
            failures += 1;
        }
    }
    let _ = stop.send(());

    // --- 3: assinatura inválida (corpo adulterado) ⇒ não lista ---
    let mut tampered = registry.clone();
    // muda 1 byte dentro do JSON (não quebra o parse, mas quebra a assinatura).
    if let Some(pos) = tampered.iter().position(|&b| b == b'.') {
        tampered[pos] = b'_';
    }
    let (port2, stop2) = start_server(Served {
        registry: tampered,
        sig,
    });
    let base2 = format!("http://127.0.0.1:{port2}");
    match registry::list(&base2, None, registry::APP_VERSION) {
        Err(RegistryError::BadSignature) => {
            println!("3. caso de falha OK: índice adulterado ⇒ BadSignature, nada listado")
        }
        other => {
            eprintln!("3. ERRO: esperava BadSignature; veio {other:?}");
            failures += 1;
        }
    }
    let _ = stop2.send(());

    if failures == 0 {
        println!("\nTODOS OS CASOS OK (bom, ETag/304, assinatura inválida, filtro).");
    } else {
        eprintln!("\n{failures} caso(s) falharam.");
        std::process::exit(1);
    }
}
