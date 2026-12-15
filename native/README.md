# native/

Motor nativo em **C++** (Ceres 2.1.0, Eigen 3.4.0), compilado como *sidecar* do
aplicativo Tauri. Build por CMake/CTest (ver `.github/workflows/native.yml`).

A versão das dependências é fixa (Seção 4) e só muda por PR com ADR. A
configuração exata (obtenção de Ceres/Eigen, flags de compilação) sai do spike
F0-3 e do ADR do motor nativo.

Esqueleto no marco Q0: ainda sem `CMakeLists.txt` nem código.
