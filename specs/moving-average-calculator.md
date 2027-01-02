slug: moving-average-calculator
name: Moving Average Calculator
category: Data Science
title: Moving Average Calculator (SMA, WMA, EMA) Online
description: Free online moving average calculator: compute simple, weighted and exponential moving averages of a series with a chart. Private, runs in your browser.
faq:
- Q: What is the difference between SMA, WMA and EMA? A: SMA weights all values in the window equally, WMA weights recent values more linearly, and EMA weights recent values exponentially using a smoothing factor.
- Q: How do I choose the window size? A: A larger window smooths more but lags the data; a smaller one reacts faster but stays noisy.
- Q: What is the EMA smoothing factor? A: Commonly alpha = 2/(N+1) for window N; you can also enter a custom alpha between 0 and 1.
ui:
- #ma-data textarea: numbers separated by commas, spaces or newlines
- #ma-type select: sma | wma | ema
- #ma-window number input (integer, default 3)
- #ma-alpha number input (EMA only, blank = 2/(N+1))
- #ma-calc button; #ma-result table (index, value, average); #ma-chart canvas line chart of data vs average; #ma-error message area; copy-results button
logic:
- Parse numbers, ignore empty tokens, error on non-numeric, need >= 2 values
- Window must be integer 1..data length
- SMA: mean of last N values, first N-1 outputs blank
- WMA: weights 1..N (newest weight N), divided by N(N+1)/2, first N-1 blank
- EMA: seed with SMA of first N values, then ema = alpha*x + (1-alpha)*prev; alpha must be in (0,1]
- Draw chart on canvas with no libraries; round display to 4 decimals
content_outline:
- What is a moving average?
- SMA vs WMA vs EMA
- Choosing a window size
- Limits and common uses
reference: tools/unix-timestamp-converter.html
