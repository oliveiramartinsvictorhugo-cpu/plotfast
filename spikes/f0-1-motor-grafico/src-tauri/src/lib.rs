//! Backend do Spike F0-1 (tarefa 5): rasterização do SVG em PNG via resvg.
//!
//! O frontend gera o SVG a partir do mesmo `SceneModel` que desenha a tela
//! (mesma geometria, Seção 26). Aqui o `resvg`/`usvg` rasteriza esse SVG em
//! PNG de forma determinística. A fonte Arimo é carregada na `fontdb` do usvg
//! a partir dos TTF embutidos no binário, porque o usvg NÃO interpreta
//! `@font-face` com data URI — ele resolve por `font-family` na base de fontes.

use base64::Engine;
use serde::Serialize;

// Fontes Arimo (SIL OFL) embutidas no binário, convertidas de WOFF para TTF
// (ver scripts/woff-to-ttf.ts). usvg lê sfnt/TTF, não WOFF.
const ARIMO_FONTS: &[&[u8]] = &[
    include_bytes!("../fonts/Arimo-Regular.ttf"),
    include_bytes!("../fonts/Arimo-Bold.ttf"),
    include_bytes!("../fonts/Arimo-Italic.ttf"),
    include_bytes!("../fonts/Arimo-BoldItalic.ttf"),
    // Subconjunto grego (α, θ, …): o resvg usa fallback para ele.
    include_bytes!("../fonts/Arimo-Greek-Regular.ttf"),
    include_bytes!("../fonts/Arimo-Greek-Bold.ttf"),
    include_bytes!("../fonts/Arimo-Greek-Italic.ttf"),
    include_bytes!("../fonts/Arimo-Greek-BoldItalic.ttf"),
];

/// Resultado da rasterização devolvido ao frontend.
#[derive(Serialize)]
pub struct PngExport {
    /// PNG codificado em base64 (para exibir/baixar no webview).
    pub base64: String,
    /// Largura do PNG em pixels.
    pub width: u32,
    /// Altura do PNG em pixels.
    pub height: u32,
    /// Tamanho do PNG em bytes.
    pub bytes: usize,
}

/// Monta as `resvg::usvg::Options` com a fonte Arimo carregada e "Arimo" como família
/// padrão (usada quando o SVG não especifica outra).
fn arimo_options() -> resvg::usvg::Options<'static> {
    let mut opt = resvg::usvg::Options {
        font_family: "Arimo".to_string(),
        ..resvg::usvg::Options::default()
    };
    let db = opt.fontdb_mut();
    for font in ARIMO_FONTS {
        db.load_font_data(font.to_vec());
    }
    opt
}

/// Rasteriza uma string SVG em PNG. `scale` multiplica o tamanho do SVG
/// (1.0 = tamanho nominal; 2.0 = 2× para telas densas / impressão).
fn svg_to_png(svg: &str, scale: f32) -> Result<(Vec<u8>, u32, u32), String> {
    let opt = arimo_options();
    let tree = resvg::usvg::Tree::from_str(svg, &opt).map_err(|e| format!("usvg: {e}"))?;

    let size = tree.size();
    let scale = if scale.is_finite() && scale > 0.0 { scale } else { 1.0 };
    let w = (size.width() * scale).ceil().max(1.0) as u32;
    let h = (size.height() * scale).ceil().max(1.0) as u32;

    let mut pixmap = resvg::tiny_skia::Pixmap::new(w, h)
        .ok_or_else(|| format!("Pixmap inválido ({w}x{h})"))?;

    let transform = resvg::tiny_skia::Transform::from_scale(scale, scale);
    resvg::render(&tree, transform, &mut pixmap.as_mut());

    let png = pixmap.encode_png().map_err(|e| format!("encode_png: {e}"))?;
    Ok((png, w, h))
}

/// Comando Tauri: recebe o SVG do frontend e devolve o PNG rasterizado.
#[tauri::command]
fn export_png(svg: String, scale: Option<f32>) -> Result<PngExport, String> {
    let (png, width, height) = svg_to_png(&svg, scale.unwrap_or(1.0))?;
    let base64 = base64::engine::general_purpose::STANDARD.encode(&png);
    Ok(PngExport {
        bytes: png.len(),
        base64,
        width,
        height,
    })
}

/// Grava o JSON do benchmark (medido no WebView2) em `bench/<name>.json`,
/// na raiz do spike. Usado pela tarefa 6 para persistir medições reais.
#[tauri::command]
fn save_bench(name: String, json: String) -> Result<String, String> {
    // Sanitiza o nome (evita path traversal): só letras, dígitos, '-' e '_'.
    let safe: String = name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    if safe.is_empty() {
        return Err("nome de arquivo inválido".into());
    }

    // A raiz do spike é o diretório-pai de `src-tauri` (CARGO_MANIFEST_DIR).
    let manifest = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
    let spike_root = manifest.parent().unwrap_or(manifest);
    let dir = spike_root.join("bench");
    std::fs::create_dir_all(&dir).map_err(|e| format!("criar bench/: {e}"))?;
    let path = dir.join(format!("{safe}.json"));
    std::fs::write(&path, json).map_err(|e| format!("gravar {path:?}: {e}"))?;
    Ok(path.to_string_lossy().into_owned())
}

/// Modo de medição (tarefa 6): o frontend pergunta se deve rodar o benchmark
/// automático. Ligado pela variável de ambiente `PLOTFAST_AUTOBENCH`, sem
/// depender de query/hash na URL (que o dev server pode não preservar).
#[tauri::command]
fn bench_requested() -> bool {
    std::env::var("PLOTFAST_AUTOBENCH").is_ok()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            export_png,
            save_bench,
            bench_requested
        ])
        .run(tauri::generate_context!())
        .expect("erro ao executar a aplicação Tauri");
}

#[cfg(test)]
mod tests {
    use super::*;

    /// SVG mínimo com texto em Arimo e um retângulo colorido.
    fn sample_svg() -> String {
        r##"<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40" viewBox="0 0 120 40">
<rect x="0" y="0" width="120" height="40" fill="#ffffff"/>
<rect x="4" y="4" width="40" height="32" fill="#2563eb"/>
<text x="50" y="26" font-family="Arimo" font-size="14" fill="#1a1a1a">Fe<tspan font-size="10" dy="3">2</tspan></text>
</svg>"##
            .to_string()
    }

    #[test]
    fn rasteriza_svg_para_png_valido() {
        let (png, w, h) = svg_to_png(&sample_svg(), 1.0).expect("deve rasterizar");
        assert_eq!((w, h), (120, 40), "dimensões batem com o SVG");
        // Assinatura PNG.
        assert_eq!(&png[0..8], &[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]);
        assert!(png.len() > 100, "PNG tem conteúdo");
    }

    #[test]
    fn resolve_glifos_gregos_por_fallback() {
        // α (U+03B1) e θ (U+03B8) só existem no subconjunto grego do Arimo.
        // Conferimos que a cena com esses caracteres não deixa glifos sem fonte.
        let svg = r##"<svg xmlns="http://www.w3.org/2000/svg" width="80" height="30" viewBox="0 0 80 30">
<rect width="80" height="30" fill="#ffffff"/>
<text x="4" y="22" font-family="Arimo" font-size="18" fill="#000000">2θ CuKα</text>
</svg>"##;
        let opt = arimo_options();
        let tree = resvg::usvg::Tree::from_str(svg, &opt).unwrap();
        let size = tree.size();
        let mut pixmap =
            resvg::tiny_skia::Pixmap::new(size.width() as u32, size.height() as u32).unwrap();
        resvg::render(
            &tree,
            resvg::tiny_skia::Transform::default(),
            &mut pixmap.as_mut(),
        );
        // Conta pixels escuros: com o grego resolvido, há bem mais tinta do que
        // só com os dois dígitos latinos.
        let data = pixmap.data();
        let dark = data
            .chunks_exact(4)
            .filter(|p| p[0] < 80 && p[1] < 80 && p[2] < 80)
            .count();
        assert!(dark > 120, "glifos gregos renderizaram (pixels escuros = {dark})");
    }

    #[test]
    fn escala_dobra_as_dimensoes() {
        let (_png, w, h) = svg_to_png(&sample_svg(), 2.0).expect("deve rasterizar 2x");
        assert_eq!((w, h), (240, 80), "escala 2x dobra as dimensões");
    }

    #[test]
    fn texto_arimo_pinta_pixels_escuros() {
        // Sem a fonte Arimo na fontdb, o texto não seria desenhado. Conferimos
        // que há pixels escuros do texto fora da região do retângulo azul.
        let opt = arimo_options();
        let tree = resvg::usvg::Tree::from_str(&sample_svg(), &opt).unwrap();
        let size = tree.size();
        let mut pixmap =
            resvg::tiny_skia::Pixmap::new(size.width() as u32, size.height() as u32).unwrap();
        resvg::render(&tree, resvg::tiny_skia::Transform::default(), &mut pixmap.as_mut());

        // Procura um pixel bem escuro na metade direita (onde está o texto).
        let w = pixmap.width();
        let h = pixmap.height();
        let data = pixmap.data();
        let mut dark = 0u32;
        for y in 0..h {
            for x in (w / 2)..w {
                let i = ((y * w + x) * 4) as usize;
                let (r, g, b) = (data[i], data[i + 1], data[i + 2]);
                if r < 80 && g < 80 && b < 80 {
                    dark += 1;
                }
            }
        }
        assert!(dark > 0, "o texto em Arimo produziu pixels escuros (fonte resolvida)");
    }
}

