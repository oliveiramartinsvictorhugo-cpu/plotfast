/**
 * Parser do texto científico (tarefa 4).
 *
 * Aceita uma marcação mínima com `<sub>`, `<sup>`, `<i>` e `<b>` (aninháveis) e
 * produz uma lista PLANA de trechos estilizados. Cada trecho sabe se é
 * normal/subscrito/sobrescrito e se é itálico/negrito — o que basta para o
 * renderizador posicionar `<tspan>`s com `dy` e tamanho menor.
 *
 * Deliberadamente simples e SEM `innerHTML`/DOM: o parser varre os caracteres,
 * então não executa marcação arbitrária (as entradas vêm de rótulos da figura).
 */

export type Baseline = "normal" | "sub" | "sup";

export interface TextRun {
  text: string;
  bold: boolean;
  italic: boolean;
  baseline: Baseline;
}

interface Style {
  bold: boolean;
  italic: boolean;
  baseline: Baseline;
}

const OPEN: Record<string, (s: Style) => Style> = {
  b: (s) => ({ ...s, bold: true }),
  i: (s) => ({ ...s, italic: true }),
  sub: (s) => ({ ...s, baseline: "sub" }),
  sup: (s) => ({ ...s, baseline: "sup" }),
};

const KNOWN_TAGS = new Set(["b", "i", "sub", "sup"]);

/** Decodifica as poucas entidades que usamos nos rótulos. */
function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/**
 * Converte a marcação em trechos. Tags desconhecidas são tratadas como texto
 * literal (não quebram o rótulo). Tags de fechamento sem abertura são ignoradas.
 */
export function parseMarkup(input: string): TextRun[] {
  const runs: TextRun[] = [];
  const stack: Style[] = [{ bold: false, italic: false, baseline: "normal" }];

  let i = 0;
  let buffer = "";

  const flush = () => {
    if (buffer.length === 0) return;
    const st = stack[stack.length - 1];
    runs.push({
      text: decodeEntities(buffer),
      bold: st.bold,
      italic: st.italic,
      baseline: st.baseline,
    });
    buffer = "";
  };

  while (i < input.length) {
    const ch = input[i];
    if (ch === "<") {
      const close = input.indexOf(">", i);
      if (close === -1) {
        // '<' solto: trata como texto literal.
        buffer += ch;
        i += 1;
        continue;
      }
      const raw = input.slice(i + 1, close).trim();
      const isClose = raw.startsWith("/");
      const tag = (isClose ? raw.slice(1) : raw).toLowerCase();

      if (KNOWN_TAGS.has(tag)) {
        flush();
        if (isClose) {
          if (stack.length > 1) stack.pop();
        } else {
          stack.push(OPEN[tag](stack[stack.length - 1]));
        }
        i = close + 1;
        continue;
      }
      // Tag desconhecida: texto literal (inclui os sinais).
      buffer += input.slice(i, close + 1);
      i = close + 1;
      continue;
    }
    buffer += ch;
    i += 1;
  }
  flush();
  return runs;
}
