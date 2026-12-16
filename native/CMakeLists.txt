# native/CMakeLists.txt — motor nativo PlotFast (Spike F0-3, Tarefa 2).
#
# Build do sidecar C++ com Ceres 2.1.0 + Eigen 3.4.0 nas versões FIXAS do plano
# (Seção 4 e steering rust-native.md). Compila SEM -ffast-math e em binary64
# (Seção 9). Alvos: biblioteca `plotfast_native` (interface C) e executável
# `plotfast_sidecar`. Testes via CTest.
#
# Obtenção das dependências (fixada e registrada):
#   - Padrão: find_package com checagem ESTRITA de versão (2.1.0 / 3.4.x).
#     Falha de versão = erro de configuração, não aviso.
#   - Alternativa reprodutível (CI/offline): -DPLOTFAST_FETCH_DEPS=ON baixa
#     Eigen 3.4.0 e Ceres 2.1.0 por tag de release fixa (FetchContent).
#   A decisão final de obtenção vai ao relatório do spike e ao ADR do motor
#   nativo.

cmake_minimum_required(VERSION 3.16)

project(plotfast_native
  VERSION 0.1.0
  DESCRIPTION "PlotFast native numeric engine (Ceres/Eigen) — F0-3 spike"
  LANGUAGES CXX)

# ---------------------------------------------------------------------------
# Padrão da linguagem e política de build.
# ---------------------------------------------------------------------------
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
  set(CMAKE_BUILD_TYPE "Release" CACHE STRING "Build type" FORCE)
endif()

enable_testing()

# Versões FIXAS exigidas pelo plano. Mudar só por ADR.
set(PLOTFAST_CERES_VERSION "2.1.0")
set(PLOTFAST_EIGEN_VERSION "3.4.0")

option(PLOTFAST_FETCH_DEPS
  "Baixar Ceres/Eigen por tag fixa via FetchContent em vez de find_package" OFF)

# ---------------------------------------------------------------------------
# Proibir -ffast-math (Seção 9). Protege contra toolchains/flags herdadas que
# o liguem; falha cedo e com mensagem clara.
# ---------------------------------------------------------------------------
function(plotfast_reject_fast_math var_value where)
  if(var_value MATCHES "fast-math|fp:fast")
    message(FATAL_ERROR
      "-ffast-math/-fp:fast detectado em ${where}; proibido pela Seção 9 "
      "(resultados numéricos devem ser reprodutíveis em binary64).")
  endif()
endfunction()

plotfast_reject_fast_math("${CMAKE_CXX_FLAGS}" "CMAKE_CXX_FLAGS")
plotfast_reject_fast_math("${CMAKE_CXX_FLAGS_RELEASE}" "CMAKE_CXX_FLAGS_RELEASE")

# Flags por compilador: otimização sem fast-math, avisos altos.
if(MSVC)
  add_compile_options(/W4 /fp:precise)
else()
  add_compile_options(-Wall -Wextra)
endif()

# ---------------------------------------------------------------------------
# Dependências: Ceres 2.1.0 + Eigen 3.4.0 (versões fixas).
# ---------------------------------------------------------------------------
if(PLOTFAST_FETCH_DEPS)
  include(FetchContent)

  # Eigen 3.4.0 — header-only, por tag de release oficial.
  FetchContent_Declare(Eigen3
    GIT_REPOSITORY https://gitlab.com/libeigen/eigen.git
    GIT_TAG        3.4.0
    GIT_SHALLOW    TRUE)
  set(EIGEN_BUILD_DOC OFF CACHE BOOL "" FORCE)
  set(EIGEN_BUILD_TESTING OFF CACHE BOOL "" FORCE)
  set(BUILD_TESTING OFF CACHE BOOL "" FORCE)
  FetchContent_MakeAvailable(Eigen3)

  # Ceres 2.1.0 — por tag de release oficial. Config mínima (sem solvers
  # esparsos externos) para um build reprodutível no spike.
  FetchContent_Declare(Ceres
    GIT_REPOSITORY https://github.com/ceres-solver/ceres-solver.git
    GIT_TAG        2.1.0
    GIT_SHALLOW    TRUE)
  set(BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
  set(BUILD_TESTING OFF CACHE BOOL "" FORCE)
  set(BUILD_BENCHMARKS OFF CACHE BOOL "" FORCE)
  set(MINIGLOG ON CACHE BOOL "" FORCE)
  set(GFLAGS OFF CACHE BOOL "" FORCE)
  set(SUITESPARSE OFF CACHE BOOL "" FORCE)
  set(CXSPARSE OFF CACHE BOOL "" FORCE)
  set(LAPACK OFF CACHE BOOL "" FORCE)
  # As especializações de Schur geram dezenas de unidades de template pesadas
  # que deixam o build do Ceres no MSVC muito lento. São apenas otimização de
  # desempenho, não afetam correção; desligadas para reduzir o custo do build
  # sem alterar os resultados dos modelos densos desta fase.
  set(SCHUR_SPECIALIZATIONS OFF CACHE BOOL "" FORCE)
  # Eigen e Ceres definem, cada um, um alvo `uninstall`; no mesmo build tree
  # eles colidem (CMP0002). Como não instalamos nenhum deles aqui, desligamos o
  # alvo de desinstalação do Ceres (o do Eigen é criado primeiro).
  set(PROVIDE_UNINSTALL_TARGET OFF CACHE BOOL "" FORCE)
  FetchContent_MakeAvailable(Ceres)
else()
  # Checagem ESTRITA de versão: EXACT para Ceres; Eigen exige >= 3.4 e um
  # assert explícito para a 3.4.x (a família 3.4 é a fixada).
  find_package(Ceres ${PLOTFAST_CERES_VERSION} EXACT REQUIRED)
  find_package(Eigen3 ${PLOTFAST_EIGEN_VERSION} REQUIRED NO_MODULE)

  if(DEFINED EIGEN3_VERSION_STRING AND
     NOT EIGEN3_VERSION_STRING VERSION_EQUAL "${PLOTFAST_EIGEN_VERSION}")
    message(FATAL_ERROR
      "Eigen ${EIGEN3_VERSION_STRING} encontrado; o plano fixa "
      "${PLOTFAST_EIGEN_VERSION} (Seção 4). Ajuste o ambiente ou use "
      "-DPLOTFAST_FETCH_DEPS=ON.")
  endif()
endif()

# ---------------------------------------------------------------------------
# Biblioteca do núcleo (interface C).
# ---------------------------------------------------------------------------
add_library(plotfast_native STATIC
  src/plotfast_native.cpp)

target_include_directories(plotfast_native
  PUBLIC "${CMAKE_CURRENT_SOURCE_DIR}/include")

# O solver e a decomposição SVD usam as versões fixas de Ceres e Eigen.
target_link_libraries(plotfast_native
  PUBLIC Ceres::ceres Eigen3::Eigen)

# ---------------------------------------------------------------------------
# Executável sidecar (I/O de processo entra na Tarefa 3; aqui só o esqueleto).
# ---------------------------------------------------------------------------
add_executable(plotfast_sidecar
  src/sidecar_main.cpp)
target_link_libraries(plotfast_sidecar PRIVATE plotfast_native)

# ---------------------------------------------------------------------------
# Testes (CTest).
# ---------------------------------------------------------------------------
add_executable(test_generator tests/test_generator.cpp)
target_link_libraries(test_generator PRIVATE plotfast_native)
add_test(NAME generator COMMAND test_generator)

# Confere, em tempo de execução, que o binário foi ligado contra as versões
# fixas (fecha o buraco de find_package aceitar uma versão errada por engano).
add_executable(test_versions tests/test_versions.cpp)
target_link_libraries(test_versions PRIVATE plotfast_native Ceres::ceres Eigen3::Eigen)
add_test(NAME versions COMMAND test_versions)

# Executa o sidecar e valida o frame binário (cabeçalho + payload + checksum).
# Recebe o caminho do executável sidecar como argumento.
add_executable(test_frame tests/test_frame.cpp)
target_link_libraries(test_frame PRIVATE plotfast_native)
add_test(NAME frame COMMAND test_frame "$<TARGET_FILE:plotfast_sidecar>")

add_executable(test_fit_abi tests/test_fit_abi.cpp)
target_link_libraries(test_fit_abi PRIVATE plotfast_native)
add_test(NAME fit_abi COMMAND test_fit_abi)

add_executable(test_fit_solver tests/test_fit_solver.cpp)
target_link_libraries(test_fit_solver PRIVATE plotfast_native)
add_test(NAME fit_solver COMMAND test_fit_solver)
