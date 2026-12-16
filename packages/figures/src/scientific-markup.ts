export type TextBaseline = "normal" | "sub" | "sup";
export type ScientificMarkupRun = Readonly<{
  text: string;
  baseline: TextBaseline;
  bold: boolean;
  italic: boolean;
}>;

type TextStyle = { baseline: TextBaseline; bold: boolean; italic: boolean };
type StackEntry = { tag: "sub" | "sup" | "b" | "i"; style: TextStyle };
const TAGS = new Set(["sub", "sup", "b", "i"]);

function decodeEntities(text: string): string {
  return text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

function sameStyle(left: TextStyle, right: TextStyle): boolean {
  return left.baseline === right.baseline && left.bold === right.bold && left.italic === right.italic;
}

/** Parses only the scientific inline tags used by figure labels; never uses a DOM or HTML injection. */
export function parseScientificMarkup(input: string): readonly ScientificMarkupRun[] {
  const output: ScientificMarkupRun[] = [];
  const base: TextStyle = { baseline: "normal", bold: false, italic: false };
  const stack: StackEntry[] = [];
  let style = base;
  let buffer = "";
  const flush = (): void => {
    if (!buffer) return;
    const text = decodeEntities(buffer);
    const previous = output[output.length - 1];
    if (previous && sameStyle(previous, style)) {
      output[output.length - 1] = Object.freeze({ ...previous, text: previous.text + text });
    } else {
      output.push(Object.freeze({ text, ...style }));
    }
    buffer = "";
  };
  for (let index = 0; index < input.length;) {
    if (input[index] !== "<") {
      buffer += input[index]!;
      index += 1;
      continue;
    }
    const close = input.indexOf(">", index + 1);
    if (close < 0) {
      buffer += input[index]!;
      index += 1;
      continue;
    }
    const raw = input.slice(index + 1, close).trim().toLowerCase();
    const closing = raw.startsWith("/");
    const tag = closing ? raw.slice(1) : raw;
    if (!TAGS.has(tag)) {
      buffer += input.slice(index, close + 1);
      index = close + 1;
      continue;
    }
    flush();
    if (!closing) {
      const next = { ...style };
      if (tag === "sub" || tag === "sup") next.baseline = tag;
      if (tag === "b") next.bold = true;
      if (tag === "i") next.italic = true;
      stack.push({ tag: tag as StackEntry["tag"], style });
      style = next;
    } else {
      const stackIndex = stack.map((entry) => entry.tag).lastIndexOf(tag as StackEntry["tag"]);
      if (stackIndex >= 0) {
        style = stack[stackIndex]!.style;
        stack.splice(stackIndex);
      }
    }
    index = close + 1;
  }
  flush();
  return Object.freeze(output);
}

export function plainScientificText(markup: string): string {
  return parseScientificMarkup(markup).map((run) => run.text).join("");
}
