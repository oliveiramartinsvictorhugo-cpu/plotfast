/*
 * sidecar_main.cpp — executável sidecar do motor nativo PlotFast (Spike F0-3).
 *
 * Tarefa 3. Gera N pontos float64 sintéticos (padrão: 1.000.000) e os entrega
 * em stdout como um frame binário (cabeçalho + payload), SEM JSON (Seção 4).
 * O progresso vai por stderr (canal separado, não contamina o payload). O
 * cancelamento é tratado ENCERRANDO O PROCESSO pelo host (Seção 4); este
 * binário só precisa sair a limpo, sem lixo no stdout, quando o pipe é fechado.
 *
 * Uso: plotfast_sidecar [n_points] [seed]
 *   n_points  padrão 1000000
 *   seed      padrão 0
 *
 * Saídas:
 *   stdout  frame binário: ver native/include/plotfast_frame.h
 *   stderr  linhas de controle:
 *             "version <string>"            (uma vez, no início)
 *             "progress <written> <total>"  (periódico)
 *             "done <n_points> <checksum>"  (ao concluir com sucesso)
 *             "error <mensagem>"            (em falha)
 *
 * Códigos de saída:
 *   0  sucesso            2  pf_job_start falhou
 *   1  argumento inválido 3  geração incompleta
 *   4  falha de escrita no stdout (pipe fechado / host cancelou)
 */

#include "plotfast_frame.h"
#include "plotfast_native.h"

#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>

#if defined(_WIN32)
#include <fcntl.h>  // _O_BINARY
#include <io.h>     // _setmode, _fileno
#endif

namespace {

// Grava `size` bytes em stdout, tratando escrita parcial. Retorna false se o
// pipe foi fechado (host encerrou o processo / cancelou) ou outra falha de I/O.
bool write_all_stdout(const void* data, size_t size) {
  const unsigned char* p = static_cast<const unsigned char*>(data);
  size_t remaining = size;
  while (remaining > 0) {
    const size_t n = std::fwrite(p, 1, remaining, stdout);
    if (n == 0) {
      return false;  // erro de escrita (ex.: EPIPE / pipe fechado)
    }
    p += n;
    remaining -= n;
  }
  return true;
}

// Serializa um u32/u64 em little-endian no destino, sem depender do endianness
// da máquina (os alvos são LE, mas isto deixa o formato explícito e portável).
void put_u32_le(unsigned char* dst, uint32_t v) {
  dst[0] = static_cast<unsigned char>(v & 0xFF);
  dst[1] = static_cast<unsigned char>((v >> 8) & 0xFF);
  dst[2] = static_cast<unsigned char>((v >> 16) & 0xFF);
  dst[3] = static_cast<unsigned char>((v >> 24) & 0xFF);
}

void put_u64_le(unsigned char* dst, uint64_t v) {
  for (int i = 0; i < 8; ++i) {
    dst[i] = static_cast<unsigned char>((v >> (8 * i)) & 0xFF);
  }
}

}  // namespace

int main(int argc, char** argv) {
#if defined(_WIN32)
  // Essencial no Windows: sem isto, o runtime traduz '\n' (0x0A) em "\r\n" no
  // stdout de modo texto e CORROMPE os bytes binários do payload. Põe stdout em
  // modo binário puro. (Design.md, risco "stdout em modo texto corromper bytes".)
  _setmode(_fileno(stdout), _O_BINARY);
#endif

  if (argc == 2 && std::strcmp(argv[1], "--fit-v2") == 0) {
    // Binary PFF2 request; all scientific arrays cross this process boundary
    // as little-endian bytes, never JSON numbers.
#if defined(_WIN32)
    _setmode(_fileno(stdin), _O_BINARY);
#endif
    std::vector<unsigned char> bytes;
    unsigned char block[65536];
    size_t bytes_read = std::fread(block, 1, sizeof(block), stdin);
    while (bytes_read > 0) { bytes.insert(bytes.end(), block, block + bytes_read); bytes_read = std::fread(block, 1, sizeof(block), stdin); }
    auto get32 = [&bytes](size_t at, uint32_t* value) {
      if (at + 4 > bytes.size()) return false;
      *value = static_cast<uint32_t>(bytes[at]) | (static_cast<uint32_t>(bytes[at + 1]) << 8) |
        (static_cast<uint32_t>(bytes[at + 2]) << 16) | (static_cast<uint32_t>(bytes[at + 3]) << 24);
      return true;
    };
    if (bytes.size() < 56 || std::memcmp(bytes.data(), "PFF2", 4) != 0) return 10;
    uint32_t version, model, n, k, weight_mode, max_iterations;
    if (!get32(4, &version) || !get32(8, &model) || !get32(12, &n) || !get32(16, &k) ||
        !get32(20, &weight_mode) || !get32(24, &max_iterations) || version != 1 || n == 0 || k == 0 ||
        n > static_cast<uint32_t>(INT32_MAX) || k > static_cast<uint32_t>(INT32_MAX)) return 10;
    const size_t arrays_bytes = static_cast<size_t>(3 * n + 3 * k) * sizeof(double) + k;
    if (bytes.size() != 56 + arrays_bytes) return 10;
    auto get_double = [&bytes](size_t at) { double value; std::memcpy(&value, bytes.data() + at, sizeof(value)); return value; };
    const double function_tol = get_double(28), gradient_tol = get_double(36), parameter_tol = get_double(44);
    size_t at = 56;
    std::vector<std::vector<double>> arrays; arrays.reserve(6);
    auto array = [&bytes, &at, &arrays](uint32_t count) {
      arrays.emplace_back(count);
      std::memcpy(arrays.back().data(), bytes.data() + at, static_cast<size_t>(count) * sizeof(double));
      at += static_cast<size_t>(count) * sizeof(double);
      return arrays.back().data();
    };
    const double* x = array(n); const double* y = array(n); const double* w = array(n);
    const double* lower = array(k); const double* upper = array(k); const double* starts = array(k);
    const uint8_t* fixed = bytes.data() + at;
    pf_fit_input input{}; input.model = static_cast<int32_t>(model); input.n = static_cast<int32_t>(n); input.k = static_cast<int32_t>(k);
    input.n_starts = 1; input.x = x; input.y = y; input.w = w; input.lower = lower; input.upper = upper; input.starts = starts; input.fixed = fixed;
    input.weight_mode = static_cast<int32_t>(weight_mode); input.max_iterations = static_cast<int32_t>(max_iterations);
    input.function_tolerance = function_tol; input.gradient_tolerance = gradient_tol; input.parameter_tolerance = parameter_tol;
    size_t out_count = 0;
    if (pf_fit_output_size(input.n, input.k, &out_count) != PF_OK) return 11;
    std::vector<double> output(out_count);
    const pf_status fit_status = pf_fit(&input, output.data(), output.size());
    if (fit_status != PF_OK) return 12;
    if (out_count > UINT32_MAX) return 11;
    const unsigned char header[12] = {'P','F','R','2', 1,0,0,0, static_cast<unsigned char>(out_count),
      static_cast<unsigned char>(out_count >> 8), static_cast<unsigned char>(out_count >> 16), static_cast<unsigned char>(out_count >> 24)};
    if (!write_all_stdout(header, sizeof(header)) || !write_all_stdout(output.data(), output.size() * sizeof(double))) return 4;
    return 0;
  }

  uint64_t n_points = 1000000;  // padrão do Spike 3: 1 milhão
  uint64_t seed = 0;

  if (argc >= 2) {
    char* end = nullptr;
    const unsigned long long v = std::strtoull(argv[1], &end, 10);
    if (end == argv[1] || *end != '\0' || v == 0) {
      std::fprintf(stderr, "error n_points invalido: %s\n", argv[1]);
      return 1;
    }
    n_points = static_cast<uint64_t>(v);
  }
  if (argc >= 3) {
    char* end = nullptr;
    seed = static_cast<uint64_t>(std::strtoull(argv[2], &end, 10));
    if (end == argv[2] || *end != '\0') {
      std::fprintf(stderr, "error seed invalido: %s\n", argv[2]);
      return 1;
    }
  }

  std::fprintf(stderr, "version %s\n", pf_native_version());
  std::fflush(stderr);

  pf_job* job = pf_job_start(n_points, seed);
  if (!job) {
    std::fprintf(stderr, "error pf_job_start falhou (n=%llu)\n",
                 static_cast<unsigned long long>(n_points));
    return 2;
  }

  // Gera em blocos, emitindo progresso entre eles. Blocos mantêm a resposta ao
  // encerramento (o host mata o processo; nós checamos falha de escrita depois).
  const uint64_t kChunk = 50000;
  uint64_t written = 0;
  pf_status st = PF_RUNNING;
  while (st == PF_RUNNING) {
    st = pf_job_step(job, kChunk, &written);
    if (st == PF_RUNNING || st == PF_DONE) {
      std::fprintf(stderr, "progress %llu %llu\n",
                   static_cast<unsigned long long>(written),
                   static_cast<unsigned long long>(n_points));
      std::fflush(stderr);
    }
  }

  if (st != PF_DONE || written != n_points) {
    std::fprintf(stderr, "error geracao incompleta (status=%d, written=%llu)\n",
                 static_cast<int>(st), static_cast<unsigned long long>(written));
    pf_job_free(job);
    return 3;
  }

  const double* data = pf_job_data(job);
  const uint64_t checksum = pf_job_checksum(job);
  const uint64_t byte_count = n_points * static_cast<uint64_t>(sizeof(double));

  if (!data) {
    std::fprintf(stderr, "error buffer nulo apos geracao\n");
    pf_job_free(job);
    return 3;
  }

  // Monta o cabeçalho do frame (little-endian, 32 bytes).
  unsigned char header[PF_FRAME_HEADER_BYTES];
  header[0] = PF_FRAME_MAGIC0;
  header[1] = PF_FRAME_MAGIC1;
  header[2] = PF_FRAME_MAGIC2;
  header[3] = PF_FRAME_MAGIC3;
  put_u32_le(header + 4, PF_FRAME_VERSION);
  put_u64_le(header + 8, n_points);
  put_u64_le(header + 16, byte_count);
  put_u64_le(header + 24, checksum);

  if (!write_all_stdout(header, sizeof(header))) {
    std::fprintf(stderr, "error falha ao escrever cabecalho (pipe fechado?)\n");
    pf_job_free(job);
    return 4;
  }

  // Escreve o payload em blocos; falha de escrita = host encerrou (cancelou).
  const size_t kWriteChunkBytes = 1u << 20;  // 1 MiB por fwrite
  const unsigned char* bytes = reinterpret_cast<const unsigned char*>(data);
  size_t remaining = static_cast<size_t>(byte_count);
  size_t offset = 0;
  while (remaining > 0) {
    const size_t this_chunk = remaining < kWriteChunkBytes ? remaining : kWriteChunkBytes;
    if (!write_all_stdout(bytes + offset, this_chunk)) {
      std::fprintf(stderr, "error falha ao escrever payload (pipe fechado?)\n");
      pf_job_free(job);
      return 4;
    }
    offset += this_chunk;
    remaining -= this_chunk;
  }

  if (std::fflush(stdout) != 0) {
    std::fprintf(stderr, "error falha no flush final do stdout\n");
    pf_job_free(job);
    return 4;
  }

  std::fprintf(stderr, "done %llu %llu\n",
               static_cast<unsigned long long>(n_points),
               static_cast<unsigned long long>(checksum));
  std::fflush(stderr);

  pf_job_free(job);
  return 0;
}
