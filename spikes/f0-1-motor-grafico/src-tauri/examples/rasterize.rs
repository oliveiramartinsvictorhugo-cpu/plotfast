//! Rasteriza um SVG de arquivo em PNG, usando a MESMA pipeline do comando
//! `export_png` (resvg + Arimo embutida). Serve para testar a exportação com o
//! SVG real da cena (out/drx-scene.svg) fora do webview.
//!
//! Uso: cargo run --example rasterize -- <entrada.svg> <saida.png> [escala]

use resvg::tiny_skia;
use resvg::usvg;

const ARIMO_FONTS: &[&[u8]] = &[
    include_bytes!("../fonts/Arimo-Regular.ttf"),
    include_bytes!("../fonts/Arimo-Bold.ttf"),
    include_bytes!("../fonts/Arimo-Italic.ttf"),
    include_bytes!("../fonts/Arimo-BoldItalic.ttf"),
    include_bytes!("../fonts/Arimo-Greek-Regular.ttf"),
    include_bytes!("../fonts/Arimo-Greek-Bold.ttf"),
    include_bytes!("../fonts/Arimo-Greek-Italic.ttf"),
    include_bytes!("../fonts/Arimo-Greek-BoldItalic.ttf"),
];

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.len() < 3 {
        eprintln!("Uso: rasterize <entrada.svg> <saida.png> [escala]");
        std::process::exit(2);
    }
    let input = &args[1];
    let output = &args[2];
    let scale: f32 = args.get(3).and_then(|s| s.parse().ok()).unwrap_or(1.0);

    let svg = std::fs::read_to_string(input).expect("ler SVG");

    let mut opt = usvg::Options {
        font_family: "Arimo".to_string(),
        ..usvg::Options::default()
    };
    {
        let db = opt.fontdb_mut();
        for font in ARIMO_FONTS {
            db.load_font_data(font.to_vec());
        }
    }

    let tree = usvg::Tree::from_str(&svg, &opt).expect("parse SVG");
    let size = tree.size();
    let w = (size.width() * scale).ceil() as u32;
    let h = (size.height() * scale).ceil() as u32;

    let mut pixmap = tiny_skia::Pixmap::new(w, h).expect("pixmap");
    resvg::render(
        &tree,
        tiny_skia::Transform::from_scale(scale, scale),
        &mut pixmap.as_mut(),
    );
    pixmap.save_png(output).expect("salvar PNG");

    println!("OK: {input} -> {output} ({w}x{h}, escala {scale})");
}
