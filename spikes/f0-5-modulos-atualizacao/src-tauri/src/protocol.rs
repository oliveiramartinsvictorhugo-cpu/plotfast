//! Protocolo próprio para servir os arquivos dos módulos instalados (Tarefa 7).
//!
//! O núcleo registra o esquema `plotfast-module`. O webview carrega o código do
//! módulo **sob demanda** por `import()` dessa URL, sem reiniciar o app
//! (Seção 6, "Sem reiniciar — validar no spike 5"). O conteúdo vem só da pasta
//! `active/` do módulo instalado (Tarefa 6) — nunca de fora dela (confinamento).
//!
//! URL servida (o host varia por plataforma; ver doc do Tauri):
//!
//! - Windows/Android: `http://plotfast-module.localhost/<id>/<arquivo>`
//! - macOS/Linux/iOS: `plotfast-module://localhost/<id>/<arquivo>`
//!
//! O caminho é `/<id>/<arquivo-relativo-dentro-do-active>`.

use std::path::{Component, Path, PathBuf};

/// Nome do esquema do protocolo próprio.
pub const SCHEME: &str = "plotfast-module";

/// Resolve o caminho em disco para um pedido `/<id>/<rel>`, confinado à pasta
/// `active/` do módulo sob `data_dir`. `None` se o caminho for inseguro ou o id
/// vazio. Não toca o disco (função pura — testável).
pub fn resolve_path(data_dir: &Path, url_path: &str) -> Option<PathBuf> {
    // Tira a barra inicial e separa id/resto.
    let trimmed = url_path.trim_start_matches('/');
    let (id, rel) = trimmed.split_once('/')?;
    if id.is_empty() || rel.is_empty() {
        return None;
    }
    // id não pode conter separadores nem componentes de travessia.
    if id.contains('/') || id.contains('\\') || id == ".." || id == "." {
        return None;
    }
    // Monta o rel e recusa qualquer `..`/raiz/prefixo (path traversal).
    let rel_path = Path::new(rel);
    if rel_path.components().any(|c| {
        matches!(
            c,
            Component::ParentDir | Component::RootDir | Component::Prefix(_)
        )
    }) {
        return None;
    }
    let active = data_dir.join("modules").join(id).join("active");
    Some(active.join(rel_path))
}

/// Tipo de conteúdo pela extensão (o bastante para os arquivos do módulo).
pub fn content_type(path: &Path) -> &'static str {
    match path.extension().and_then(|e| e.to_str()) {
        Some("js") | Some("mjs") => "text/javascript",
        Some("css") => "text/css",
        Some("json") => "application/json",
        Some("wasm") => "application/wasm",
        Some("html") => "text/html",
        _ => "application/octet-stream",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolve_confines_to_active() {
        let data = Path::new("C:/data");
        let p = resolve_path(data, "/plotfast.spike/main.js").unwrap();
        assert!(p.ends_with(Path::new("modules/plotfast.spike/active/main.js")));

        // subpasta permitida.
        let p2 = resolve_path(data, "/plotfast.spike/profiles/example.json").unwrap();
        assert!(p2.ends_with(Path::new("active/profiles/example.json")));
    }

    #[test]
    fn resolve_rejects_traversal() {
        let data = Path::new("C:/data");
        assert!(resolve_path(data, "/plotfast.spike/../../etc/passwd").is_none());
        assert!(resolve_path(data, "/../secrets").is_none());
        assert!(resolve_path(data, "/plotfast.spike/").is_none()); // sem arquivo
        assert!(resolve_path(data, "/").is_none()); // sem id
        assert!(resolve_path(data, "/a/b/c")
            .unwrap()
            .ends_with("active/b/c"));
    }

    #[test]
    fn content_types() {
        assert_eq!(content_type(Path::new("main.js")), "text/javascript");
        assert_eq!(content_type(Path::new("x.css")), "text/css");
        assert_eq!(content_type(Path::new("p.json")), "application/json");
        assert_eq!(content_type(Path::new("m.wasm")), "application/wasm");
    }

    // Simula um módulo instalado e confere que o caminho resolvido aponta para o
    // arquivo real da `active/` e que ler esse caminho devolve o conteúdo certo
    // (o que o handler do protocolo entrega ao webview).
    #[test]
    fn served_bytes_match_installed_file() {
        let data = std::env::temp_dir().join("pf-f0-5-protocol-test");
        let active = data.join("modules/plotfast.spike/active");
        let _ = std::fs::remove_dir_all(&data);
        std::fs::create_dir_all(&active).unwrap();
        let body = b"export function activate(c){c.info('hello');}\n";
        std::fs::write(active.join("main.js"), body).unwrap();

        let resolved = resolve_path(&data, "/plotfast.spike/main.js").unwrap();
        assert_eq!(resolved, active.join("main.js"));
        assert_eq!(std::fs::read(&resolved).unwrap(), body);
        assert_eq!(content_type(&resolved), "text/javascript");

        // caminho de travessia não resolve (não serviria o arquivo de fora).
        assert!(resolve_path(&data, "/plotfast.spike/../../segredo").is_none());

        let _ = std::fs::remove_dir_all(&data);
    }
}
