/*
 * plotfast_native.cpp — implementação do núcleo nativo PlotFast (interface C).
 *
 * Núcleo nativo PlotFast, sem dependência de navegador (Seção 9).
 *
 * Escopo desta tarefa:
 *   - Gerador determinístico de N pontos float64 (caminho de dados do spike).
 *   - Checksum determinístico (FNV-1a 64 bits) sobre o buffer.
 *   - Solver pf_fit com Ceres 2.1.0 / Eigen 3.4.0 para os modelos básicos.
 *
 * Ceres/Eigen e o solver permanecem fora da API pública C++: somente a
 * interface C estável atravessa a fronteira do núcleo.
 */

#include "plotfast_native.h"

#include <ceres/ceres.h>
#include <Eigen/Core>
#include <Eigen/SVD>

#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <limits>
#include <new>
#include <numeric>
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
         PLOTFAST_EIGEN_VERSION_STRING " (abi 2, f1-3 fit contract)";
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

pf_status pf_fit_output_size(int32_t n, int32_t k, size_t* out_size) {
  if (!out_size || n <= 0 || k <= 0) return PF_ERR_INVALID_ARG;
  const size_t nn = static_cast<size_t>(n);
  const size_t kk = static_cast<size_t>(k);
  const size_t max_size = std::numeric_limits<size_t>::max();
  if (kk > max_size - 8u - nn) return PF_ERR_INVALID_ARG;
  const size_t base = 8u + kk + nn;
  if (kk > (max_size - base) / kk) return PF_ERR_INVALID_ARG;
  *out_size = base + kk * kk;
  return PF_OK;
}

namespace {

int32_t expected_parameter_count(int32_t model) {
  switch (model) {
    case PF_FIT_MODEL_LINEAR: return 2;
    case PF_FIT_MODEL_GAUSSIAN: return 4;
    case PF_FIT_MODEL_EXPONENTIAL: return 3;
    default: return 0;
  }
}

bool is_positive_parameter(int32_t model, int32_t index) {
  return (model == PF_FIT_MODEL_GAUSSIAN && index == 3) ||
         (model == PF_FIT_MODEL_EXPONENTIAL && index == 2);
}

bool valid_fit_input(const pf_fit_input* in) {
  if (!in || in->n <= 0 || in->k <= 0 || in->n_starts != 1 || !in->x ||
      !in->y || !in->w || !in->starts) {
    return false;
  }
  if (expected_parameter_count(in->model) != in->k) return false;
  if (in->weight_mode < PF_FIT_WEIGHT_NONE ||
      in->weight_mode > PF_FIT_WEIGHT_COMMON_SCALE) return false;
  if (in->max_iterations < 1 || in->max_iterations > 100000 ||
      !std::isfinite(in->function_tolerance) || in->function_tolerance <= 0.0 ||
      !std::isfinite(in->gradient_tolerance) || in->gradient_tolerance <= 0.0 ||
      !std::isfinite(in->parameter_tolerance) || in->parameter_tolerance <= 0.0) {
    return false;
  }

  const size_t n = static_cast<size_t>(in->n);
  const size_t k = static_cast<size_t>(in->k);
  const size_t starts_count = static_cast<size_t>(in->n_starts);
  if (starts_count > std::numeric_limits<size_t>::max() / k) return false;
  const size_t total_starts = starts_count * k;
  size_t free_parameters = k;

  for (size_t i = 0; i < n; ++i) {
    if (!std::isfinite(in->x[i]) || !std::isfinite(in->y[i]) ||
        !std::isfinite(in->w[i]) || in->w[i] <= 0.0) {
      return false;
    }
  }
  for (size_t p = 0; p < k; ++p) {
    const double lower = in->lower ? in->lower[p] : -std::numeric_limits<double>::infinity();
    const double upper = in->upper ? in->upper[p] : std::numeric_limits<double>::infinity();
    if (std::isnan(lower) || std::isnan(upper) || lower == std::numeric_limits<double>::infinity() ||
        upper == -std::numeric_limits<double>::infinity() || !(lower < upper)) {
      return false;
    }
    if (in->lower && std::isfinite(lower) &&
        is_positive_parameter(in->model, static_cast<int32_t>(p)) && lower <= 0.0) {
      return false;
    }
    if (in->fixed && in->fixed[p] > 1) return false;
    if (in->fixed && in->fixed[p] == 1) --free_parameters;
  }
  if (n < free_parameters) return false;
  for (size_t i = 0; i < total_starts; ++i) {
    if (!std::isfinite(in->starts[i])) return false;
  }
  for (size_t start = 0; start < starts_count; ++start) {
    for (size_t p = 0; p < k; ++p) {
      const double value = in->starts[start * k + p];
      const double lower = in->lower ? in->lower[p] : -std::numeric_limits<double>::infinity();
      const double upper = in->upper ? in->upper[p] : std::numeric_limits<double>::infinity();
      if (value < lower || value > upper ||
          (is_positive_parameter(in->model, static_cast<int32_t>(p)) && value <= 0.0)) {
        return false;
      }
    }
  }
  return true;
}

}  // namespace

namespace {

constexpr double kRankRelativeCutoff = 1e-10;
constexpr double kCovarianceConditionLimit = 1e8;
constexpr double kActiveFaceTolerance = 1e-9;

template <typename T>
T predict(int32_t model, const T* const* p, double x) {
  const T tx = T(x);
  if (model == PF_FIT_MODEL_LINEAR) return p[0][0] + p[1][0] * tx;
  if (model == PF_FIT_MODEL_GAUSSIAN) {
    const T z = (tx - p[2][0]) / p[3][0];
    using std::exp;
    return p[0][0] + p[1][0] * exp(T(-0.5) * z * z);
  }
  using std::exp;
  return p[0][0] + p[1][0] * exp(-tx / p[2][0]);
}

struct FitResidual {
  FitResidual(int32_t model_in, double x_in, double y_in, double weight_in)
      : model(model_in), x(x_in), y(y_in), weight(weight_in) {}

  template <typename T>
  bool operator()(T const* const* parameters, T* residuals) const {
    residuals[0] = T(weight) * (predict(model, parameters, x) - T(y));
    return true;
  }

  int32_t model;
  double x;
  double y;
  double weight;
};

double predict_double(int32_t model, const std::vector<double>& p, double x) {
  if (model == PF_FIT_MODEL_LINEAR) return p[0] + p[1] * x;
  if (model == PF_FIT_MODEL_GAUSSIAN) {
    const double z = (x - p[2]) / p[3];
    return p[0] + p[1] * std::exp(-0.5 * z * z);
  }
  return p[0] + p[1] * std::exp(-x / p[2]);
}

bool near_bound(double value, double bound) {
  if (!std::isfinite(bound)) return false;
  const double scale = std::max(1.0, std::max(std::abs(value), std::abs(bound)));
  return std::abs(value - bound) <= kActiveFaceTolerance * scale;
}

}  // namespace

pf_status pf_fit(const pf_fit_input* in, double* out, size_t out_len) {
  if (!in || !out || !valid_fit_input(in)) return PF_ERR_INVALID_ARG;
  size_t required = 0;
  const pf_status size_status = pf_fit_output_size(in->n, in->k, &required);
  if (size_status != PF_OK || out_len < required) return PF_ERR_INVALID_ARG;

  const size_t k = static_cast<size_t>(in->k);
  const size_t n = static_cast<size_t>(in->n);
  try {
    std::vector<double> parameters(in->starts, in->starts + k);
    std::vector<double*> parameter_blocks(k);
    std::vector<size_t> free_indices;
    free_indices.reserve(k);
    for (size_t p = 0; p < k; ++p) {
      parameter_blocks[p] = &parameters[p];
      if (!in->fixed || in->fixed[p] == 0) free_indices.push_back(p);
    }
    if (n < free_indices.size()) return PF_ERR_INVALID_ARG;

    ceres::Problem problem;
    for (size_t p = 0; p < k; ++p) {
      problem.AddParameterBlock(parameter_blocks[p], 1);
      if (in->fixed && in->fixed[p] == 1) {
        problem.SetParameterBlockConstant(parameter_blocks[p]);
        continue;
      }
      const bool positive = is_positive_parameter(in->model, static_cast<int32_t>(p));
      double lower = in->lower ? in->lower[p] : -std::numeric_limits<double>::infinity();
      const double upper = in->upper ? in->upper[p] : std::numeric_limits<double>::infinity();
      if (positive && lower <= 0.0) lower = std::numeric_limits<double>::denorm_min();
      if (std::isfinite(lower)) problem.SetParameterLowerBound(parameter_blocks[p], 0, lower);
      if (std::isfinite(upper)) problem.SetParameterUpperBound(parameter_blocks[p], 0, upper);
    }

    for (size_t i = 0; i < n; ++i) {
      auto* cost = new ceres::DynamicAutoDiffCostFunction<FitResidual, 4>(
          new FitResidual(in->model, in->x[i], in->y[i], in->w[i]));
      for (size_t p = 0; p < k; ++p) cost->AddParameterBlock(1);
      cost->SetNumResiduals(1);
      problem.AddResidualBlock(cost, nullptr, parameter_blocks);
    }

    ceres::Solver::Summary summary;
    bool converged = true;
    if (!free_indices.empty()) {
      ceres::Solver::Options options;
      options.trust_region_strategy_type = ceres::LEVENBERG_MARQUARDT;
      options.linear_solver_type = ceres::DENSE_QR;
      options.num_threads = 1;
      options.max_num_iterations = in->max_iterations;
      options.function_tolerance = in->function_tolerance;
      options.gradient_tolerance = in->gradient_tolerance;
      options.parameter_tolerance = in->parameter_tolerance;
      options.minimizer_progress_to_stdout = false;
      options.logging_type = ceres::SILENT;
      ceres::Solve(options, &problem, &summary);
      if (!summary.IsSolutionUsable()) return PF_ERR_NUMERICAL;
      converged = summary.termination_type == ceres::CONVERGENCE;
    }

    const size_t residual_offset = 8u + k;
    const size_t covariance_offset = residual_offset + n;
    const double nan = std::numeric_limits<double>::quiet_NaN();
    std::vector<double> result(required, nan);
    double weighted_sum_squares = 0.0;
    double weighted_y_sum_squares = 0.0;
    size_t bound_count = 0;
    for (size_t p = 0; p < k; ++p) {
      result[8u + p] = parameters[p];
      if ((!in->fixed || in->fixed[p] == 0) &&
          (near_bound(parameters[p], in->lower ? in->lower[p] : -std::numeric_limits<double>::infinity()) ||
           near_bound(parameters[p], in->upper ? in->upper[p] : std::numeric_limits<double>::infinity()))) {
        ++bound_count;
      }
    }
    for (size_t i = 0; i < n; ++i) {
      const double residual = predict_double(in->model, parameters, in->x[i]) - in->y[i];
      const double weighted = in->w[i] * residual;
      if (!std::isfinite(residual) || !std::isfinite(weighted)) return PF_ERR_NUMERICAL;
      result[residual_offset + i] = residual;
      weighted_sum_squares += weighted * weighted;
      const double weighted_y = in->w[i] * in->y[i];
      weighted_y_sum_squares += weighted_y * weighted_y;
    }
    const double cost = free_indices.empty() ? 0.5 * weighted_sum_squares : summary.final_cost;
    if (!std::isfinite(cost) || cost < 0.0) return PF_ERR_NUMERICAL;
    result[0] = cost;
    result[1] = converged ? PF_FIT_CONVERGED : PF_FIT_NO_CONVERGENCE;
    result[2] = free_indices.empty()
        ? 0.0
        : static_cast<double>(summary.num_successful_steps +
                              summary.num_unsuccessful_steps);
    result[5] = 0.0;
    result[6] = static_cast<double>(bound_count);
    result[7] = converged ? PF_FIT_TERM_CONVERGENCE : PF_FIT_TERM_MAX_ITERATIONS;

    if (!free_indices.empty()) {
      ceres::Problem::EvaluateOptions evaluate_options;
      evaluate_options.parameter_blocks.reserve(free_indices.size());
      for (size_t index : free_indices) evaluate_options.parameter_blocks.push_back(parameter_blocks[index]);
      evaluate_options.num_threads = 1;
      ceres::CRSMatrix sparse_jacobian;
      if (!problem.Evaluate(evaluate_options, nullptr, nullptr, nullptr, &sparse_jacobian)) {
        return PF_ERR_NUMERICAL;
      }
      Eigen::MatrixXd jacobian = Eigen::MatrixXd::Zero(
          sparse_jacobian.num_rows, sparse_jacobian.num_cols);
      for (int row = 0; row < sparse_jacobian.num_rows; ++row) {
        for (int entry = sparse_jacobian.rows[row];
             entry < sparse_jacobian.rows[row + 1]; ++entry) {
          jacobian(row, sparse_jacobian.cols[entry]) = sparse_jacobian.values[entry];
        }
      }
      Eigen::JacobiSVD<Eigen::MatrixXd> svd(jacobian, Eigen::ComputeThinU | Eigen::ComputeThinV);
      const Eigen::VectorXd singular_values = svd.singularValues();
      const double largest = singular_values.size() == 0 ? 0.0 : singular_values[0];
      size_t rank = 0;
      for (Eigen::Index i = 0; i < singular_values.size(); ++i) {
        if (largest > 0.0 && singular_values[i] > largest * kRankRelativeCutoff) ++rank;
      }
      result[3] = static_cast<double>(rank);
      double condition = nan;
      if (rank == free_indices.size() && rank > 0) {
        condition = largest / singular_values[static_cast<Eigen::Index>(rank - 1)];
        result[4] = condition;
      }

      const int64_t dof = static_cast<int64_t>(n) - static_cast<int64_t>(free_indices.size());
      const double scale_floor = std::numeric_limits<double>::epsilon() *
          weighted_y_sum_squares;
      const bool scale_available = in->weight_mode == PF_FIT_WEIGHT_SIGMA ||
          (in->weight_mode == PF_FIT_WEIGHT_COMMON_SCALE && dof > 0 &&
           2.0 * cost > scale_floor);
      const bool covariance_available = converged && rank == free_indices.size() &&
          condition < kCovarianceConditionLimit && dof > 0 && bound_count == 0 &&
          scale_available && in->weight_mode != PF_FIT_WEIGHT_NONE;
      if (covariance_available) {
        Eigen::VectorXd inverse_squared = singular_values.array().square().inverse();
        Eigen::MatrixXd free_covariance =
            svd.matrixV() * inverse_squared.asDiagonal() * svd.matrixV().transpose();
        if (in->weight_mode == PF_FIT_WEIGHT_COMMON_SCALE) {
          free_covariance *= (2.0 * cost) / static_cast<double>(dof);
        }
        bool finite_covariance = free_covariance.allFinite();
        if (finite_covariance) {
          for (size_t row = 0; row < free_indices.size(); ++row) {
            for (size_t col = 0; col < free_indices.size(); ++col) {
              result[covariance_offset + free_indices[row] * k + free_indices[col]] =
                  free_covariance(static_cast<Eigen::Index>(row), static_cast<Eigen::Index>(col));
            }
          }
          result[5] = 1.0;
        }
      }
    } else {
      result[3] = 0.0;
    }

    std::copy(result.begin(), result.end(), out);
    return PF_OK;
  } catch (const std::bad_alloc&) {
    return PF_ERR_OUT_OF_MEMORY;
  } catch (...) {
    return PF_ERR_NUMERICAL;
  }
}
