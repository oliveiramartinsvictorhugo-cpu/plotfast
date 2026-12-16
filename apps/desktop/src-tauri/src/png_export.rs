//! Rasterização restrita de SVG para PNG. Fontes vêm dos assets versionados do
//! pacote figures; nenhuma fonte do sistema ou recurso externo é consultado.

use resvg::{tiny_skia, usvg};
use std::fmt;

const MAX_SVG_BYTES: usize = 16 * 1024 * 1024;
const MAX_DIMENSION: u32 = 8192;
const MAX_PIXELS: u64 = 64_000_000;
const MIN_DPI: f32 = 36.0;
const MAX_DPI: f32 = 1200.0;

const ARIMO_FONTS: [&[u8]; 8] = [
    include_bytes!("../../../../packages/figures/assets/fonts/arimo/Arimo-Regular.ttf"),
    include_bytes!("../../../../packages/figures/assets/fonts/arimo/Arimo-Bold.ttf"),
    include_bytes!("../../../../packages/figures/assets/fonts/arimo/Arimo-Italic.ttf"),
    include_bytes!("../../../../packages/figures/assets/fonts/arimo/Arimo-BoldItalic.ttf"),
    include_bytes!("../../../../packages/figures/assets/fonts/arimo/Arimo-Greek-Regular.ttf"),
    include_bytes!("../../../../packages/figures/assets/fonts/arimo/Arimo-Greek-Bold.ttf"),
    include_bytes!("../../../../packages/figures/assets/fonts/arimo/Arimo-Greek-Italic.ttf"),
    include_bytes!("../../../../packages/figures/assets/fonts/arimo/Arimo-Greek-BoldItalic.ttf"),
];

#[derive(Debug, PartialEq, Eq, serde::Serialize)]
#[serde(tag = "code", content = "details", rename_all = "snake_case")]
pub enum PngExportError {
    SvgTooLarge,
    ExternalResource,
    InvalidSvg(String),
    InvalidDimensions,
    InvalidDpi,
    PixelLimit,
    AllocationFailed,
    EncodingFailed(String),
    IpcSendFailed(String),
}

impl fmt::Display for PngExportError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::SvgTooLarge => write!(f, "SVG excede o limite de 16 MiB"),
            Self::ExternalResource => write!(f, "SVG contém recurso externo não permitido"),
            Self::InvalidSvg(error) => write!(f, "SVG inválido: {error}"),
            Self::InvalidDimensions => write!(
                f,
                "dimensões devem ser informadas em par e entre 1 e 8192 px"
            ),
            Self::InvalidDpi => write!(f, "DPI deve estar entre 36 e 1200"),
            Self::PixelLimit => write!(f, "PNG excede o limite de 64 megapixels"),
            Self::AllocationFailed => write!(f, "não foi possível alocar o raster PNG"),
            Self::EncodingFailed(error) => write!(f, "falha ao codificar PNG: {error}"),
            Self::IpcSendFailed(error) => write!(f, "falha ao transmitir PNG: {error}"),
        }
    }
}

impl std::error::Error for PngExportError {}

/// Produz PNG em dimensões explícitas ou no DPI solicitado (1 unidade SVG =
/// 1/96 polegada). `width` e `height` precisam ser enviados juntos e excluem DPI.
pub fn rasterize_svg(
    svg: &str,
    width: Option<u32>,
    height: Option<u32>,
    dpi: Option<f32>,
) -> Result<Vec<u8>, PngExportError> {
    if svg.len() > MAX_SVG_BYTES {
        return Err(PngExportError::SvgTooLarge);
    }
    validate_svg_resources(svg)?;

    let mut options = usvg::Options {
        font_family: "Arimo".to_owned(),
        ..usvg::Options::default()
    };
    for font in ARIMO_FONTS {
        options.fontdb_mut().load_font_data(font.to_vec());
    }
    let tree = usvg::Tree::from_data(svg.as_bytes(), &options)
        .map_err(|error| PngExportError::InvalidSvg(error.to_string()))?;
    let intrinsic = tree.size();

    let (output_width, output_height) = match (width, height, dpi) {
        (Some(w), Some(h), None) if w > 0 && h > 0 && w <= MAX_DIMENSION && h <= MAX_DIMENSION => {
            (w, h)
        }
        (None, None, Some(value))
            if !value.is_finite() || !(MIN_DPI..=MAX_DPI).contains(&value) =>
        {
            return Err(PngExportError::InvalidDpi);
        }
        (None, None, Some(value)) => {
            let scale = value / 96.0;
            (
                (intrinsic.width() * scale).round() as u32,
                (intrinsic.height() * scale).round() as u32,
            )
        }
        (None, None, None) => (
            intrinsic.width().round() as u32,
            intrinsic.height().round() as u32,
        ),
        _ => return Err(PngExportError::InvalidDimensions),
    };
    if output_width == 0
        || output_height == 0
        || output_width > MAX_DIMENSION
        || output_height > MAX_DIMENSION
    {
        return Err(PngExportError::InvalidDimensions);
    }
    if u64::from(output_width) * u64::from(output_height) > MAX_PIXELS {
        return Err(PngExportError::PixelLimit);
    }

    let mut pixmap = tiny_skia::Pixmap::new(output_width, output_height)
        .ok_or(PngExportError::AllocationFailed)?;
    let transform = tiny_skia::Transform::from_scale(
        output_width as f32 / intrinsic.width(),
        output_height as f32 / intrinsic.height(),
    );
    resvg::render(&tree, transform, &mut pixmap.as_mut());
    pixmap
        .encode_png()
        .map_err(|error| PngExportError::EncodingFailed(error.to_string()))
}

fn validate_svg_resources(svg: &str) -> Result<(), PngExportError> {
    let lower = svg.to_ascii_lowercase();
    if [
        "<!doctype",
        "<!entity",
        "<script",
        "<image",
        "href=",
        "url(http:",
        "url(https:",
        "url(file:",
        "url(//",
    ]
    .iter()
    .any(|needle| lower.contains(needle))
    {
        return Err(PngExportError::ExternalResource);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{fs, path::PathBuf};

    const FIXTURE_SVG: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" width="96" height="48" viewBox="0 0 96 48"><rect width="96" height="48" fill="#fff"/><path d="M8 40 L48 8 L88 40" fill="none" stroke="#123456" stroke-width="2"/><text x="8" y="22" font-family="Arimo" font-size="12" fill="#111">DRX χ Δ</text></svg>"##;

    #[test]
    fn rasterizes_a_fixed_png_baseline_with_zero_allowed_pixel_differences() {
        let rendered = rasterize_svg(FIXTURE_SVG, Some(192), Some(96), None).unwrap();
        let fixture = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("tests/fixtures/figure-export-baseline.png");
        if std::env::var_os("PLOTFAST_UPDATE_PNG_BASELINE").is_some() {
            fs::create_dir_all(fixture.parent().unwrap()).unwrap();
            fs::write(&fixture, &rendered).unwrap();
            return;
        }
        let baseline = fs::read(fixture).expect("PNG baseline fixture must be checked in");
        let actual = tiny_skia::Pixmap::decode_png(&rendered).unwrap();
        let expected = tiny_skia::Pixmap::decode_png(&baseline).unwrap();
        assert_eq!((actual.width(), actual.height()), (192, 96));
        assert_eq!((expected.width(), expected.height()), (192, 96));
        let max_diff_pixels = 0;
        let diff_pixels = actual
            .pixels()
            .iter()
            .zip(expected.pixels())
            .filter(|(left, right)| left != right)
            .count();
        assert!(
            diff_pixels <= max_diff_pixels,
            "PNG baseline differed at {diff_pixels} pixels (max {max_diff_pixels})"
        );
    }

    #[test]
    fn renders_by_dpi_and_rejects_invalid_payloads_and_dimensions() {
        let png = rasterize_svg(FIXTURE_SVG, None, None, Some(192.0)).unwrap();
        let pixmap = tiny_skia::Pixmap::decode_png(&png).unwrap();
        assert_eq!((pixmap.width(), pixmap.height()), (192, 96));
        assert_eq!(
            rasterize_svg(FIXTURE_SVG, Some(1), None, None),
            Err(PngExportError::InvalidDimensions)
        );
        assert_eq!(
            rasterize_svg(FIXTURE_SVG, None, None, Some(1201.0)),
            Err(PngExportError::InvalidDpi)
        );
        assert_eq!(
            rasterize_svg(FIXTURE_SVG, Some(8192), Some(8192), None),
            Err(PngExportError::PixelLimit)
        );
        assert_eq!(
            rasterize_svg(
                "<svg><image href=\"file:///secret\"/></svg>",
                Some(1),
                Some(1),
                None
            ),
            Err(PngExportError::ExternalResource)
        );
        assert_eq!(
            rasterize_svg(&"x".repeat(MAX_SVG_BYTES + 1), Some(1), Some(1), None),
            Err(PngExportError::SvgTooLarge)
        );
    }
}
