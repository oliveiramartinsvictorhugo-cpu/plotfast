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
 *   de build daquele projeto, que não está neste repositório. A ABI v2 abaixo
 *   é um contrato novo do PlotFast, não uma cópia do kernel. `pf_fit` já valida
 *   a estrutura/entrada, mas a implementação numérica com Ceres/Eigen fica na
 *   Tarefa 4 da Fase 1.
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

#define PLOTFAST_NATIVE_ABI_VERSION 2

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
  PF_ERR_NOT_IMPLEMENTED = -4,
  PF_ERR_NUMERICAL = -5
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
/* 2. Contrato C do solver de ajuste — ABI v2.                               */
/*                                                                           */
/* Implementação numérica fica na Tarefa 4. Esta fronteira define três       */
/* modelos escalares iniciais, pesos residuais, limites, parâmetros fixos,   */
/* opções e layout único de resultado; não copia código do protótipo legado. */
/* ========================================================================= */

typedef enum pf_fit_model {
  PF_FIT_MODEL_LINEAR = 1,
  PF_FIT_MODEL_GAUSSIAN = 2,
  PF_FIT_MODEL_EXPONENTIAL = 3
} pf_fit_model;

typedef enum pf_fit_result_status {
  PF_FIT_CONVERGED = 0,
  PF_FIT_NO_CONVERGENCE = 1
} pf_fit_result_status;

typedef enum pf_fit_termination {
  PF_FIT_TERM_CONVERGENCE = 0,
  PF_FIT_TERM_MAX_ITERATIONS = 1,
  PF_FIT_TERM_NUMERICAL_FAILURE = 2
} pf_fit_termination;

typedef enum pf_fit_weight_mode {
  PF_FIT_WEIGHT_NONE = 0,
  PF_FIT_WEIGHT_SIGMA = 1,
  PF_FIT_WEIGHT_COMMON_SCALE = 2
} pf_fit_weight_mode;

/* ABI v2 modela um y escalar por x. `n` já vem compactado pelo adaptador e
 * todas as observações recebidas são incluídas. `k` conta todos os parâmetros,
 * inclusive fixos. Os IDs dos modelos são estáveis: linear=1, gaussian=2,
 * exponential=3. */
typedef struct pf_fit_input {
  int32_t model;                 /* pf_fit_model                              */
  int32_t n;                     /* número positivo de pontos compactados     */
  int32_t k;                     /* número total de parâmetros               */
  int32_t n_starts;              /* positivo; starts tem forma [n_starts][k] */
  const double* x;               /* [n], finito                               */
  const double* y;               /* [n], finito                               */
  const double* w;               /* [n], multiplicador residual > 0          */
  const double* lower;           /* [k], opcional; -infinito = sem limite    */
  const double* upper;           /* [k], opcional; +infinito = sem limite    */
  const double* starts;          /* [n_starts*k], finito e dentro dos limites */
  const uint8_t* fixed;          /* [k] flags 0/1; NULL significa livres     */
  int32_t weight_mode;           /* pf_fit_weight_mode; preserva política TS */
  int32_t max_iterations;        /* 1..100000                                 */
  double function_tolerance;     /* finito e > 0                              */
  double gradient_tolerance;     /* finito e > 0                              */
  double parameter_tolerance;    /* finito e > 0                              */
} pf_fit_input;

/* Capacidade exigida para a saída ABI v2: 8 + k + n + k*k doubles. Retorna
 * PF_ERR_INVALID_ARG em dimensão inválida/overflow e preserva out_size. */
pf_status pf_fit_output_size(int32_t n, int32_t k, size_t* out_size);

/* Layout de `out`: [0] cost = 1/2 soma(residual ponderado^2); [1] status
 * pf_fit_result_status; [2] iterações; [3] posto; [4] condição;
 * [5] has_covariance; [6] número de parâmetros no limite; [7] término;
 * [8..8+k) parâmetros físicos; [8+k..8+k+n) resíduos sem ponderar na unidade
 * de y; [8+k+n..8+k+n+k*k) covariância row-major sobre os k parâmetros.
 * Campos indisponíveis de posto/condição/covariância são NaN, nunca zero.
 * Com has_covariance=0, todo o segmento de covariância é NaN; células de
 * parâmetros fixos também são NaN quando a covariância existir.
 *
 * `w` multiplica o residual: 1 sem sigma ou 1/sigma. weight_mode distingue
 * nenhum peso, sigma absoluto e escala residual comum estimada. Um ajuste válido
 * sem convergência retorna PF_OK e PF_FIT_NO_CONVERGENCE em out[1]. Entrada
 * inválida retorna PF_ERR_INVALID_ARG, falha interna futura usa
 * PF_ERR_NUMERICAL. Erros não modificam parcialmente `out`. Por enquanto,
 * entrada estruturalmente válida retorna PF_ERR_NOT_IMPLEMENTED sem tocar out.
 */
pf_status pf_fit(const pf_fit_input* in, double* out, size_t out_len);

#ifdef __cplusplus
} /* extern "C" */
#endif

#endif /* PLOTFAST_NATIVE_H */
