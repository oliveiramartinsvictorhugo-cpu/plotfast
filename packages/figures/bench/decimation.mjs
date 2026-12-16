import { cpus, freemem, totalmem } from "node:os";
import { performance } from "node:perf_hooks";
import { decimateIndicesCancellable } from "../src/decimation.ts";

function percentile(samples, fraction) {
  const sorted = [...samples].sort((left, right) => left - right);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)];
}

function input(size, seed) {
  const x = new Float64Array(size);
  const y = new Float64Array(size);
  for (let index = 0; index < size; index += 1) {
    x[index] = index;
    y[index] = Math.sin(index / 71 + seed) * 500 + Math.cos(index / 17) * 20;
  }
  return {
    type: "decimate", requestId: seed, x, y,
    segments: [{ domain: [0, size - 1], range: [0, 1] }],
    scale: "linear", pixelWidth: 1600, strategy: "minmax",
  };
}

const cpu = cpus()[0];
const report = {
  machine: {
    platform: process.platform,
    arch: process.arch,
    runtime: process.version,
    cpu: cpu?.model ?? "unknown",
    logicalCpus: cpus().length,
    totalMemoryMiB: Math.round(totalmem() / 1024 / 1024),
    freeMemoryMiB: Math.round(freemem() / 1024 / 1024),
  },
  measurements: [],
};

for (const { name, size, count } of [
  { name: "200k x 3 curves", size: 200_000, count: 3 },
  { name: "1M x 1 curve", size: 1_000_000, count: 1 },
]) {
  const requests = Array.from({ length: count }, (_, index) => input(size, index + 1));
  for (let warmup = 0; warmup < 3; warmup += 1) {
    for (const request of requests) await decimateIndicesCancellable(request, () => false);
  }
  const rssBefore = process.memoryUsage().rss;
  let rssPeak = rssBefore;
  const samples = [];
  let outputPoints = 0;
  for (let run = 0; run < 25; run += 1) {
    const start = performance.now();
    for (const request of requests) {
      outputPoints += (await decimateIndicesCancellable(request, () => false))?.length ?? 0;
    }
    samples.push(performance.now() - start);
    rssPeak = Math.max(rssPeak, process.memoryUsage().rss);
  }
  const memory = process.memoryUsage();
  report.measurements.push({
    name,
    runs: samples.length,
    p50Ms: Number(percentile(samples, 0.5).toFixed(2)),
    p95Ms: Number(percentile(samples, 0.95).toFixed(2)),
    outputPointsPerRun: Math.round(outputPoints / samples.length),
    rssBeforeMiB: Number((rssBefore / 1024 / 1024).toFixed(1)),
    rssPeakMiB: Number((rssPeak / 1024 / 1024).toFixed(1)),
    heapUsedAfterMiB: Number((memory.heapUsed / 1024 / 1024).toFixed(1)),
  });
}

console.log(JSON.stringify(report, null, 2));
