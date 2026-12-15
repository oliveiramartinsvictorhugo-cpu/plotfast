/**
 * Converte as 4 faces WOFF do Arimo (@fontsource/arimo, Apache-2.0) em TTF
 * (sfnt), para o backend Rust carregar na fontdb do resvg (ttf-parser lê sfnt,
 * não WOFF).
 *
 * Faz a conversão DESEMPACOTANDO o WOFF: o WOFF é só um contêiner com as mesmas
 * tabelas do sfnt, cada uma possivelmente comprimida em zlib. Reconstruímos o
 * sfnt original (sem remodelar a fonte), então tabelas complexas como GSUB
 * sobrevivem intactas.
 *
 * Formato WOFF (W3C): cabeçalho de 44 bytes + diretório de tabelas (20 bytes por
 * tabela: tag, offset, compLength, origLength, origChecksum) + dados.
 * Roda via esbuild + node.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";

const base = join(process.cwd(), "node_modules", "@fontsource", "arimo", "files");
const outDir = join(process.cwd(), "src-tauri", "fonts");
mkdirSync(outDir, { recursive: true });

interface WoffTable {
  tag: string;
  offset: number;
  compLength: number;
  origLength: number;
  data: Buffer;
}

function woffToSfnt(woff: Buffer): Buffer {
  if (woff.readUInt32BE(0) !== 0x774f4646) {
    throw new Error("Assinatura WOFF inválida (esperado 'wOFF').");
  }
  const flavor = woff.readUInt32BE(4); // sfnt version original (ex.: 0x00010000)
  const numTables = woff.readUInt16BE(12);

  // Lê o diretório de tabelas e descomprime cada uma.
  const tables: WoffTable[] = [];
  let dirPos = 44;
  for (let i = 0; i < numTables; i++) {
    const tag = woff.toString("ascii", dirPos, dirPos + 4);
    const offset = woff.readUInt32BE(dirPos + 4);
    const compLength = woff.readUInt32BE(dirPos + 8);
    const origLength = woff.readUInt32BE(dirPos + 12);
    const raw = woff.subarray(offset, offset + compLength);
    // Se compLength == origLength, a tabela não foi comprimida.
    const data = compLength === origLength ? raw : inflateSync(raw);
    if (data.length !== origLength) {
      throw new Error(`Tabela ${tag}: tamanho ${data.length} != origLength ${origLength}.`);
    }
    tables.push({ tag, offset, compLength, origLength, data });
    dirPos += 20;
  }

  // Monta o sfnt: cabeçalho offset (12 bytes) + diretório (16 bytes/tabela,
  // ordem alfabética por tag) + dados alinhados em 4 bytes.
  tables.sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));

  const numT = tables.length;
  let maxPow = 1;
  let exp = 0;
  while (maxPow * 2 <= numT) {
    maxPow *= 2;
    exp++;
  }
  const searchRange = maxPow * 16;
  const entrySelector = exp;
  const rangeShift = numT * 16 - searchRange;

  const dirSize = 12 + numT * 16;
  const align = (n: number) => (n + 3) & ~3;

  // Calcula offsets dos dados.
  let dataPos = dirSize;
  const dataOffsets: number[] = [];
  for (const t of tables) {
    dataOffsets.push(dataPos);
    dataPos += align(t.origLength);
  }
  const total = dataPos;

  const out = Buffer.alloc(total);
  out.writeUInt32BE(flavor, 0);
  out.writeUInt16BE(numT, 4);
  out.writeUInt16BE(searchRange, 6);
  out.writeUInt16BE(entrySelector, 8);
  out.writeUInt16BE(rangeShift, 10);

  let dirPosOut = 12;
  for (let i = 0; i < tables.length; i++) {
    const t = tables[i];
    out.write(t.tag, dirPosOut, 4, "ascii");
    // Recalcula o checksum da tabela (soma de uint32 big-endian, com padding 0).
    out.writeUInt32BE(tableChecksum(t.data), dirPosOut + 4);
    out.writeUInt32BE(dataOffsets[i], dirPosOut + 8);
    out.writeUInt32BE(t.origLength, dirPosOut + 12);
    t.data.copy(out, dataOffsets[i]);
    dirPosOut += 16;
  }

  return out;
}

/** Checksum sfnt de uma tabela (soma de uint32 BE, com padding de zeros). */
function tableChecksum(data: Buffer): number {
  let sum = 0;
  const n = (data.length + 3) & ~3;
  for (let i = 0; i < n; i += 4) {
    const b0 = i < data.length ? data[i] : 0;
    const b1 = i + 1 < data.length ? data[i + 1] : 0;
    const b2 = i + 2 < data.length ? data[i + 2] : 0;
    const b3 = i + 3 < data.length ? data[i + 3] : 0;
    sum = (sum + (((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0)) >>> 0;
  }
  return sum >>> 0;
}

const faces: [string, string][] = [
  ["arimo-latin-400-normal.woff", "Arimo-Regular.ttf"],
  ["arimo-latin-700-normal.woff", "Arimo-Bold.ttf"],
  ["arimo-latin-400-italic.woff", "Arimo-Italic.ttf"],
  ["arimo-latin-700-italic.woff", "Arimo-BoldItalic.ttf"],
  // Subconjunto grego (mesma família "Arimo") para o resvg resolver α, θ, etc.
  // por fallback — o subconjunto latino não cobre esses glifos.
  ["arimo-greek-400-normal.woff", "Arimo-Greek-Regular.ttf"],
  ["arimo-greek-700-normal.woff", "Arimo-Greek-Bold.ttf"],
  ["arimo-greek-400-italic.woff", "Arimo-Greek-Italic.ttf"],
  ["arimo-greek-700-italic.woff", "Arimo-Greek-BoldItalic.ttf"],
];

for (const [src, dst] of faces) {
  const woff = readFileSync(join(base, src));
  const ttf = woffToSfnt(woff);
  writeFileSync(join(outDir, dst), ttf);
  console.log(`${src} -> ${dst} (${ttf.length} bytes)`);
}

console.log("Conversão concluída.");
