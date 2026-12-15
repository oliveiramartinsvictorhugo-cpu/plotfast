/*
 * sidecar_main.cpp — esqueleto do executável sidecar (Spike F0-3).
 *
 * Tarefa 2: só o ponto de entrada para o CMake produzir um binário ligável.
 * O protocolo de I/O (gerar 1M de pontos, framing binário em stdout, progresso,
 * encerramento a limpo) é implementado na Tarefa 3. Mantido mínimo de propósito.
 *
 * Uso previsto (Tarefa 3): plotfast_sidecar <n_points> <seed>
 */

#include "plotfast_native.h"

#include <cstdint>
#include <cstdio>
#include <cstdlib>

int main(int argc, char** argv) {
  if (argc >= 2 && std::printf("%s\n", pf_native_version()) < 0) {
    return 1;
  }

  // Esqueleto: gera e descarta um pequeno lote só para exercitar a ligação.
  // A geração real de 1M de pontos e o transporte binário entram na Tarefa 3.
  const uint64_t n = (argc >= 2) ? std::strtoull(argv[1], nullptr, 10) : 8;
  const uint64_t seed = (argc >= 3) ? std::strtoull(argv[2], nullptr, 10) : 0;

  pf_job* job = pf_job_start(n, seed);
  if (!job) {
    std::fprintf(stderr, "pf_job_start falhou\n");
    return 2;
  }
  uint64_t written = 0;
  const pf_status st = pf_job_run(job, &written);
  const uint64_t checksum = pf_job_checksum(job);
  pf_job_free(job);

  if (st != PF_DONE) {
    std::fprintf(stderr, "geracao incompleta (status=%d)\n", static_cast<int>(st));
    return 3;
  }
  std::fprintf(stderr, "sidecar ok: %llu pontos, checksum=%llu\n",
               static_cast<unsigned long long>(written),
               static_cast<unsigned long long>(checksum));
  return 0;
}
