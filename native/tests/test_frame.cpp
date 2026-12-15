/*
 * test_frame.cpp — valida o frame binário produzido pelo sidecar (Tarefa 3).
 *
 * Executa o binário `plotfast_sidecar` (caminho passado como argv[1] pelo
 * CMake/CTest), lê o stdout em MODO BINÁRIO, e confere:
 *   - magic/versão/cabeçalho de 32 bytes;
 *   - n_points e byte_count coerentes;
 *   - checksum do cabeçalho == FNV-1a recalculado sobre o payload;
 *   - checksum == o que pf_job_checksum() dá para a mesma (n, seed)
 *     (determinismo ponta a ponta entre o sidecar e a lib).
 *
 * Usa um número menor de pontos (não 1M) só para o teste ser rápido; o formato
 * é o mesmo. A contagem de 1M é exercida no smoke-test manual e na Tarefa 5/7.
 *
 * Sem framework externo: 0 se tudo passar, !=0 na primeira falha.
 */

#include "plotfast_frame.h"
#include "plotfast_native.h"

#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#if defined(_WIN32)
#include <fcntl.h>
#include <io.h>
#define PF_POPEN _popen
#define PF_PCLOSE _pclose
#else
#define PF_POPEN popen
#define PF_PCLOSE pclose
#endif

static int failures = 0;

#define CHECK(cond, msg)                                                   \
  do {                                                                     \
    if (!(cond)) {                                                         \
      std::fprintf(stderr, "FALHA: %s (%s:%d)\n", msg, __FILE__, __LINE__);\
      ++failures;                                                          \
    }                                                                      \
  } while (0)

namespace {

uint32_t read_u32_le(const unsigned char* p) {
  return static_cast<uint32_t>(p[0]) | (static_cast<uint32_t>(p[1]) << 8) |
         (static_cast<uint32_t>(p[2]) << 16) | (static_cast<uint32_t>(p[3]) << 24);
}

uint64_t read_u64_le(const unsigned char* p) {
  uint64_t v = 0;
  for (int i = 0; i < 8; ++i) v |= static_cast<uint64_t>(p[i]) << (8 * i);
  return v;
}

// FNV-1a 64 bits — mesma fórmula de pf_job_checksum, para conferir o payload.
uint64_t fnv1a(const unsigned char* bytes, size_t n) {
  uint64_t h = 1469598103934665603ULL;
  for (size_t i = 0; i < n; ++i) {
    h ^= bytes[i];
    h *= 1099511628211ULL;
  }
  return h;
}

}  // namespace

int main(int argc, char** argv) {
  if (argc < 2) {
    std::fprintf(stderr, "uso: test_frame <caminho_do_sidecar>\n");
    return 2;
  }

  const uint64_t kN = 20000;  // rápido; mesmo formato do caso de 1M
  const uint64_t kSeed = 42;

  // Monta a linha de comando: "<sidecar>" <n> <seed>
  std::string cmd = "\"";
  cmd += argv[1];
  cmd += "\" ";
  cmd += std::to_string(kN);
  cmd += " ";
  cmd += std::to_string(kSeed);

  FILE* pipe = PF_POPEN(cmd.c_str(), "rb");
  CHECK(pipe != nullptr, "abriu pipe do sidecar");
  if (!pipe) return 1;

#if defined(_WIN32)
  // Garante leitura binária do pipe no Windows.
  _setmode(_fileno(pipe), _O_BINARY);
#endif

  // Lê todo o stdout (cabeçalho + payload).
  std::vector<unsigned char> out;
  unsigned char buf[65536];
  size_t r = 0;
  while ((r = std::fread(buf, 1, sizeof(buf), pipe)) > 0) {
    out.insert(out.end(), buf, buf + r);
  }
  PF_PCLOSE(pipe);

  const uint64_t expected_bytes = kN * sizeof(double);
  CHECK(out.size() == PF_FRAME_HEADER_BYTES + expected_bytes,
        "tamanho total = cabecalho + payload");
  if (out.size() < PF_FRAME_HEADER_BYTES) {
    std::fprintf(stderr, "frame curto demais; abortando\n");
    return 1;
  }

  const unsigned char* h = out.data();
  CHECK(h[0] == PF_FRAME_MAGIC0 && h[1] == PF_FRAME_MAGIC1 &&
            h[2] == PF_FRAME_MAGIC2 && h[3] == PF_FRAME_MAGIC3,
        "magic PFS1");
  CHECK(read_u32_le(h + 4) == PF_FRAME_VERSION, "versao do frame");

  const uint64_t n_points = read_u64_le(h + 8);
  const uint64_t byte_count = read_u64_le(h + 16);
  const uint64_t checksum = read_u64_le(h + 24);

  CHECK(n_points == kN, "n_points do cabecalho");
  CHECK(byte_count == expected_bytes, "byte_count = n*8");

  if (out.size() >= PF_FRAME_HEADER_BYTES + byte_count) {
    const unsigned char* payload = out.data() + PF_FRAME_HEADER_BYTES;
    const uint64_t recomputed = fnv1a(payload, static_cast<size_t>(byte_count));
    CHECK(recomputed == checksum, "checksum do cabecalho == FNV-1a do payload");

    // Determinismo ponta a ponta: a lib, gerando o mesmo (n, seed), dá o mesmo
    // checksum que o frame emitido pelo processo separado.
    pf_job* job = pf_job_start(kN, kSeed);
    uint64_t w = 0;
    pf_job_run(job, &w);
    const uint64_t lib_checksum = pf_job_checksum(job);
    pf_job_free(job);
    CHECK(lib_checksum == checksum, "checksum do frame == checksum da lib");

    // E os bytes do payload batem com o buffer da lib.
    pf_job* job2 = pf_job_start(kN, kSeed);
    pf_job_run(job2, &w);
    const double* lib_data = pf_job_data(job2);
    const bool same = std::memcmp(lib_data, payload,
                                  static_cast<size_t>(byte_count)) == 0;
    CHECK(same, "payload do frame == buffer da lib byte a byte");
    pf_job_free(job2);
  }

  if (failures == 0) {
    std::printf("OK: frame valido (n=%llu, checksum=%llu)\n",
                static_cast<unsigned long long>(n_points),
                static_cast<unsigned long long>(checksum));
  }
  return failures == 0 ? 0 : 1;
}
