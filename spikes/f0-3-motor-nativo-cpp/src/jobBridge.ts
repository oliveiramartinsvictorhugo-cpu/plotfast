// jobBridge.ts — ponte TS para o job do sidecar (Tarefas 5-6).
//
// Abre dois canais ao chamar `start_job`:
//   - onData  (Channel<ArrayBuffer>): payload cru dos pontos, em blocos, sem JSON.
//   - onStatus(Channel<JobStatus>):   started/progress/finished/error.
// Monta o ArrayBuffer final a partir dos blocos e confere contagem + checksum.

import { invoke, Channel } from "@tauri-apps/api/core";

export type JobStatus =
  | {
      event: "started";
      data: { jobId: string; nPoints: number; byteCount: number; checksum: string };
    }
  | { event: "progress"; data: { jobId: string; produced: number; total: number } }
  | { event: "finished"; data: { jobId: string; nPoints: number; checksum: string } }
  | { event: "cancelled"; data: { jobId: string } }
  | { event: "error"; data: { jobId: string; message: string } };

/// Erro-sentinela: o job foi cancelado (não é falha real). A UI distingue isto
/// de um erro para não mostrar mensagem de erro ao cancelar.
export class JobCancelled extends Error {
  constructor(public jobId: string) {
    super("job cancelado");
    this.name = "JobCancelled";
  }
}

export interface JobCallbacks {
  onStarted?: (nPoints: number, byteCount: number) => void;
  onProgress?: (produced: number, total: number) => void;
  onChunk?: (bytes: number) => void;
}

export interface JobResult {
  points: Float64Array;
  nPoints: number;
  checksum: string;
}

// FNV-1a 64 bits em BigInt — confere o payload recebido contra o checksum do
// frame (fronteira de confiança no lado do webview, Seção 4).
function fnv1a64(view: Uint8Array): bigint {
  let h = 1469598103934665603n;
  const prime = 1099511628211n;
  const mask = (1n << 64n) - 1n;
  for (let i = 0; i < view.length; i++) {
    h ^= BigInt(view[i]);
    h = (h * prime) & mask;
  }
  return h;
}

export async function startJob(
  jobId: string,
  nPoints: number,
  seed: number,
  cb: JobCallbacks = {},
): Promise<JobResult> {
  const chunks: Uint8Array[] = [];
  let received = 0;

  return new Promise<JobResult>((resolve, reject) => {
    let expectedBytes = 0;
    let expectedChecksum = "";
    let nPointsFinal = 0;
    let finishedSeen = false;
    let settled = false;

    // `on_data` (binário) e `on_status` (JSON) são canais SEPARADOS: não há
    // ordenação cruzada entre eles, então o `finished` pode chegar ANTES do
    // último bloco de dados. Só finalizamos quando o `finished` chegou E todos
    // os bytes esperados foram recebidos — tentado de ambos os lados.
    function tryFinalize() {
      if (settled || !finishedSeen) return;
      // Precisamos conhecer o tamanho esperado (vem do `started`/cabeçalho) e
      // ter recebido TODOS os bytes. `on_data` e `on_status` são canais
      // separados: o `finished` pode chegar antes dos últimos blocos de dados,
      // ou até antes do `started`. Só finalizamos com o total exato.
      // `> 0` (não `<= 0`): pega também `undefined`/`NaN`, que em JS passariam
      // por `<= 0` como falso e deixariam finalizar com dados incompletos.
      if (!(expectedBytes > 0)) return; // ainda não sei o tamanho (sem `started`)
      if (received < expectedBytes) return; // faltam blocos de dados

      const all = new Uint8Array(received);
      let offset = 0;
      for (const c of chunks) {
        all.set(c, offset);
        offset += c.length;
      }
      if (expectedBytes && all.length !== expectedBytes) {
        settled = true;
        reject(
          new Error(`contagem de bytes diverge: recebi ${all.length}, esperava ${expectedBytes}`),
        );
        return;
      }
      const sum = fnv1a64(all).toString();
      if (expectedChecksum && sum !== expectedChecksum) {
        settled = true;
        const head = Array.from(all.slice(0, 16));
        const tail = Array.from(all.slice(all.length - 16));
        reject(
          new Error(
            `checksum diverge: calculei ${sum}, frame diz ${expectedChecksum}; ` +
              `len=${all.length} expectedBytes=${expectedBytes} nchunks=${chunks.length} ` +
              `head=[${head}] tail=[${tail}]`,
          ),
        );
        return;
      }
      const points = new Float64Array(all.buffer, all.byteOffset, all.byteLength / 8);
      settled = true;
      resolve({ points, nPoints: nPointsFinal, checksum: expectedChecksum });
    }

    const onData = new Channel<ArrayBuffer>();
    onData.onmessage = (buf) => {
      const u8 = new Uint8Array(buf);
      chunks.push(u8);
      received += u8.length;
      cb.onChunk?.(u8.length);
      tryFinalize(); // caso o `finished` já tenha chegado antes dos dados
    };

    const onStatus = new Channel<JobStatus>();
    onStatus.onmessage = (msg) => {
      switch (msg.event) {
        case "started":
          expectedBytes = msg.data.byteCount;
          expectedChecksum = msg.data.checksum;
          cb.onStarted?.(msg.data.nPoints, msg.data.byteCount);
          tryFinalize(); // caso `finished` e todos os dados já tenham chegado
          break;
        case "progress":
          cb.onProgress?.(msg.data.produced, msg.data.total);
          break;
        case "cancelled":
          // Descarta os blocos recebidos: resultado cancelado nunca é publicado.
          chunks.length = 0;
          received = 0;
          if (!settled) {
            settled = true;
            reject(new JobCancelled(msg.data.jobId));
          }
          break;
        case "error":
          if (!settled) {
            settled = true;
            reject(new Error(msg.data.message));
          }
          break;
        case "finished":
          nPointsFinal = msg.data.nPoints;
          if (!expectedChecksum) expectedChecksum = msg.data.checksum;
          finishedSeen = true;
          tryFinalize(); // pode já ter todos os dados, ou esperar os últimos blocos
          break;
      }
    };

    invoke("start_job", { jobId, nPoints, seed, onData, onStatus }).catch(reject);
  });
}

/// Cancela um job: o Rust encerra o processo sidecar (`child.kill()`) e emite o
/// status `cancelled`, que faz a promise de `startJob` rejeitar com
/// `JobCancelled`. Idempotente se o job já terminou.
export async function cancelJob(jobId: string): Promise<void> {
  await invoke("cancel_job", { jobId });
}
