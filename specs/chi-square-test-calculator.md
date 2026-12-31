slug: chi-square-test-calculator
name: Chi-Square Test Calculator
category: Data Science
title: Chi-Square Test Calculator (p-value) Online
description: Free chi-square test calculator for goodness of fit and independence. Paste counts, get chi-square, df and p-value. Runs privately in your browser.
faq:
- Q: What is a chi-square test? A: It compares observed counts with expected counts to see whether differences are bigger than chance would explain.
- Q: How do I get the p-value? A: The p-value is the upper-tail probability of the chi-square distribution at your statistic with the given degrees of freedom; small values (e.g. < 0.05) suggest a real difference.
- Q: When is the test unreliable? A: When expected counts are very small (below about 5 in many cells); use Fisher's exact test or merge categories.
ui:
- select #mode: "Goodness of fit" | "Independence (contingency table)"
- textarea #observed: observed counts. Fit mode: one row of numbers separated by spaces/commas. Independence: one table row per line.
- textarea #expected (fit mode only, optional): expected counts; blank = equal proportions. Hidden in independence mode.
- input #alpha (default 0.05)
- button #calc, button #clear; result div #result showing chi-square, df, p-value, decision at alpha, expected table, and a warning if any expected < 5.
logic:
- Parse numbers; reject negatives, non-numbers, ragged rows, fewer than 2 categories (or 2x2 minimum table), zero totals with a clear message.
- Fit: expected default = total/k; if given, scale expected to match observed total; chi2 = sum((O-E)^2/E); df = k-1.
- Independence: E_ij = rowTotal*colTotal/grand; df=(r-1)(c-1); also show Cramer's V.
- p-value = regularized upper incomplete gamma Q(df/2, chi2/2), implemented in JS (series for x<a+1, continued fraction otherwise).
- Show for information only note. No fetch or external scripts.
content_outline:
- What the chi-square test does
- Goodness of fit vs independence
- How to read the p-value and degrees of freedom
- Assumptions and limitations
reference: tools/ab-test-significance-calculator.html
