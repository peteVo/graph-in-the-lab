# Comparing experiment endpoints

Each [experiment](EXPERIMENTS.md) defines a set of cells. One repetition contributes **one endpoint**, the fraction of original nodes in the largest component after removal or the fraction ever infectious in classroom SIR. Nodes, steps and reruns with identical seeds supply no extra repetitions. Only fully completed designs can be analyzed. This avoids silently comparing different subsets after failure or cancellation.

## Estimates and uncertainty

Within a cell, show all endpoint values in repetition order and plot their distribution on a common scale from zero to one. For n repetitions report the arithmetic mean, median, sample standard deviation SD = √(Σ(xᵢ − mean)² / (n − 1)) and standard error SE = SD / √n. SD measures spread across repetitions. SE estimates the sampling uncertainty of the mean. A single repetition supports descriptive values only.

The default pointwise 95% confidence interval for the mean is mean ± t(0.975, n − 1) × SE, following the [NIST confidence limits for the mean](https://www.itl.nist.gov/div898/handbook/eda/section3/eda352.htm). Across repeated experiments under its assumptions, this procedure targets 95% coverage of the population mean. Bounds can extend beyond the possible endpoint range and are shown without clipping.

For an alternative interval choose a percentile bootstrap with 1,000 or 5,000 resamples. Use NumPy PCG64 with a stream derived from the master seed, plan digest and cell or comparison indices. Resample complete repetitions with replacement at the original sample size. Use the linearly interpolated 2.5th and 97.5th percentiles of the resampled statistic. Resample matched differences together and independent groups separately, following the [SciPy bootstrap conventions](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html). This option changes intervals only. SD, SE and tests retain their original definitions.

## Effects and tests

Compare each other cell against the selected reference cell. The effect is a difference of means (other minus reference) in units of endpoint fraction. For example, 0.05 represents five percentage points. The report retains individual conditions because several factors may change together.

- A paired design within one family matches by repetition, graph digest and process seed. Use the mean and SE of within-pair differences and the [paired t-test](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.ttest_rel.html) with n − 1 degrees of freedom.
- Different families and all independent designs use [Welch’s t-test](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.ttest_ind.html). For each group set v = SD² / n. The SE is √(v₁ + v₂) and the degrees of freedom are (v₁ + v₂)² / (v₁²/(n₁ − 1) + v₂²/(n₂ − 1)).

Use a two-sided t statistic of effect / SE against zero difference and the corresponding t critical value for the default effect interval. Use integer node counts for differences before scaling to avoid spurious variance from subtracting nearly equal floating point values. With fewer than two observations per cell or zero estimated SE, withhold intervals and tests. Constant observations cannot establish zero uncertainty.

These comparisons are exploratory. Use [Bonferroni](https://www.itl.nist.gov/div898/handbook/prc/section4/prc473.htm) adjusted p = min(1, raw p × k(k − 1)/2) across all possible pairs of k cells, including when switching the reference. Intervals remain pointwise. Adjustment does not cover other experiments, post hoc parameter changes or model selection. Tests assume independent repetitions and approximately normal means or paired differences. Small samples and discrete, skewed or bounded endpoints can make both t and bootstrap intervals unreliable. Interpret the raw distribution and effect first. The simulations represent synthetic networks under specified assumptions and support no clinical recommendations.

## Reference fixture

For two sets of five endpoint fractions A = [0.1, 0.4, 0.2, 0.6, 0.4] and B = [0.4, 0.3, 0.7, 0.9, 0.8], the mean difference B − A is 0.28. A separate environment with NumPy 2.4.3 and SciPy 1.17.1 gives the following checks, rounded to ten decimal places.

| Quantity | Expected value |
| --- | ---: |
| A sample SD | 0.1949358869 |
| A SE | 0.0871779789 |
| A mean 95% interval | [0.0979551273, 0.5820448727] |
| Paired test, two-sided p | 0.0516059578 |
| Paired effect 95% interval | [−0.0031429554, 0.5631429554] |
| Welch test, two-sided p | 0.0921955377 |
| Welch effect 95% interval | [−0.0586612383, 0.6186612383] |

To reproduce these reference calculations, use `scipy.stats.sem(A)`, `scipy.stats.t.interval(0.95, 4, loc=A.mean(), scale=sem(A))`, `scipy.stats.ttest_rel(B, A)` and `scipy.stats.ttest_ind(B, A, equal_var=False)` on NumPy arrays. Use the test results’ `confidence_interval()` methods for the effect intervals.
