slug: outlier-detector
name: Outlier Detector (IQR & Z-Score)
category: Data Science
title: Outlier Detector Online - IQR & Z-Score Calculator
description: Free outlier detection calculator. Paste numbers, flag outliers by IQR fences or z-score, in your browser. Private, nothing is uploaded.
faq:
- Q: How do I detect outliers with the IQR method? A: Compute Q1 and Q3, then IQR = Q3 - Q1. Values below Q1 - 1.5*IQR or above Q3 + 1.5*IQR are outliers.
- Q: What z-score counts as an outlier? A: A common cutoff is an absolute z-score above 3, though 2.5 or 2 is used for small samples.
- Q: Should I always remove outliers? A: No. Investigate first; an outlier may be a data error or a real, important observation.
ui:
- #data textarea: numbers separated by commas, spaces or newlines
- #method select: iqr | zscore | both
- #k number (default 1.5): IQR multiplier
- #z number (default 3): z-score threshold
- #run button, plus live update on input
- #result area: stats table (count, mean, sd, Q1, median, Q3, IQR, lower/upper fence), list of outliers with index, value, z-score, and which method flagged them; cleaned data with a copy button (#copy)
logic:
- Parse numbers with regex split on [\s,;]+, ignore non-numeric tokens and report how many were ignored; need >= 4 values.
- Quartiles by linear interpolation (percentile method, like numpy default).
- Sample standard deviation (n-1); if sd is 0, z-scores are 0 and no z outliers.
- Fences: Q1 - k*IQR, Q3 + k*IQR. Outlier if value < lower or > upper.
- Z outlier if |z| > threshold.
- "both" flags values caught by either method and labels which.
- Validate k >= 0 and z > 0; show friendly errors. Escape output text.
content_outline:
- What is an outlier?
- The IQR (Tukey fence) method
- The z-score method
- Choosing a method and handling outliers
reference: tools/unix-timestamp-converter.html
