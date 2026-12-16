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

// Matches golden/fit/README.md's predeclared 1e-6 absolute parameter tolerance.
static constexpr double kGoldenParameterTolerance = 1e-6;

static void print_golden_observation(const char* id,
                                     const std::vector<double>& out,
                                     int k, int n) {
  double rss = 0.0;
  for (int i = 0; i < n; ++i) {
    const double residual = out[8 + k + i];
    rss += residual * residual;
  }
  std::printf("OBSERVED %s status=%.0f rank=%.0f cost=%.17g rss=%.17g params=",
              id, out[1], out[3], out[0], rss);
  for (int p = 0; p < k; ++p) {
    if (p != 0) std::putchar(',');
    std::printf("%.17g", out[8 + p]);
  }
  std::putchar('\n');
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

static void test_metrics_rank_and_insufficient_degrees_of_freedom() {
  constexpr int n = 5;
  double x[n] = {-2.0, -1.0, 0.0, 1.0, 2.0};
  double y[n] = {-2.9, -1.2, 1.1, 2.8, 5.05};
  double w[n] = {1.0, 1.0, 1.0, 1.0, 1.0};
  double starts[] = {0.0, 1.0};
  pf_fit_input in = make_input(PF_FIT_MODEL_LINEAR, n, 2, x, y, w, starts,
                               PF_FIT_WEIGHT_NONE);
  const std::vector<double> out = fit(in);
  if (out.empty()) return;
  double rss = 0.0;
  for (int i = 0; i < n; ++i) rss += out[10 + i] * out[10 + i];
  CHECK(near(out[0], 0.5 * rss, 1e-12),
        "none-weight cost is half the unweighted residual sum of squares");
  CHECK(out[3] == 2.0, "identified linear fit reports full free-parameter rank");

  for (int i = 0; i < n; ++i) {
    x[i] = 1.0;
    y[i] = 2.0 + static_cast<double>(i);
  }
  const std::vector<double> rank_deficient = fit(in);
  if (rank_deficient.empty()) return;
  CHECK(rank_deficient[3] == 1.0, "repeated x values report deficient rank");
  CHECK(std::isnan(rank_deficient[4]), "condition is unknown for deficient rank");
  CHECK(rank_deficient[5] == 0.0, "covariance omitted for deficient rank");
  const size_t covariance = 8u + 2u + n;
  for (size_t i = covariance; i < rank_deficient.size(); ++i) {
    CHECK(std::isnan(rank_deficient[i]), "rank-deficient covariance is unavailable");
  }

  // Exactly two observations identify the two linear parameters but leave no
  // residual degrees of freedom for a common-scale uncertainty estimate.
  double x_two[] = {0.0, 1.0};
  double y_two[] = {1.0, 3.0};
  double w_two[] = {1.0, 1.0};
  in = make_input(PF_FIT_MODEL_LINEAR, 2, 2, x_two, y_two, w_two, starts,
                  PF_FIT_WEIGHT_COMMON_SCALE);
  const std::vector<double> no_dof = fit(in);
  if (no_dof.empty()) return;
  CHECK(no_dof[3] == 2.0, "two-point linear fit remains identifiable");
  CHECK(no_dof[5] == 0.0, "covariance omitted without residual degrees of freedom");
}

static void test_predeclared_golden_parameters() {
  // These inputs and truths mirror golden/fit/*-basic.json. Parameter checks
  // are only made for the full-rank, identifiable cases.
  {
    double x[] = {-3.0, -2.0, -1.0, 0.0, 1.0, 2.0, 3.0};
    double y[] = {-5.0, -3.0, -1.0, 1.0, 3.0, 5.0, 7.0};
    double w[] = {1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0};
    double starts[] = {0.0, 0.0};
    pf_fit_input in = make_input(PF_FIT_MODEL_LINEAR, 7, 2, x, y, w, starts,
                                 PF_FIT_WEIGHT_NONE);
    const std::vector<double> out = fit(in);
    if (!out.empty()) {
      print_golden_observation("linear-basic", out, 2, 7);
      CHECK(out[1] == PF_FIT_CONVERGED, "golden linear converged");
      CHECK(out[3] == 2.0, "golden linear is identifiable");
      CHECK(near(out[8], 1.0, kGoldenParameterTolerance), "golden linear intercept");
      CHECK(near(out[9], 2.0, kGoldenParameterTolerance), "golden linear slope");
    }
  }
  {
    double x[] = {-2.0, -1.0, 0.0, 1.0, 2.0, 3.0};
    double y[] = {0.770670566473225, 1.713061319425267, 2.5,
                  1.713061319425267, 0.770670566473225, 0.522217993076484};
    double w[] = {1.0, 1.0, 1.0, 1.0, 1.0, 1.0};
    double starts[] = {0.2, 1.5, 0.2, 1.2};
    pf_fit_input in = make_input(PF_FIT_MODEL_GAUSSIAN, 6, 4, x, y, w,
                                 starts, PF_FIT_WEIGHT_NONE);
    const std::vector<double> out = fit(in);
    if (!out.empty()) {
      print_golden_observation("gaussian-basic", out, 4, 6);
      CHECK(out[1] == PF_FIT_CONVERGED, "golden gaussian converged");
      CHECK(out[3] == 4.0, "golden gaussian is identifiable");
      CHECK(near(out[8], 0.5, kGoldenParameterTolerance), "golden gaussian baseline");
      CHECK(near(out[9], 2.0, kGoldenParameterTolerance), "golden gaussian amplitude");
      CHECK(near(out[10], 0.0, kGoldenParameterTolerance), "golden gaussian center");
      CHECK(near(out[11], 1.0, kGoldenParameterTolerance), "golden gaussian sigma");
    }
  }
  {
    double x[] = {0.0, 1.0, 2.0, 3.0, 4.0, 5.0};
    double y[] = {2.5, 1.526834238065184, 1.0271942762314534,
                  0.7706705664732254, 0.6389669024456031, 0.5713479866945048};
    double w[] = {1.0, 1.0, 1.0, 1.0, 1.0, 1.0};
    double starts[] = {0.2, 1.5, 2.0};
    pf_fit_input in = make_input(PF_FIT_MODEL_EXPONENTIAL, 6, 3, x, y, w,
                                 starts, PF_FIT_WEIGHT_NONE);
    const std::vector<double> out = fit(in);
    if (!out.empty()) {
      print_golden_observation("exponential-basic", out, 3, 6);
      CHECK(out[1] == PF_FIT_CONVERGED, "golden exponential converged");
      CHECK(out[3] == 3.0, "golden exponential is identifiable");
      CHECK(near(out[8], 0.5, kGoldenParameterTolerance), "golden exponential offset");
      CHECK(near(out[9], 2.0, kGoldenParameterTolerance), "golden exponential amplitude");
      CHECK(near(out[10], 1.5, kGoldenParameterTolerance), "golden exponential tau");
    }
  }
}

int main() {
  test_linear_recovery_and_unknown_uncertainty();
  test_gaussian_autodiff_sigma_and_covariance();
  test_exponential_recovery_and_common_scale();
  test_fixed_parameter_and_active_bound();
  test_no_convergence_is_a_result_state();
  test_metrics_rank_and_insufficient_degrees_of_freedom();
  test_predeclared_golden_parameters();
  if (failures == 0) std::puts("OK: Ceres fit solver tests passed");
  return failures == 0 ? 0 : 1;
}
