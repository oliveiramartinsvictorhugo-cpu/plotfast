import regular from "../assets/fonts/arimo/Arimo-Regular.ttf?url";
import bold from "../assets/fonts/arimo/Arimo-Bold.ttf?url";
import italic from "../assets/fonts/arimo/Arimo-Italic.ttf?url";
import boldItalic from "../assets/fonts/arimo/Arimo-BoldItalic.ttf?url";
import greekRegular from "../assets/fonts/arimo/Arimo-Greek-Regular.ttf?url";
import greekBold from "../assets/fonts/arimo/Arimo-Greek-Bold.ttf?url";
import greekItalic from "../assets/fonts/arimo/Arimo-Greek-Italic.ttf?url";
import greekBoldItalic from "../assets/fonts/arimo/Arimo-Greek-BoldItalic.ttf?url";
import { ArimoFontSet, type ArimoFontBuffers } from "./arimo-metrics.js";

export const ARIMO_FONT_URLS = Object.freeze({
  regular, bold, italic, boldItalic, greekRegular, greekBold, greekItalic, greekBoldItalic,
});

/** Fetches the locally bundled Latin and Greek TTF faces for screen and SVG text layout. */
export async function loadArimoFontSet(fetcher: typeof fetch = fetch): Promise<ArimoFontSet> {
  const keys = Object.keys(ARIMO_FONT_URLS) as (keyof typeof ARIMO_FONT_URLS)[];
  const loaded = await Promise.all(keys.map(async (key) => {
    const response = await fetcher(ARIMO_FONT_URLS[key]);
    if (!response.ok) throw new Error("Falha ao carregar fonte Arimo local: " + key + " (" + response.status + ").");
    return [key, await response.arrayBuffer()] as const;
  }));
  const buffers = Object.fromEntries(loaded) as ArimoFontBuffers;
  return ArimoFontSet.fromBuffers(buffers);
}
