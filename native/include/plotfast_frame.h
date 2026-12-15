/*
 * plotfast_frame.h — formato do frame binário do sidecar PlotFast (Spike F0-3).
 *
 * Define o cabeçalho que precede o payload de pontos no stdout do sidecar
 * (transporte "Opção A" do design.md). É a fronteira de dados entre o
 * executável C++ e o núcleo Rust/Tauri (Tarefa 5): o Rust lê este cabeçalho,
 * confere magic/contagem/checksum e repassa o payload cru ao webview como
 * ArrayBuffer (Seção 4: "Arrays em binário, não em JSON").
 *
 * Tudo é little-endian (alvos de interesse: x86-64 e arm64, ambos LE). Se algum
 * dia houver alvo big-endian, a conversão fica no leitor, não aqui.
 *
 * Layout (empacotado, 32 bytes):
 *   offset  tamanho  campo
 *   0       4        magic      = {'P','F','S','1'}
 *   4       4        version    = PF_FRAME_VERSION (u32 LE)
 *   8       8        n_points   (u64 LE) — número de doubles no payload
 *   16      8        byte_count (u64 LE) — n_points * sizeof(double)
 *   24      8        checksum   (u64 LE) — FNV-1a sobre os bytes do payload
 *   32      ...      payload    = double[n_points] (binary64 LE), contíguo
 *
 * O checksum DEVE bater com pf_job_checksum() sobre o mesmo buffer.
 */

#ifndef PLOTFAST_FRAME_H
#define PLOTFAST_FRAME_H

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#define PF_FRAME_MAGIC0 'P'
#define PF_FRAME_MAGIC1 'F'
#define PF_FRAME_MAGIC2 'S'
#define PF_FRAME_MAGIC3 '1'
#define PF_FRAME_VERSION 1u
#define PF_FRAME_HEADER_BYTES 32u

#ifdef __cplusplus
} /* extern "C" */
#endif

#endif /* PLOTFAST_FRAME_H */
