import { ArimoFontSet } from "./fontMetrics";

// WOFF do Arimo (Apache-2.0, família Croscore, métrica compatível com Arial).
// Importados como URL: o Vite os emite como assets e os bytes são buscados em
// runtime para medir com opentype.js — a largura vem do ARQUIVO da fonte, não
// do navegador (Seção 26).
import arimoNormalUrl from "@fontsource/arimo/files/arimo-latin-400-normal.woff?url";
import arimoBoldUrl from "@fontsource/arimo/files/arimo-latin-700-normal.woff?url";
import arimoItalicUrl from "@fontsource/arimo/files/arimo-latin-400-italic.woff?url";
import arimoBoldItalicUrl from "@fontsource/arimo/files/arimo-latin-700-italic.woff?url";

/** Carrega o conjunto Arimo no webview (via `fetch` das URLs do Vite). */
export function loadArimo(): Promise<ArimoFontSet> {
  return ArimoFontSet.loadFromUrls({
    normal: arimoNormalUrl,
    bold: arimoBoldUrl,
    italic: arimoItalicUrl,
    boldItalic: arimoBoldItalicUrl,
  });
}
