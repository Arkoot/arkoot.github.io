slug: compound-interest-calculator
name: Compound Interest Calculator
category: Calculators
title: Compound Interest Calculator - Free Online Growth Tool
description: Free compound interest calculator: enter principal, rate, years and monthly contributions to see growth and a yearly table. Runs privately in your browser.
faq:
- Q: What is the compound interest formula? A: A = P(1 + r/n)^(nt), where P is principal, r the annual rate, n compounds per year and t years. Regular contributions are added each period on top.
- Q: How often should interest compound? A: More frequent compounding gives slightly more growth; monthly and daily differ only by a small amount at typical rates.
- Q: Is this financial advice? A: No. Results are estimates for information only and ignore taxes, fees and inflation.
ui:
- #principal (number, initial amount, default 10000)
- #rate (number, annual rate %, default 7)
- #years (number, 1-100, default 10)
- #contrib (number, contribution added at end of each month, default 200)
- #freq (select: 1 annual, 4 quarterly, 12 monthly, 365 daily; default 12)
- #result (summary: final balance, total contributed, total interest)
- #table (table of year, contributions to date, interest to date, balance)
- Calculate on input change; no submit needed. One-line "for information only" disclaimer.
logic:
- Simulate month by month (12 steps per year). Each month add contrib at the end; interest accrues with effective monthly rate = (1 + r/100/n)^(n/12) - 1 for the chosen n.
- Order per month: apply interest to balance, then add contribution.
- Record a row at the end of every year. Interest = balance - principal - contributions.
- Validate: empty/negative/NaN inputs show a message and clear results; years clamped to 1-100; rate 0 works.
- Format currency with toLocaleString, 2 decimals.
content_outline:
- What compound interest is
- The compound interest formula
- How contributions and compounding frequency change growth
- Limits of the estimate (taxes, fees, inflation)
reference: tools/unix-timestamp-converter.html
