/* Numeric regression tests for the first Ceres-backed fit models. */

#include "plotfast_native.h"

#include <cmath>
#include <cstdio>
#include <limits>
#include <vector>

static int failures = 0;

#define CHECK(condition, message)                                      \
  do {                                                                 \
    if (!(condition)) {                                                \
      std::fprintf(stderr, "FAIL: %s (%s:%d)\n", message, __FILE__,   \
                   __LINE__);                                          \
      ++failures;                                                      \
    }                                                                  \
  } while (0)

static bool near(double actual, double expected, double tolerance = 1e-8) {
  return std::isfinite(actual) && std::abs(actual - expected) <= tolerance;
}

static pf_fit_input make_input(int model, int n, int k, double* x, double* y,
                               double* w, double* starts, int weight_mode) {
  pf_fit_input in{};
  in.model = model;
  in.n = n;
  in.k = k;
  in.n_starts = 1;
  in.x = x;
  in.y = y;
  in.w = w;
  in.starts = starts;
  in.weight_mode = weight_mode;
  in.max_iterations = 500;
  in.function_tolerance = 1e-12;
  in.gradient_tolerance = 1e-10;
  in.parameter_tolerance = 1e-12;
  return in;
}

static std::vector<double> fit(const pf_fit_input& in) {
  size_t count = 0;
  if (pf_fit_output_size(in.n, in.k, &count) != PF_OK) return {};
  std::vector<double> output(count, std::numeric_limits<double>::quiet_NaN());
  const pf_status status = pf_fit(&in, output.data(), output.size());
  CHECK(status == PF_OK, "valid model returns a fit result");
  return status == PF_OK ? output : std::vector<double>{};
}

static void test_linear_recovery_and_unknown_uncertainty() {
  constexpr int n = 9;
  double x[n], y[n], w[n], starts[] = {8.0, -4.0};
  for (int i = 0; i < n; ++i) {
    x[i] = static_cast<double>(i - 4);
    y[i] = 1.25 - 0.75 * x[i];
    w[i] = 1.0;
  }
  pf_fit_input in = make_input(PF_FIT_MODEL_LINEAR, n, 2, x, y, w, starts,
                               PF_FIT_WEIGHT_NONE);
  const std::vector<double> out = fit(in);
  if (out.empty()) return;
  CHECK(out[1] == PF_FIT_CONVERGED, "linear fit converged");
  CHECK(near(out[8], 1.25), "linear intercept recovered");
  CHECK(near(out[9], -0.75), "linear slope recovered");
  CHECK(out[0] < 1e-20, "linear objective is small");
  CHECK(out[5] == 0.0, "none mode does not claim uncertainty");
  for (int i = 0; i < n; ++i) CHECK(near(out[10 + i], 0.0), "linear residual");
}

static void test_gaussian_autodiff_sigma_and_covariance() {
  constexpr int n = 41;
  double x[n], y[n], w[n], starts[] = {0.0, 1.0, 0.0, 1.2};
  double lower[] = {-std::numeric_limits<double>::infinity(),
                    -std::numeric_limits<double>::infinity(),
                    -std::numeric_limits<double>::infinity(), 0.01};
  double upper[] = {std::numeric_limits<double>::infinity(),
                    std::numeric_limits<double>::infinity(),
                    std::numeric_limits<double>::infinity(), 4.0};
  for (int i = 0; i < n; ++i) {
    x[i] = -3.0 + 6.0 * static_cast<double>(i) / static_cast<double>(n - 1);
    const double z = (x[i] - 0.3) / 0.7;
    y[i] = 0.2 + 1.5 * std::exp(-0.5 * z * z);
    w[i] = 2.0;
  }
  pf_fit_input in = make_input(PF_FIT_MODEL_GAUSSIAN, n, 4, x, y, w, starts,
                               PF_FIT_WEIGHT_SIGMA);
  in.lower = lower;
  in.upper = upper;
  const std::vector<double> out = fit(in);
  if (out.empty()) return;
  CHECK(out[1] == PF_FIT_CONVERGED, "gaussian fit converged");
  CHECK(near(out[8], 0.2), "gaussian baseline recovered");
  CHECK(near(out[9], 1.5), "gaussian amplitude recovered");
  CHECK(near(out[10], 0.3), "gaussian center recovered");
  CHECK(near(out[11], 0.7), "gaussian sigma recovered");
  CHECK(out[5] == 1.0, "absolute sigma produces local covariance");
  const size_t covariance = 8u + 4u + n;
  CHECK(std::isfinite(out[covariance]), "covariance diagonal is finite");
}

static void test_exponential_recovery_and_common_scale() {
  constexpr int n = 31;
  double x[n], y[n], w[n], starts[] = {0.0, 1.0, 2.2};
  for (int i = 0; i < n; ++i) {
    x[i] = 6.0 * static_cast<double>(i) / static_cast<double>(n - 1);
    y[i] = 0.4 + 1.8 * std::exp(-x[i] / 1.4);
    w[i] = 1.0;
  }
  pf_fit_input in = make_input(PF_FIT_MODEL_EXPONENTIAL, n, 3, x, y, w,
                               starts, PF_FIT_WEIGHT_COMMON_SCALE);
  const std::vector<double> out = fit(in);
  if (out.empty()) return;
  CHECK(out[1] == PF_FIT_CONVERGED, "exponential fit converged");
  CHECK(near(out[8], 0.4), "exponential offset recovered");
  CHECK(near(out[9], 1.8), "exponential amplitude recovered");
  CHECK(near(out[10], 1.4), "exponential tau recovered");
  CHECK(out[5] == 0.0, "zero estimated residual scale is not reported as covariance");
}

static void test_fixed_parameter_and_active_bound() {
  constexpr int n = 8;
  double x[n], y[n], w[n], starts[] = {2.0, 0.0};
  uint8_t fixed[] = {1, 0};
  for (int i = 0; i < n; ++i) {
    x[i] = static_cast<double>(i);
    y[i] = 2.0 + 3.0 * x[i];
    w[i] = 1.0;
  }
  pf_fit_input in = make_input(PF_FIT_MODEL_LINEAR, n, 2, x, y, w, starts,
                               PF_FIT_WEIGHT_SIGMA);
  in.fixed = fixed;
  const std::vector<double> fixed_out = fit(in);
  if (fixed_out.empty()) return;
  CHECK(fixed_out[1] == PF_FIT_CONVERGED, "fit with fixed parameter converged");
  CHECK(near(fixed_out[8], 2.0), "fixed intercept preserved");
  CHECK(near(fixed_out[9], 3.0), "free slope recovered");
  CHECK(fixed_out[5] == 1.0, "free parameter covariance available");
  const size_t fixed_cov = 8u + 2u + n;
  CHECK(std::isnan(fixed_out[fixed_cov]), "fixed covariance cell is explicitly unavailable");
  CHECK(std::isfinite(fixed_out[fixed_cov + 3]), "free slope covariance cell is finite");

  uint8_t all_free[] = {0, 0};
  double upper[] = {std::numeric_limits<double>::infinity(), 1.0};
  in.fixed = all_free;
  in.upper = upper;
  in.starts = starts;
  const std::vector<double> bound_out = fit(in);
  if (bound_out.empty()) return;
  CHECK(near(bound_out[9], 1.0, 1e-7), "slope respects active upper bound");
  CHECK(bound_out[6] >= 1.0, "active bound is counted");
  CHECK(bound_out[5] == 0.0, "covariance omitted at active bound");
}

static void test_no_convergence_is_a_result_state() {
  constexpr int n = 41;
  double x[n], y[n], w[n], starts[] = {0.0, 1.0, 0.0, 1.2};
  for (int i = 0; i < n; ++i) {
    x[i] = -3.0 + 6.0 * static_cast<double>(i) / static_cast<double>(n - 1);
    const double z = (x[i] - 0.3) / 0.7;
    y[i] = 0.2 + 1.5 * std::exp(-0.5 * z * z);
    w[i] = 1.0;
  }
  pf_fit_input in = make_input(PF_FIT_MODEL_GAUSSIAN, n, 4, x, y, w, starts,
                               PF_FIT_WEIGHT_SIGMA);
  in.max_iterations = 1;
  const std::vector<double> out = fit(in);
  if (out.empty()) return;
  CHECK(out[1] == PF_FIT_NO_CONVERGENCE,
        "iteration limit is returned as a no-convergence fit result");
  CHECK(out[5] == 0.0, "non-converged fit has no covariance");
}

int main() {
  test_linear_recovery_and_unknown_uncertainty();
  test_gaussian_autodiff_sigma_and_covariance();
  test_exponential_recovery_and_common_scale();
  test_fixed_parameter_and_active_bound();
  test_no_convergence_is_a_result_state();
  if (failures == 0) std::puts("OK: Ceres fit solver tests passed");
  return failures == 0 ? 0 : 1;
}
