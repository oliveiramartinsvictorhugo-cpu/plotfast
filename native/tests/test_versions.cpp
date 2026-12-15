/*
 * test_versions.cpp — garante que o binário foi ligado contra as versões FIXAS
 * de Ceres e Eigen (Seção 4, steering rust-native.md). Spike F0-3, Tarefa 2.
 *
 * find_package pode, por engano de ambiente, aceitar uma versão errada; este
 * teste fecha esse buraco verificando os macros de versão em tempo de
 * compilação/execução. Falha => dependência fora do fixado.
 */

#include "plotfast_native.h"

#include <ceres/version.h>
#include <Eigen/Core>

#include <cstdio>
#include <cstring>

int main() {
  int failures = 0;

  // Ceres 2.1.0 exato.
  if (CERES_VERSION_MAJOR != 2 || CERES_VERSION_MINOR != 1 ||
      CERES_VERSION_REVISION != 0) {
    std::fprintf(stderr,
                 "FALHA: Ceres %d.%d.%d != 2.1.0 (fixado no plano)\n",
                 CERES_VERSION_MAJOR, CERES_VERSION_MINOR,
                 CERES_VERSION_REVISION);
    ++failures;
  }

  // Eigen 3.4.0 exato.
  if (EIGEN_WORLD_VERSION != 3 || EIGEN_MAJOR_VERSION != 4 ||
      EIGEN_MINOR_VERSION != 0) {
    std::fprintf(stderr,
                 "FALHA: Eigen %d.%d.%d != 3.4.0 (fixado no plano)\n",
                 EIGEN_WORLD_VERSION, EIGEN_MAJOR_VERSION,
                 EIGEN_MINOR_VERSION);
    ++failures;
  }

  // A string de versão da lib deve citar as versões fixas.
  const char* v = pf_native_version();
  if (v == nullptr || std::strstr(v, "2.1.0") == nullptr ||
      std::strstr(v, "3.4.0") == nullptr) {
    std::fprintf(stderr, "FALHA: pf_native_version nao cita 2.1.0/3.4.0: %s\n",
                 v ? v : "(nulo)");
    ++failures;
  }

  if (failures == 0) {
    std::printf("OK: Ceres %d.%d.%d e Eigen %d.%d.%d conferem com o plano\n",
                CERES_VERSION_MAJOR, CERES_VERSION_MINOR, CERES_VERSION_REVISION,
                EIGEN_WORLD_VERSION, EIGEN_MAJOR_VERSION, EIGEN_MINOR_VERSION);
  }
  return failures == 0 ? 0 : 1;
}
