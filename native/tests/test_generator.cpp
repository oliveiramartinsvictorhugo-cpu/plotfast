/*
 * test_generator.cpp — testes do caminho de dados do Spike 3 (F0-3), Tarefa 1.
 *
 * Testa apenas o que a Tarefa 1 entrega: geração determinística de pontos,
 * contagem, layout contíguo do buffer e checksum reprodutível. O ajuste
 * (pf_fit) é da Fase 1 e aqui só se confere que o stub recusa como esperado.
 *
 * Sem framework externo: retorna 0 se tudo passar, !=0 na primeira falha.
 * Será registrado como teste CTest pelo CMakeLists.txt (Tarefa 2).
 */

#include "plotfast_native.h"

#include <cmath>
#include <cstdint>
#include <cstdio>
#include <vector>

static int failures = 0;

#define CHECK(cond, msg)                                       \
  do {                                                         \
    if (!(cond)) {                                             \
      std::fprintf(stderr, "FALHA: %s (%s:%d)\n", msg,         \
                   __FILE__, __LINE__);                        \
      ++failures;                                              \
    }                                                          \
  } while (0)

int main() {
  // 1. Versão reporta as dependências fixas (Seção 4).
  const char* v = pf_native_version();
  CHECK(v != nullptr, "versao nao nula");

  // 2. Geração de contagem exata e layout contíguo.
  const uint64_t N = 100000;
  pf_job* job = pf_job_start(N, 42);
  CHECK(job != nullptr, "job alocado");
  CHECK(pf_job_count(job) == N, "contagem solicitada");

  uint64_t written = 0;
  pf_status st = pf_job_run(job, &written);
  CHECK(st == PF_DONE, "run concluiu");
  CHECK(written == N, "todos os pontos gerados");

  const double* data = pf_job_data(job);
  CHECK(data != nullptr, "buffer disponivel");
  bool all_finite = true;
  for (uint64_t i = 0; i < N; ++i) {
    if (!std::isfinite(data[i])) { all_finite = false; break; }
  }
  CHECK(all_finite, "todos os pontos finitos");

  const uint64_t checksum1 = pf_job_checksum(job);
  CHECK(checksum1 != 0, "checksum nao nulo");

  // 3. Determinismo: mesma semente -> buffer identico byte a byte (gate).
  pf_job* job2 = pf_job_start(N, 42);
  uint64_t w2 = 0;
  pf_job_run(job2, &w2);
  const double* data2 = pf_job_data(job2);
  bool identical = true;
  for (uint64_t i = 0; i < N; ++i) {
    if (data[i] != data2[i]) { identical = false; break; }
  }
  CHECK(identical, "mesma semente gera buffer identico");
  CHECK(pf_job_checksum(job2) == checksum1, "checksum reprodutivel");

  // 4. Sementes diferentes -> conteudo diferente.
  pf_job* job3 = pf_job_start(N, 43);
  uint64_t w3 = 0;
  pf_job_run(job3, &w3);
  CHECK(pf_job_checksum(job3) != checksum1, "semente diferente muda checksum");

  // 5. Geracao incremental chega ao mesmo resultado (suporta progresso).
  pf_job* job4 = pf_job_start(N, 42);
  uint64_t acc = 0;
  pf_status step_st = PF_RUNNING;
  int steps = 0;
  while (step_st == PF_RUNNING) {
    step_st = pf_job_step(job4, 10000, &acc);  // em blocos de 10 mil
    ++steps;
    if (steps > 1000) break;  // guarda contra laco infinito
  }
  CHECK(step_st == PF_DONE, "geracao incremental concluiu");
  CHECK(acc == N, "incremental gerou tudo");
  CHECK(pf_job_checksum(job4) == checksum1, "incremental == de uma vez");

  // 6. pf_fit ainda nao implementado (F1-3 Tarefa 4), mas valida o ABI v2.
  {
    std::vector<double> x(4, 0.0), y(4, 0.0), w(4, 1.0), starts(2, 0.0), out(64, 0.0);
    pf_fit_input in{};
    in.model = PF_FIT_MODEL_LINEAR; in.n = 4; in.k = 2; in.n_starts = 1;
    in.x = x.data(); in.y = y.data(); in.w = w.data(); in.starts = starts.data();
    in.weight_mode = PF_FIT_WEIGHT_NONE; in.max_iterations = 500;
    in.function_tolerance = 1e-12; in.gradient_tolerance = 1e-10;
    in.parameter_tolerance = 1e-12;
    pf_status fit_st = pf_fit(&in, out.data(), out.size());
    CHECK(fit_st == PF_ERR_NOT_IMPLEMENTED, "pf_fit ABI v2 stub (F1-3 Tarefa 4)");

    pf_status bad = pf_fit(nullptr, out.data(), out.size());
    CHECK(bad == PF_ERR_INVALID_ARG, "pf_fit recusa entrada nula");
  }

  pf_job_free(job);
  pf_job_free(job2);
  pf_job_free(job3);
  pf_job_free(job4);
  pf_job_free(nullptr);  // deve ser seguro

  if (failures == 0) {
    std::printf("OK: todos os testes do gerador passaram (checksum=%llu)\n",
                static_cast<unsigned long long>(checksum1));
  }
  return failures == 0 ? 0 : 1;
}
