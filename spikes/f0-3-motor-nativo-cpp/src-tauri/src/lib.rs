//! Backend do Spike F0-3 — casca Tauri 2 do motor nativo C++ (sidecar).
//!
//! Escopo da Tarefa 4 (scaffold): só a casca Tauri com o plugin `shell`
//! inicializado, `externalBin` apontando para `binaries/plotfast-sidecar` e a
//! capability `shell:allow-execute`/`allow-spawn`/`allow-kill` com argumentos
//! restritos (permissão por argumento, Seção 4).
//!
//! O ciclo de vida do job entra depois:
//!   - Tarefa 5: `start_job` → `app.shell().sidecar(...).spawn()`, guardar o
//!     `CommandChild` por `jobId`, ler o frame binário (ver
//!     `native/include/plotfast_frame.h`) e repassar o `ArrayBuffer` cru ao
//!     webview, sem JSON.
//!   - Tarefa 6: `cancel_job` → `child.kill()`, voltar ao idle em < 1 s e
//!     descartar resultado de job cancelado.

/// Comando mínimo para o frontend confirmar que a ponte Tauri responde.
/// Placeholder do scaffold; será substituído por `start_job`/`cancel_job`.
#[tauri::command]
fn ping() -> &'static str {
    "pong"
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Plugin shell: necessário para spawnar o sidecar e encerrá-lo.
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![ping])
        .run(tauri::generate_context!())
        .expect("erro ao executar a aplicação Tauri");
}
