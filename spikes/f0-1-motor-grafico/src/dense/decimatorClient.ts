import type { DecimateRequest, DecimateResponse } from "./decimate.worker";
import { decimateMinMax } from "./decimate";
import type { DenseCurve } from "./denseSeries";

/**
 * Cliente da decimação. Mantém um Worker por curva e faz "ping-pong" dos
 * buffers: a cada pedido transfere `xs`/`ys` ao Worker e os recebe de volta na
 * resposta. Enquanto uma curva está em voo, novos pedidos para ELA são
 * coalescidos (fica só o último), para o zoom/arrasto não acumular trabalho.
 *
 * `fallbackSync` decima na própria thread quando `Worker` não existe (ex.: em
 * um ambiente de teste headless).
 */

export interface ColumnData {
  curveId: string;
  color: string;
  columns: number;
  values: Float32Array;
  filled: Uint8Array;
}

type ResultHandler = (data: ColumnData, elapsedMs: number) => void;

interface CurveSlot {
  curveId: string;
  color: string;
  worker: Worker | null;
  /** Buffers da curva quando estão COM a thread principal (não em voo). */
  xs: Float64Array | null;
  ys: Float64Array | null;
  /** Dados completos (para o modo síncrono / fallback, que não transfere). */
  xsOwned: Float64Array;
  ysOwned: Float64Array;
  inFlight: boolean;
  /** Último pedido pendente enquanto um está em voo. */
  pending: { xDomain: [number, number]; columns: number } | null;
}

export class DecimatorClient {
  private slots = new Map<string, CurveSlot>();
  private requestCounter = 0;
  private onResult: ResultHandler;
  private useWorker: boolean;

  constructor(curves: DenseCurve[], onResult: ResultHandler) {
    this.onResult = onResult;
    this.useWorker = typeof Worker !== "undefined";

    for (const c of curves) {
      let worker: Worker | null = null;
      if (this.useWorker) {
        worker = new Worker(new URL("./decimate.worker.ts", import.meta.url), {
          type: "module",
        });
        worker.onmessage = (e: MessageEvent<DecimateResponse>) =>
          this.handleResponse(e.data);
      }
      this.slots.set(c.id, {
        curveId: c.id,
        color: c.color,
        worker,
        xs: worker ? c.xs : null,
        ys: worker ? c.ys : null,
        xsOwned: c.xs,
        ysOwned: c.ys,
        inFlight: false,
        pending: null,
      });
    }
  }

  /** Pede a decimação de TODAS as curvas para uma janela x / largura em px. */
  requestAll(xDomain: [number, number], columns: number): void {
    for (const slot of this.slots.values()) {
      this.requestOne(slot, xDomain, columns);
    }
  }

  private requestOne(
    slot: CurveSlot,
    xDomain: [number, number],
    columns: number,
  ): void {
    // Modo síncrono (sem Worker): decima na hora e devolve.
    if (!slot.worker) {
      const r = decimateMinMax({
        xs: slot.xsOwned,
        ys: slot.ysOwned,
        xDomain,
        columns,
      });
      this.onResult(
        { curveId: slot.curveId, color: slot.color, columns, values: r.values, filled: r.filled },
        0,
      );
      return;
    }

    // Coalesce: se já há um pedido em voo, guarda só o mais recente.
    if (slot.inFlight) {
      slot.pending = { xDomain, columns };
      return;
    }
    this.dispatch(slot, xDomain, columns);
  }

  private dispatch(
    slot: CurveSlot,
    xDomain: [number, number],
    columns: number,
  ): void {
    if (!slot.worker || !slot.xs || !slot.ys) return;
    const xs = slot.xs;
    const ys = slot.ys;
    slot.xs = null; // buffers saem para o Worker
    slot.ys = null;
    slot.inFlight = true;

    const req: DecimateRequest = {
      requestId: ++this.requestCounter,
      curveId: slot.curveId,
      xs: xs.buffer,
      ys: ys.buffer,
      xDomain,
      columns,
    };
    slot.worker.postMessage(req, [req.xs, req.ys]);
  }

  private handleResponse(res: DecimateResponse): void {
    const slot = this.slots.get(res.curveId);
    if (!slot) return;

    // Recupera a posse dos buffers de entrada.
    slot.xs = new Float64Array(res.xs);
    slot.ys = new Float64Array(res.ys);
    slot.inFlight = false;

    this.onResult(
      {
        curveId: res.curveId,
        color: slot.color,
        columns: res.columns,
        values: new Float32Array(res.values),
        filled: new Uint8Array(res.filled),
      },
      res.elapsedMs,
    );

    // Se chegou um pedido novo enquanto este estava em voo, dispara agora.
    if (slot.pending) {
      const p = slot.pending;
      slot.pending = null;
      this.dispatch(slot, p.xDomain, p.columns);
    }
  }

  dispose(): void {
    for (const slot of this.slots.values()) {
      slot.worker?.terminate();
    }
    this.slots.clear();
  }
}
