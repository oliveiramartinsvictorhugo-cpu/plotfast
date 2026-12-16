/* ABI v2 rejects invalid inputs without mutating the caller's result buffer. */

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

static pf_fit_input valid_linear_input(double* x, double* y, double* w,
                                       double* starts) {
  pf_fit_input in{};
  in.model = PF_FIT_MODEL_LINEAR;
  in.n = 4;
  in.k = 2;
  in.n_starts = 1;
  in.x = x;
  in.y = y;
  in.w = w;
  in.starts = starts;
  in.weight_mode = PF_FIT_WEIGHT_NONE;
  in.max_iterations = 500;
  in.function_tolerance = 1e-12;
  in.gradient_tolerance = 1e-10;
  in.parameter_tolerance = 1e-12;
  return in;
}

static bool unchanged(const std::vector<double>& values, double sentinel) {
  for (double value : values) {
    if (value != sentinel) return false;
  }
  return true;
}

int main() {
  CHECK(PLOTFAST_NATIVE_ABI_VERSION == 2, "ABI version is v2");
  CHECK(PF_ERR_NUMERICAL != PF_ERR_INVALID_ARG, "numeric error is distinct");
  CHECK(PF_FIT_NO_CONVERGENCE != PF_FIT_CONVERGED,
        "non-convergence is a distinct result state");

  size_t required = 0;
  CHECK(pf_fit_output_size(4, 2, &required) == PF_OK && required == 18,
        "output size is 8 + k + n + k*k");
  size_t untouched_size = 123;
  CHECK(pf_fit_output_size(0, 2, &untouched_size) == PF_ERR_INVALID_ARG &&
            untouched_size == 123,
        "invalid dimensions preserve size output");
  CHECK(pf_fit_output_size(4, 2, nullptr) == PF_ERR_INVALID_ARG,
        "null size output rejected");

  double x[] = {0.0, 1.0, 2.0, 3.0};
  double y[] = {1.0, 3.0, 5.0, 7.0};
  double w[] = {1.0, 1.0, 1.0, 1.0};
  double starts[] = {0.0, 1.0};
  double lower[] = {-std::numeric_limits<double>::infinity(),
                    -std::numeric_limits<double>::infinity()};
  double upper[] = {std::numeric_limits<double>::infinity(),
                    std::numeric_limits<double>::infinity()};
  uint8_t fixed[] = {0, 0};
  const double sentinel = 9876.5;
  std::vector<double> out(32, sentinel);
  pf_fit_input in = valid_linear_input(x, y, w, starts);
  in.lower = lower;
  in.upper = upper;
  in.fixed = fixed;

  CHECK(pf_fit(&in, out.data(), required - 1) == PF_ERR_INVALID_ARG,
        "short result buffer rejected");
  CHECK(unchanged(out, sentinel), "short buffer error leaves output untouched");

  in.model = 77;
  CHECK(pf_fit(&in, out.data(), out.size()) == PF_ERR_INVALID_ARG,
        "unknown model rejected");
  CHECK(unchanged(out, sentinel), "invalid model leaves output untouched");
  in = valid_linear_input(x, y, w, starts);

  in.k = 3;
  CHECK(pf_fit(&in, out.data(), out.size()) == PF_ERR_INVALID_ARG,
        "model parameter dimension mismatch rejected");
  CHECK(unchanged(out, sentinel), "invalid dimensions leave output untouched");
  in = valid_linear_input(x, y, w, starts);

  in.n = 1;
  CHECK(pf_fit(&in, out.data(), out.size()) == PF_ERR_INVALID_ARG,
        "fewer observations than free parameters rejected");
  CHECK(unchanged(out, sentinel), "insufficient data leaves output untouched");
  in = valid_linear_input(x, y, w, starts);

  in.n_starts = 2;
  CHECK(pf_fit(&in, out.data(), out.size()) == PF_ERR_INVALID_ARG,
        "ABI v2 rejects unsupported multistart input");
  CHECK(unchanged(out, sentinel), "invalid start count leaves output untouched");
  in.n_starts = 1;

  in.weight_mode = 3;
  CHECK(pf_fit(&in, out.data(), out.size()) == PF_ERR_INVALID_ARG,
        "unknown weight mode rejected");
  CHECK(unchanged(out, sentinel), "invalid weight mode leaves output untouched");
  in.weight_mode = PF_FIT_WEIGHT_NONE;

  w[2] = 0.0;
  CHECK(pf_fit(&in, out.data(), out.size()) == PF_ERR_INVALID_ARG,
        "non-positive residual multiplier rejected");
  CHECK(unchanged(out, sentinel), "invalid weights leave output untouched");
  w[2] = 1.0;

  x[1] = std::numeric_limits<double>::quiet_NaN();
  CHECK(pf_fit(&in, out.data(), out.size()) == PF_ERR_INVALID_ARG,
        "non-finite x rejected");
  x[1] = 1.0;

  y[1] = std::numeric_limits<double>::infinity();
  CHECK(pf_fit(&in, out.data(), out.size()) == PF_ERR_INVALID_ARG,
        "non-finite y rejected");
  y[1] = 3.0;

  starts[0] = std::numeric_limits<double>::quiet_NaN();
  CHECK(pf_fit(&in, out.data(), out.size()) == PF_ERR_INVALID_ARG,
        "non-finite initial parameter rejected");
  starts[0] = 0.0;

  uint8_t invalid_fixed[] = {0, 2};
  in.fixed = invalid_fixed;
  CHECK(pf_fit(&in, out.data(), out.size()) == PF_ERR_INVALID_ARG,
        "fixed flags must be binary");
  in.fixed = nullptr;

  double outside_starts[] = {0.0, 1.0};
  double finite_lower[] = {0.0, 2.0};
  in.lower = finite_lower;
  in.starts = outside_starts;
  CHECK(pf_fit(&in, out.data(), out.size()) == PF_ERR_INVALID_ARG,
        "initial parameters must respect bounds");
  CHECK(unchanged(out, sentinel), "invalid bounds leave output untouched");

  CHECK(pf_fit(nullptr, out.data(), out.size()) == PF_ERR_INVALID_ARG,
        "null request rejected");
  CHECK(pf_fit(&in, nullptr, out.size()) == PF_ERR_INVALID_ARG,
        "null result buffer rejected");

  if (failures == 0) std::puts("OK: ABI v2 validation tests passed");
  return failures == 0 ? 0 : 1;
}
