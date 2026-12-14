/**
 * Web Worker de decimação (tarefa 3 / Seção 26: "decimação ... com buffers
 * transferidos entre o Worker e a interface").
 *
 * Recebe os `Float64Array` de uma curva, a janela x e o número de colunas;
 * devolve os pares (minY, maxY) por coluna. Os `ArrayBuffer` viajam por
 * transferência (zero-cópia), não por estrutura clonada.
 */
import { decimateMinMax } from "./decimate";

// `TypedArray.buffer` é tipado como `ArrayBufferLike`; usamos o mesmo tipo
// aqui para refletir que os buffers viajam por transferência.
export interface DecimateRequest {
  /** Id da requisição, para casar resposta com pedido. */
  requestId: number;
  /** Id da curva. */
  curveId: string;
  xs: ArrayBufferLike;
  ys: ArrayBufferLike;
  xDomain: [number, number];
  columns: number;
}

export interface DecimateResponse {
  requestId: number;
  curveId: string;
  columns: number;
  values: ArrayBufferLike;
  filled: ArrayBufferLike;
  /** Tempo de decimação dentro do Worker, em milissegundos. */
  elapsedMs: number;
  /** Devolve os buffers de entrada para reuso (evita realocar). */
  xs: ArrayBufferLike;
  ys: ArrayBufferLike;
}

self.onmessage = (e: MessageEvent<DecimateRequest>) => {
  const msg = e.data;
  const xs = new Float64Array(msg.xs);
  const ys = new Float64Array(msg.ys);

  const t0 = performance.now();
  const result = decimateMinMax({
    xs,
    ys,
    xDomain: msg.xDomain,
    columns: msg.columns,
  });
  const elapsedMs = performance.now() - t0;

  const response: DecimateResponse = {
    requestId: msg.requestId,
    curveId: msg.curveId,
    columns: result.columns,
    values: result.values.buffer,
    filled: result.filled.buffer,
    elapsedMs,
    xs: xs.buffer,
    ys: ys.buffer,
  };

  // Transfere de volta os buffers (saída + entrada reutilizável).
  (self as unknown as Worker).postMessage(response, [
    response.values,
    response.filled,
    response.xs,
    response.ys,
  ]);
};
