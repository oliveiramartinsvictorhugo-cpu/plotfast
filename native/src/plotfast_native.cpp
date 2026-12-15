/*
 * plotfast_native.cpp — implementação do núcleo nativo PlotFast (interface C).
 *
 * Spike 3 (F0-3), Tarefa 1. Sem nenhuma dependência de navegador (Seção 9).
 *
 * Escopo desta tarefa:
 *   - Gerador determinístico de N pontos float64 (caminho de dados do spike).
 *   - Checksum determinístico (FNV-1a 64 bits) sobre o buffer.
 *   - Declaração/stub de pf_fit() com o contrato do solver legado; a numérica
 *     com Ceres 2.1.0 / Eigen 3.4.0 entra na Fase 1 com casos dourados.
 *
 * Nada de Ceres/Eigen é incluído aqui ainda: a Tarefa 2 adiciona o CMake e a
 * ligação com as libs fixas; a Fase 1 implementa pf_fit().
 */

#include "plotfast_native.h"

#include <cmath>
#include <cstdlib>
#include <new>
#include <vector>

namespace {

/*
 * PRNG determinístico: SplitMix64. Escolhido por ser estável, sem estado
 * global e trivial de reproduzir byte a byte entre plataformas (requisito de
 * determinismo do gate do Spike 3). Não é para uso criptográfico.
 */
inline uint64_t splitmix64(uint64_t& state) {
  uint64_t z = (state += 0x9E3779B97F4A7C15ULL);
  z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ULL;
  z = (z ^ (z >> 27)) * 0x94D049BB133111EBULL;
  return z ^ (z >> 31);
}

/* Converte 53 bits do PRNG em um double em [0, 1). */
inline double next_unit(uint64_t& state) {
  return (splitmix64(state) >> 11) * (1.0 / 9007199254740992.0);  // 2^53
}

}  // namespace

/*
 * Estado opaco do job. Gera um sinal sintético e determinístico: um cosseno
 * amortecido com um pouco de ruído reproduzível. O conteúdo é só um payload
 * realista e verificável; a física real vem dos modelos da Fase 1.
 */
struct pf_job {
  uint64_t n_points = 0;
  uint64_t produced = 0;     // quantos já foram gerados
  uint64_t rng_state = 0;    // estado corrente do PRNG
  std::vector<double> data;  // buffer binary64 contíguo
};

const char* pf_native_version(void) {
  return "plotfast-native " PLOTFAST_CERES_VERSION_STRING "/"
         PLOTFAST_EIGEN_VERSION_STRING " (abi 1, f0-3 spike)";
}

pf_job* pf_job_start(uint64_t n_points, uint64_t seed) {
  pf_job* job = new (std::nothrow) pf_job();
  if (!job) return nullptr;
  job->n_points = n_points;
  job->produced = 0;
  // Semente 0 é válida, mas SplitMix64 degenera menos com um offset fixo.
  job->rng_state = seed ^ 0xD1B54A32D192ED03ULL;
  // Reserva antecipada: uma falha aqui vira buffer vazio, tratada em _step.
  try {
    job->data.reserve(static_cast<size_t>(n_points));
  } catch (const std::bad_alloc&) {
    // reserve pode falhar para N muito grande; a geração ainda tentará crescer
    // sob demanda e reportará PF_ERR_OUT_OF_MEMORY se não couber.
  }
  return job;
}

pf_status pf_job_step(pf_job* job, uint64_t max_points, uint64_t* out_written) {
  if (!job) return PF_ERR_INVALID_ARG;

  const uint64_t remaining = job->n_points - job->produced;
  uint64_t budget = (max_points == 0) ? remaining : max_points;
  if (budget > remaining) budget = remaining;

  const uint64_t target = job->produced + budget;
  try {
    if (job->data.capacity() < static_cast<size_t>(target)) {
      job->data.reserve(static_cast<size_t>(target));
    }
  } catch (const std::bad_alloc&) {
    if (out_written) *out_written = job->produced;
    return PF_ERR_OUT_OF_MEMORY;
  }

  for (uint64_t i = job->produced; i < target; ++i) {
    // t em [0, 10): amostragem uniforme no índice.
    const double t = 10.0 * (static_cast<double>(i) /
                             static_cast<double>(job->n_points > 1 ? job->n_points : 1));
    const double envelope = std::exp(-0.15 * t);
    const double signal = envelope * std::cos(2.0 * 3.14159265358979323846 * 0.7 * t);
    const double noise = (next_unit(job->rng_state) - 0.5) * 0.02;
    job->data.push_back(signal + noise);
  }

  job->produced = target;
  if (out_written) *out_written = job->produced;
  return (job->produced >= job->n_points) ? PF_DONE : PF_RUNNING;
}

pf_status pf_job_run(pf_job* job, uint64_t* out_written) {
  return pf_job_step(job, 0, out_written);
}

uint64_t pf_job_count(const pf_job* job) {
  return job ? job->n_points : 0;
}

const double* pf_job_data(const pf_job* job) {
  if (!job || job->data.empty()) return nullptr;
  return job->data.data();
}

uint64_t pf_job_checksum(const pf_job* job) {
  if (!job || job->data.empty()) return 0;
  // FNV-1a 64 bits sobre os bytes do buffer já gerado.
  const uint64_t kOffset = 1469598103934665603ULL;
  const uint64_t kPrime = 1099511628211ULL;
  uint64_t h = kOffset;
  const unsigned char* bytes = reinterpret_cast<const unsigned char*>(job->data.data());
  const size_t n = job->data.size() * sizeof(double);
  for (size_t i = 0; i < n; ++i) {
    h ^= bytes[i];
    h *= kPrime;
  }
  return h;
}

void pf_job_free(pf_job* job) {
  delete job;  // delete de nullptr é seguro
}

/*
 * Contrato do solver legado. Implementação numérica (Ceres 2.1.0 / Eigen 3.4.0)
 * fica para a Fase 1, com casos dourados e comparação contra SciPy/ccfit2
 * (Seção 9). Aqui apenas validamos a forma da entrada e devolvemos
 * PF_ERR_NOT_IMPLEMENTED sem tocar o buffer de saída.
 */
pf_status pf_fit(const pf_fit_input* in, double* out, size_t out_len) {
  if (!in || !out) return PF_ERR_INVALID_ARG;
  if (in->n <= 0 || in->k <= 0) return PF_ERR_INVALID_ARG;
  const size_t m = (in->model < 6) ? static_cast<size_t>(2 * in->n)
                                   : static_cast<size_t>(in->n);
  const size_t need = 8u + static_cast<size_t>(in->k) + m +
                      static_cast<size_t>(in->k) * static_cast<size_t>(in->k);
  if (out_len < need) return PF_ERR_INVALID_ARG;
  return PF_ERR_NOT_IMPLEMENTED;
}
