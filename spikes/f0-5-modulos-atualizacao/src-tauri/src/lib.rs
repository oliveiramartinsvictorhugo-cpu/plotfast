//! Spike 5 (F0-5) — casca Tauri 2 do fluxo de módulos e atualização.
//!
//! Núcleo Rust fino atrás da ponte `PlotFastHost` (TS): o webview nunca baixa,
//! confere assinatura nem mexe no disco direto; chama os comandos abaixo. Nesta
//! Tarefa 2 (scaffold), os comandos de módulo/atualização são **stubs
//! explícitos** (`Err("unimplemented…")`), com o contrato de tipos já fixado
//! para as Tarefas 5–8. O `tauri-plugin-updater` já é registrado (desktop), com
//! `endpoints` + `pubkey` em `tauri.conf.json`; a verificação/instalação reais
//! entram na Tarefa 8.

use serde::Serialize;
use std::sync::Mutex;

pub mod install;
pub mod keys;
pub mod protocol;
pub mod registry;

/// Teste de ponte (como no F0-3/F0-4): confirma que o webview alcança o núcleo.
#[tauri::command]
fn ping() -> String {
    "pong".to_string()
}

/// Entrada de módulo do `registry.json` (assinado). Espelha `ModuleEntry` no TS.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModuleEntry {
    pub id: String,
    pub name: String,
    pub version: String,
    pub engines_plotfast: String,
    pub url: String,
    pub sha256: String,
    pub size_bytes: u64,
    pub installed: bool,
    pub compatible: bool,
}

/// Resultado da instalação em etapas. Espelha `InstallResult` no TS.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallResult {
    pub id: String,
    pub version: String,
    /// Uma de: downloaded, sha256-checked, signature-checked, unpacked,
    /// manifest-validated, activated, quarantined.
    pub stage: String,
    pub message: String,
    pub previous_version: Option<String>,
}

/// Informação de atualização do app, lida do `latest.json`. Espelha
/// `AppUpdateInfo` no TS.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppUpdateInfo {
    pub available: bool,
    pub current_version: String,
    pub new_version: Option<String>,
    pub notes: Option<String>,
    pub size_bytes: Option<u64>,
}

// --- Estado do cliente do registro (Tarefa 5): cache de ETag + última lista ---

/// Guarda o ETag da última resposta e a lista correspondente, para o caminho
/// 304 (não baixa nem relista; reusa). Gerenciado pelo Tauri.
#[derive(Default)]
pub struct RegistryCache {
    pub etag: Mutex<Option<String>>,
    pub last: Mutex<Vec<ModuleEntry>>,
}

/// Endereço do registro de teste: variável de ambiente (o servidor estático de
/// teste a define). Sem API do GitHub — só um GET de JSON estático.
fn registry_base_url() -> String {
    std::env::var("PLOTFAST_REGISTRY_URL")
        .unwrap_or_else(|_| "https://plotfast-test.github.io".to_string())
}

// --- Comandos do fluxo (Tarefa 5 real; 6–8 ainda stubs) ---

/// Tarefa 5: baixa `registry.json` (com **ETag**), **valida a assinatura** com a
/// pública de módulos **antes** de confiar em qualquer campo, lista e marca a
/// compatibilidade (`engines.plotfast`). Em 304, reusa a última lista do cache.
/// Assinatura inválida ou índice adulterado ⇒ **não lista** e devolve erro claro.
#[tauri::command]
fn list_modules(cache: tauri::State<'_, RegistryCache>) -> Result<Vec<ModuleEntry>, String> {
    let base = registry_base_url();
    let etag = cache.etag.lock().unwrap().clone();
    match registry::list(&base, etag.as_deref(), registry::APP_VERSION) {
        Ok(Some((entries, new_etag))) => {
            *cache.etag.lock().unwrap() = new_etag;
            *cache.last.lock().unwrap() = entries.clone();
            Ok(entries)
        }
        // 304: índice não mudou — reusa a lista do cache sem relistar.
        Ok(None) => Ok(cache.last.lock().unwrap().clone()),
        Err(e) => Err(e.to_string()),
    }
}

/// Pasta de dados do usuário para módulos (no spike, de teste). Módulos vão para
/// `<data>/modules/<id>/active|previous`, quarentena em `<data>/quarantine`.
fn module_data_dir() -> std::path::PathBuf {
    std::env::var("PLOTFAST_DATA_DIR")
        .map(std::path::PathBuf::from)
        .unwrap_or_else(|_| std::env::temp_dir().join("plotfast-spike-f0-5-data"))
}

fn to_result(o: install::Outcome) -> InstallResult {
    InstallResult {
        id: o.id,
        version: o.version,
        stage: o.stage.as_str().to_string(),
        message: o.message,
        previous_version: o.previous_version,
    }
}

/// Tarefa 6: instalação em etapas (baixa → SHA-256 → assinatura → ZIP seguro →
/// valida manifest/engines → ativa); falha de hash/assinatura/ZIP → quarentena;
/// incompatível → não instala e sugere atualizar o app.
#[tauri::command]
fn install_module(id: String) -> Result<InstallResult, String> {
    let base = registry_base_url();
    install::install(&base, &module_data_dir(), &id)
        .map(to_result)
        .map_err(|e| e.to_string())
}

/// Tarefa 6: atualizar um módulo instalado para a versão do registro (mesmo
/// caminho da instalação: a versão ativa atual vira a anterior).
#[tauri::command]
fn update_module(id: String) -> Result<InstallResult, String> {
    let base = registry_base_url();
    install::install(&base, &module_data_dir(), &id)
        .map(to_result)
        .map_err(|e| e.to_string())
}

/// Tarefa 6: reverter para a versão anterior guardada no disco, **sem baixar**.
#[tauri::command]
fn revert_module(id: String) -> Result<InstallResult, String> {
    install::revert(&module_data_dir(), &id)
        .map(to_result)
        .map_err(|e| e.to_string())
}

/// Resposta 404 do protocolo próprio (caminho inseguro ou arquivo inexistente).
fn not_found() -> tauri::http::Response<Vec<u8>> {
    tauri::http::Response::builder()
        .status(404)
        .header(tauri::http::header::CONTENT_TYPE, "text/plain")
        .body(b"not found".to_vec())
        .unwrap()
}

/// Tarefa 7: URL do protocolo próprio para um arquivo do módulo instalado. O
/// webview faz `import()` desta URL e carrega o código **sem reiniciar**. O host
/// varia por plataforma (Windows: `http://<scheme>.localhost/...`).
#[tauri::command]
fn module_url(id: String, file: String) -> String {
    let path = format!("{id}/{file}");
    if cfg!(windows) {
        format!("http://{}.localhost/{path}", protocol::SCHEME)
    } else {
        format!("{}://localhost/{path}", protocol::SCHEME)
    }
}

/// Tarefa 8: verificar a atualização do app pelo `latest.json` (endpoints
/// [domínio, Pages]), validando o arquivo inteiro e a assinatura obrigatória;
/// o comparador não rebaixa.
#[tauri::command]
fn check_app_update() -> Result<AppUpdateInfo, String> {
    Err("unimplemented: check_app_update chega na Tarefa 8".into())
}

/// Tarefa 8: instalar a atualização do app **com o aceite do usuário**.
#[tauri::command]
fn apply_app_update() -> Result<(), String> {
    Err("unimplemented: apply_app_update chega na Tarefa 8".into())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(RegistryCache::default())
        // Protocolo próprio que serve os arquivos do módulo instalado, sob a
        // pasta `active/`, para o webview carregar o código sob demanda sem
        // reiniciar (Tarefa 7). Confinado à `active/` por `protocol::resolve_path`.
        .register_uri_scheme_protocol(protocol::SCHEME, |_ctx, request| {
            let url = request.uri().to_string();
            // Extrai o path da URL (após o host), de forma robusta a `scheme://`
            // e a `http://scheme.localhost`.
            let path = request.uri().path().to_string();
            match protocol::resolve_path(&module_data_dir(), &path) {
                Some(p) => match std::fs::read(&p) {
                    Ok(bytes) => tauri::http::Response::builder()
                        .status(200)
                        .header(
                            tauri::http::header::CONTENT_TYPE,
                            protocol::content_type(&p),
                        )
                        // O webview carrega por import() do mesmo app; libera CORS
                        // para o fetch nativo (origem varia por plataforma).
                        .header("Access-Control-Allow-Origin", "*")
                        .body(bytes)
                        .unwrap(),
                    Err(_) => not_found(),
                },
                None => {
                    // caminho inseguro ou inexistente → 404, nunca serve fora da active.
                    let _ = url;
                    not_found()
                }
            }
        })
        .setup(|app| {
            // O atualizador só existe no desktop (doc do plugin). A verificação
            // de assinatura (pubkey em tauri.conf.json) é obrigatória e não se
            // desliga (Seção 4/21).
            #[cfg(desktop)]
            app.handle()
                .plugin(tauri_plugin_updater::Builder::new().build())?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            ping,
            list_modules,
            install_module,
            update_module,
            revert_module,
            module_url,
            check_app_update,
            apply_app_update
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar a aplicação Tauri");
}
