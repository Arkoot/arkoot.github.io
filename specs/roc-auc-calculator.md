slug: roc-auc-calculator / name: ROC Curve & AUC Calculator / category: Data Science
title: ROC Curve & AUC Calculator Online (Free)
description: Free online ROC curve and AUC calculator. Paste labels and scores to get the ROC curve, AUC and best threshold. Runs in your browser, private.
faq:
- Q: What is AUC? A: AUC is the area under the ROC curve. 0.5 is random ranking and 1.0 is perfect separation of the classes.
- Q: How is the best threshold chosen? A: It is the threshold that maximises Youden's J (TPR minus FPR).
- Q: Does this upload my data? A: No. All calculation happens in your browser.
ui:
- textarea #input: one "label,score" pair per line (label 0/1, or true/false); header line skipped
- button #calc: compute; button #sample: load sample data; button #clear
- canvas #roc: ROC curve with diagonal reference line, best point marked
- output #results: AUC, positives, negatives, best threshold, TPR, FPR, precision, accuracy there
- table #points: threshold, TPR, FPR rows
logic:
- parse lines split on comma/tab/space; label in {1,true,yes,positive}=1, {0,false,no,negative}=0; skip invalid lines and report count
- need at least one positive and one negative else show error
- sort by score desc, sweep unique thresholds (score >= t is predicted positive), start at (0,0) end (1,1)
- AUC by trapezoid rule over the points; ties handled by grouping equal scores
- best threshold = max Youden J; compute precision/accuracy there
content_outline: What is a ROC curve; How AUC is calculated; Choosing a threshold; Input format and limits
reference: tools/unix-timestamp-converter.html
