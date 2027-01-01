slug: anova-calculator
name: One-Way ANOVA Calculator
category: Data Science
title: One-Way ANOVA Calculator (F-test, p-value) Online
description: Free one-way ANOVA calculator. Paste group data, get F statistic, p-value, group means and the ANOVA table. Runs privately in your browser.
faq:
- Q: What does one-way ANOVA test? A: It tests whether the means of three or more independent groups differ more than random variation would explain.
- Q: How do I read the F statistic and p-value? A: F is the ratio of between-group to within-group variance; a p-value below your alpha (e.g. 0.05) suggests at least one group mean differs.
- Q: Does a significant ANOVA say which groups differ? A: No, it only says some difference exists; follow up with a post-hoc test such as Tukey HSD.
ui:
- textarea #data: one group per line, values separated by spaces/commas; optional "Name: v1 v2 ..." label prefix.
- input #alpha (default 0.05)
- button #calc, button #clear, button #sample (loads example data)
- result div #result: group table (name, n, mean, SD), ANOVA table (SS, df, MS for between/within/total), F, p-value, eta squared, decision at alpha, for-information-only note.
logic:
- Parse each non-empty line as a group; reject non-numbers, fewer than 2 groups, any group with n<2 (or total N <= k), with clear messages.
- SSB = sum n_i (mean_i - grand)^2; SSW = sum (x - mean_i)^2; dfB=k-1; dfW=N-k; F=(SSB/dfB)/(SSW/dfW); eta^2=SSB/(SSB+SSW).
- If SSW=0: F infinite if SSB>0 (p=0), otherwise message that all values are identical.
- p-value = upper tail of F distribution = regularized incomplete beta I_x(dfW/2, dfB/2) with x=dfW/(dfW+dfB*F), implemented in JS (continued fraction, lgamma).
- No fetch or external scripts.
content_outline:
- What one-way ANOVA does
- How the F statistic is calculated
- Reading the p-value and effect size
- Assumptions and post-hoc tests
reference: tools/ab-test-significance-calculator.html
