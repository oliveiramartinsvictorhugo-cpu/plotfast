/*
 * plotfast_native.h — interface C (ABI estável) do motor nativo PlotFast.
 *
 * Spike 3 (F0-3), Tarefa 1. Esta é a fronteira C exigida pela Seção 9 do plano
 * ("extrair o kernel.cpp ... para uma biblioteca C++ com interface C, sem nada
 * do navegador") e pela ordem de entrega do motor (passo 1 da Fase 0).
 *
 * Toda a API é `extern "C"`: nenhum tipo C++ cruza o ABI. Isso mantém o mesmo
 * código-fonte compilável em nativo (CMake, sidecar) e, no futuro, em
 * WebAssembly (Emscripten), conforme Seções 4 e 9 e o steering `rust-native.md`.
 *
 * Precisão: IEEE 754 binary64. Compilar SEM `-ffast-math` (Seção 9).
 *
 * NOTA DE PROVENIÊNCIA (verifiquei por inspeção do legado):
 *   O protótipo `plotfast-html/PlotFast.html` NÃO contém o `kernel.cpp` como
 *   código-fonte. Ele embute apenas o artefato WebAssembly compilado (base64,
 *   bloco `plotfast-cpp-module`, `createPlotFastCpp`) e a camada JS que o chama
 *   (`plotfast-cpp-adapter`). O código C++ original do kernel vive no pipeline
 *   de build daquele projeto, que não está neste repositório. O que foi possível
 *   extrair, sem copiar código, é o CONTRATO do ABI exportado pelo WASM
 *   (função `_pf_fit`) e os parâmetros do solver, documentados abaixo em
 *   `pf_fit()`. A implementação numérica de `pf_fit` com Ceres/Eigen é trabalho
 *   da Fase 1 (com casos dourados); neste spike ela é apenas declarada.
 */

#ifndef PLOTFAST_NATIVE_H
#define PLOTFAST_NATIVE_H

#include <stdint.h>
#include <stddef.h>

#ifdef __cplusplus
extern "C" {
#endif

/* ------------------------------------------------------------------------- */
/* Versão da biblioteca e das dependências numéricas fixadas (Seção 4).      */
/* ------------------------------------------------------------------------- */

#define PLOTFAST_NATIVE_ABI_VERSION 1

/* Versões FIXAS do plano. A checagem em tempo de configuração (CMake) e um
 * teste em tempo de execução garantem que o binário foi ligado contra elas. */
#define PLOTFAST_CERES_VERSION_STRING "2.1.0"
#define PLOTFAST_EIGEN_VERSION_STRING "3.4.0"

/* String de versão da própria lib (preenchida pelo build). */
const char* pf_native_version(void);

/* ------------------------------------------------------------------------- */
/* Códigos de status comuns.                                                 */
/* ------------------------------------------------------------------------- */

typedef enum pf_status {
  PF_OK = 0,
  PF_RUNNING = 1,        /* job ainda em curso                               */
  PF_DONE = 2,           /* job concluído com sucesso                        */
  PF_ERR_INVALID_ARG = -1,
  PF_ERR_OUT_OF_MEMORY = -2,
  PF_ERR_CANCELLED = -3,
  PF_ERR_NOT_IMPLEMENTED = -4
} pf_status;

/* ========================================================================= */
/* 1. Geração de pontos (caminho de dados do Spike 3).                       */
/*                                                                           */
/*    Produz N pontos float64 sintéticos e determinísticos a partir de uma   */
/*    semente. É o payload que o sidecar entrega ao webview como ArrayBuffer */
/*    (Seção 4: "Arrays em binário, não em JSON"). O cálculo não depende do  */
/*    navegador. O cancelamento é tratado ENCERRANDO O PROCESSO sidecar      */
/*    (Seção 4); esta API só precisa ser interrompível entre blocos.         */
/* ========================================================================= */

typedef struct pf_job pf_job;

/*
 * Inicia a geração de `n_points` valores float64 a partir de `seed`.
 * Retorna NULL em falha de alocação. O trabalho é feito sob demanda em
 * `pf_job_step`/`pf_job_run` para permitir checagem de progresso.
 */
pf_job* pf_job_start(uint64_t n_points, uint64_t seed);

/*
 * Gera até `max_points` pontos adicionais neste passo (0 = sem limite, gera
 * tudo de uma vez). Retorna:
 *   PF_RUNNING  — ainda há pontos a gerar;
 *   PF_DONE     — geração concluída;
 *   PF_ERR_*    — erro.
 * `*out_written` recebe o total acumulado de pontos já gerados.
 */
pf_status pf_job_step(pf_job* job, uint64_t max_points, uint64_t* out_written);

/* Gera todos os pontos restantes de uma vez. Equivale a pf_job_step(job,0,..). */
pf_status pf_job_run(pf_job* job, uint64_t* out_written);

/* Total de pontos solicitados ao iniciar o job. */
uint64_t pf_job_count(const pf_job* job);

/*
 * Ponteiro para o buffer de saída (binary64 contíguo, little-endian no alvo),
 * válido enquanto o job existir. NULL se ainda não houver dados.
 * Tamanho em bytes = pf_job_count(job) * sizeof(double).
 */
const double* pf_job_data(const pf_job* job);

/*
 * Soma de verificação determinística (FNV-1a de 64 bits sobre os bytes do
 * buffer já gerado). Usada pelo sidecar/host para conferir a integridade do
 * ArrayBuffer sem reserializar os dados. Retorna 0 se não houver dados.
 */
uint64_t pf_job_checksum(const pf_job* job);

/* Libera o job e seu buffer. Seguro com NULL. */
void pf_job_free(pf_job* job);

/* ========================================================================= */
/* 2. Contrato do solver (ABI extraído do legado; implementação na Fase 1).  */
/*                                                                           */
/*    Reproduz fielmente a assinatura exportada pelo WASM do protótipo       */
/*    (`_pf_fit`) e os parâmetros do solver documentados no adaptador JS     */
/*    (`plotfast-cpp-adapter` / `plotfast-cpp-bridge`). Nada é copiado do     */
/*    código do kernel (ele não está no repositório); apenas o contrato.     */
/*                                                                           */
/*    Parâmetros do solver legado (release 2026.10.26-cpp-co7):              */
/*      algoritmo .............. Ceres LM / DENSE_QR / autodiff / multistart  */
/*                               / active-bound polish + coordinate release   */
/*      maxIterationsPerSolve .. 500                                          */
/*      functionTolerance ...... 1e-12                                        */
/*      gradientTolerance ...... 1e-10                                        */
/*      parameterTolerance ..... 1e-12                                        */
/*      rankRelativeCutoff ..... 1e-10                                        */
/*      covarianceConditionLimit 1e8                                          */
/*      activeFaceTolerance .... 1e-9                                         */
/*      precisão ............... IEEE 754 binary64                           */
/*                                                                           */
/*    Layout do buffer de saída `out` (doubles), conforme o adaptador:       */
/*      [0] cost            [1] converged (0/1)   [2] iterations              */
/*      [3] rank            [4] conditionNumber   [5] hasCovariance (0/1)     */
/*      [6] boundCount      [7] termination                                  */
/*      [8 .. 8+k)          -> q (parâmetros ajustados)                       */
/*      [8+k .. 8+k+m)      -> resíduos (m = 2*n para modelos AC, n p/ T)     */
/*      [8+k+m .. +k*k)     -> covariância em espaço q (linha-maior)          */
/*                                                                           */
/*    OBS.: esta função AINDA NÃO calcula nada neste spike; retorna          */
/*    PF_ERR_NOT_IMPLEMENTED. Será implementada na Fase 1 com Ceres/Eigen e   */
/*    validada contra os casos dourados e o SciPy (Seção 9).                 */
/* ========================================================================= */

typedef struct pf_fit_input {
  int32_t  model;        /* id do modelo (ver biblioteca de modelos, Fase 1) */
  int32_t  n;            /* número de pontos                                 */
  int32_t  k;            /* número de parâmetros livres                      */
  int32_t  n_starts;     /* número de chutes iniciais (multistart)           */
  const double* x;       /* [n]                                              */
  const double* y;       /* [n]                                              */
  const double* yy;      /* [n] (segunda componente p/ AC; zeros se não usar)*/
  const double* w;       /* [n] pesos da 1a componente                       */
  const double* ww;      /* [n] pesos da 2a componente                       */
  const double* lower;   /* [k] limites inferiores                           */
  const double* upper;   /* [k] limites superiores                           */
  const double* starts;  /* [n_starts * k] achatado                          */
  const double* codes;   /* termos de taxa ativos (modelos de temperatura)   */
  const double* fixed;   /* [18] configuração / parâmetros fixos             */
  int32_t  absolute_sigma; /* 1 = sigma absoluto; 0 = escala comum           */
} pf_fit_input;

/*
 * Executa o ajuste e escreve o resultado em `out` (ver layout acima).
 * `out_len` é a capacidade de `out` em doubles; precisa ser
 *   >= 8 + k + m + k*k, com m = (model < 6 ? 2*n : n).
 * Retorna PF_OK em sucesso.
 * Na Fase 0 retorna PF_ERR_NOT_IMPLEMENTED sem tocar `out`.
 */
pf_status pf_fit(const pf_fit_input* in, double* out, size_t out_len);

#ifdef __cplusplus
} /* extern "C" */
#endif

#endif /* PLOTFAST_NATIVE_H */
