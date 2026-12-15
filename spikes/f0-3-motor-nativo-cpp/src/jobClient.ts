// jobClient.ts — ponte TS para o job do sidecar (Tarefa 5).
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

  const onData = new Channel<ArrayBuffer>();
  onData.onmessage = (buf) => {
    const u8 = new Uint8Array(buf);
    chunks.push(u8);
    received += u8.length;
    cb.onChunk?.(u8.length);
  };

  return new Promise<JobResult>((resolve, reject) => {
    let expectedBytes = 0;
    let expectedChecksum = "";

    const onStatus = new Channel<JobStatus>();
    onStatus.onmessage = (msg) => {
      switch (msg.event) {
        case "started":
          expectedBytes = msg.data.byteCount;
          expectedChecksum = msg.data.checksum;
          cb.onStarted?.(msg.data.nPoints, msg.data.byteCount);
          break;
        case "progress":
          cb.onProgress?.(msg.data.produced, msg.data.total);
          break;
        case "cancelled":
          // Descarta os blocos recebidos: resultado cancelado nunca é publicado.
          chunks.length = 0;
          received = 0;
          reject(new JobCancelled(msg.data.jobId));
          break;
        case "error":
          reject(new Error(msg.data.message));
          break;
        case "finished": {
          // Junta os blocos num único buffer contíguo.
          const all = new Uint8Array(received);
          let offset = 0;
          for (const c of chunks) {
            all.set(c, offset);
            offset += c.length;
          }
          if (expectedBytes && all.length !== expectedBytes) {
            reject(
              new Error(
                `contagem de bytes diverge: recebi ${all.length}, esperava ${expectedBytes}`,
              ),
            );
            return;
          }
          const sum = fnv1a64(all).toString();
          if (expectedChecksum && sum !== expectedChecksum) {
            reject(
              new Error(`checksum diverge: calculei ${sum}, frame diz ${expectedChecksum}`),
            );
            return;
          }
          const points = new Float64Array(
            all.buffer,
            all.byteOffset,
            all.byteLength / 8,
          );
          resolve({ points, nPoints: msg.data.nPoints, checksum: msg.data.checksum });
          break;
        }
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
