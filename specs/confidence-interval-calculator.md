slug: confidence-interval-calculator
name: Confidence Interval Calculator
category: Data Science
title: Confidence Interval Calculator - Mean & Proportion
description: Free confidence interval calculator for a mean (t) or proportion from summary stats or raw data. Runs privately in your browser.
faq:
- Q: How do I calculate a 95% confidence interval for a mean? A: Compute mean ± t* × s/√n, where t* is the t critical value for n−1 degrees of freedom. This tool does it for you from summary stats or pasted data.
- Q: What does a 95% confidence interval mean? A: If you repeated the study many times, about 95% of the intervals built this way would contain the true value. It is not a 95% chance for one fixed interval.
- Q: When should I use a t interval instead of z? A: Use t when the population standard deviation is unknown, which is almost always, especially for small samples.
ui:
- select #mode: "mean" | "proportion"
- select #input-type (mean only): "summary" | "raw"
- inputs #mean, #sd, #n (summary); textarea #raw (numbers separated by commas/spaces/newlines)
- inputs #successes, #trials (proportion)
- select #level: 90, 95, 99 (default 95)
- button #calc; results in #result (estimate, standard error, margin of error, lower, upper, critical value, df); #error for messages
logic:
- Mean: SE = sd/√n, df = n-1, critical = t quantile (two-sided) computed in JS via inverse of the t CDF (regularized incomplete beta + bisection/Newton). Interval = mean ± crit*SE.
- Raw: parse numbers, need n>=2, compute mean and sample sd (n-1).
- Proportion: use Wilson score interval with z from inverse normal; also show Wald for comparison. successes <= trials, trials>=1, integers.
- Validate: n>=2, sd>=0, level in list; show friendly errors, never NaN.
- Round to 4 decimals; proportion also shown as percent.
content_outline:
- What a confidence interval tells you
- How the interval for a mean is calculated
- Interval for a proportion (Wilson vs Wald)
- Common mistakes when reading intervals
reference: tools/ab-test-significance-calculator.html
