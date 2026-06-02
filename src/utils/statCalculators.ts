/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { StatisticalTestResult } from "../types";
import { parseValue } from "./dataProcessor";

// Helper: Standard error of mean and standard deviation
function getMeanAndStdev(values: number[]): { mean: number; std: number; variance: number } {
  const n = values.length;
  if (n === 0) return { mean: 0, std: 0, variance: 0 };
  const sum = values.reduce((s, v) => s + v, 0);
  const mean = sum / n;
  if (n <= 1) return { mean, std: 0, variance: 0 };
  const sumSq = values.reduce((s, v) => s + Math.pow(v - mean, 2), 0);
  const variance = sumSq / (n - 1);
  return { mean, std: Math.sqrt(variance), variance };
}

// Numerical approximation for One-Tailed standard normal distribution CDF
// We can use it to derive p-value for large sample tests or standard normal.
export function normalCDF(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp(-x * x / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
}

// Approximation for Student's T distribution cumulative probability (p-value)
// Using standard Hill-Davis or simple continuous approximations based on standard error
export function tDistributionPValue(t: number, df: number): number {
  t = Math.abs(t);
  if (df <= 0) return 1.0;
  
  // Large df acts like normal
  if (df > 120) {
    return 2 * (1 - normalCDF(t));
  }

  // Refined polynomial approximation for T-distribution significance (two-tailed)
  // For small degrees of freedom
  const x = df / (df + t * t);
  let p = 0;
  if (df % 2 === 0) {
    let sum = 1;
    let term = 1;
    for (let i = 2; i <= df - 2; i += 2) {
      term = term * ((i - 1) / i) * (1 - x);
      sum += term;
    }
    p = 1 - Math.sqrt(1 - x) * sum;
  } else {
    let sum = 1;
    let term = 1;
    for (let i = 3; i <= df - 2; i += 2) {
      term = term * ((i - 1) / i) * (1 - x);
      sum += term;
    }
    p = 1 - (2 / Math.PI) * (Math.atan(t / Math.sqrt(df)) + (t * Math.sqrt(df) / (df + t * t)) * sum);
  }
  return Math.max(0, Math.min(1, p));
}

// Approximation for Chi-Square distribution cumulative probability (p-value)
// Wilson-Hilferty transformation method (highly accurate when degrees of freedom >= 1)
export function chiSquarePValue(chiSq: number, df: number): number {
  if (chiSq < 0 || df <= 0) return 1.0;
  if (df === 1) {
    // 1 df is equivalent to normal distribution squared
    const z = Math.sqrt(chiSq);
    return 2 * (1 - normalCDF(z));
  }
  
  // Wilson-Hilferty transformation (chi-square to normal approximation)
  const a = 1 - 2 / (9 * df);
  const b = Math.pow(chiSq / df, 1 / 3);
  const c = Math.sqrt(2 / (9 * df));
  if (c === 0) return 1.0;
  const z = (b - a) / c;
  
  // Return two-tailed area
  return Math.max(0, Math.min(1, 1 - normalCDF(z)));
}

// Approximation for F-distribution cumulative probability (One-way ANOVA p-value)
// Derived from the incomplete beta function approximation
export function fDistributionPValue(f: number, df1: number, df2: number): number {
  if (f <= 0 || df1 <= 0 || df2 <= 0) return 1.0;
  
  // Transform to beta or normal approximation
  const w = (Math.pow(2 / (9 * df1), 1/3) * (1 - 2 / (9 * df2)) - Math.pow(2 / (9 * df2), 1/3) * (1 - 2 / (9 * df1)) * Math.pow(f, 1/3)) / 
            Math.sqrt(Math.pow(2 / (9 * df1), 2/3) + Math.pow(2 / (9 * df2), 2/3) * Math.pow(f, 2/3));
  
  return Math.max(0, Math.min(1, 1 - normalCDF(w)));
}

// 1. Two-Sample Independent T-Test
// Compares numeric variable across two categorical labels (e.g., Ticket Fare of survived=Yes vs survived=No)
export function runTTest(
  data: any[],
  numCol: string,
  catCol: string
): StatisticalTestResult {
  const resultBase: StatisticalTestResult = {
    type: "t-test",
    var1: numCol,
    var2: catCol,
    nullHypothesis: `The population mean of ${numCol} is identical between the groups defined by ${catCol}.`,
    altHypothesis: `The population mean of ${numCol} differs significantly between the groups defined by ${catCol}.`,
    statisticName: "T-Statistic",
    statisticValue: 0,
    pValue: 1.0,
    degreesOfFreedom: 0,
    isSignificant: false,
    explanation: "Insufficient data to perform test.",
  };

  // Extract distinct categorical groups
  const groups: { [key: string]: number[] } = {};
  data.forEach((row) => {
    const rawCatVal = row[catCol];
    const rawNumVal = row[numCol];

    if (rawCatVal !== null && rawCatVal !== undefined && rawNumVal !== null && rawNumVal !== undefined) {
      const catValStr = String(rawCatVal).trim();
      const numVal = Number(rawNumVal);

      if (catValStr && !isNaN(numVal)) {
        if (!groups[catValStr]) groups[catValStr] = [];
        groups[catValStr].push(numVal);
      }
    }
  });

  const groupKeys = Object.keys(groups);
  if (groupKeys.length < 2) {
    resultBase.explanation = `The categorical variable '${catCol}' has less than 2 valid categories in the data. t-test requires exactly 2 groups.`;
    return resultBase;
  }

  // We take the top 2 categorical groups by size if there are more than 2, to maintain independent 2-sample test structure
  const sortedKeysByCount = groupKeys.sort((a, b) => groups[b].length - groups[a].length);
  const groupAKey = sortedKeysByCount[0];
  const groupBKey = sortedKeysByCount[1];

  const groupA = groups[groupAKey];
  const groupB = groups[groupBKey];

  if (groupA.length < 2 || groupB.length < 2) {
    resultBase.explanation = `One or both of the top statistical groups ('${groupAKey}' with n=${groupA.length}, '${groupBKey}' with n=${groupB.length}) have less than 2 numeric values. Cannot compute variances.`;
    return resultBase;
  }

  const sA = getMeanAndStdev(groupA);
  const sB = getMeanAndStdev(groupB);

  // Welch's t-test (assumes unequal variances - much safer & more standard)
  const nA = groupA.length;
  const nB = groupB.length;

  const standardError = Math.sqrt((sA.variance / nA) + (sB.variance / nB));
  if (standardError === 0) {
    resultBase.explanation = `Zero variance detected across both comparison groups. Real T-test cannot resolve.`;
    return resultBase;
  }

  const tStat = (sA.mean - sB.mean) / standardError;

  // Satterthwaite equation for degrees of freedom (Welch-Satterthwaite)
  const numDf = Math.pow((sA.variance / nA) + (sB.variance / nB), 2);
  const denDf = (Math.pow(sA.variance / nA, 2) / (nA - 1)) + (Math.pow(sB.variance / nB, 2) / (nB - 1));
  const df = denDf === 0 ? (nA + nB - 2) : Math.floor(numDf / denDf);

  const pVal = tDistributionPValue(tStat, df);
  const isSignificant = pVal < 0.05;

  let explanation = `We evaluated Welch's Independent t-test to compare the average of ${numCol} across the two largest categories in '${catCol}': '${groupAKey}' (n=${nA}, mean=${sA.mean.toFixed(2)}) versus '${groupBKey}' (n=${nB}, mean=${sB.mean.toFixed(2)}). `;
  
  if (isSignificant) {
    explanation += `With a p-value of ${pVal < 0.0001 ? "< 0.0001" : pVal.toFixed(4)}, we reject the Null Hypothesis. There is a statistically significant difference in ${numCol} between '${groupAKey}' and '${groupBKey}'.`;
  } else {
    explanation += `With a p-value of ${pVal.toFixed(4)}, we fail to reject the Null Hypothesis. There is no statistically significant evidence at 95% confidence that the average of ${numCol} differs between '${groupAKey}' and '${groupBKey}'.`;
  }

  return {
    type: "t-test",
    var1: numCol,
    var2: catCol,
    nullHypothesis: `The population average of ${numCol} is equal between '${groupAKey}' and '${groupBKey}'.`,
    altHypothesis: `The population average of ${numCol} is different between '${groupAKey}' and '${groupBKey}'.`,
    statisticName: "Welch's T-Statistic",
    statisticValue: parseFloat(tStat.toFixed(4)),
    pValue: pVal,
    degreesOfFreedom: df,
    isSignificant,
    explanation,
    groupStats: [
      { group: groupAKey, count: nA, mean: parseFloat(sA.mean.toFixed(2)), stdDev: parseFloat(sA.std.toFixed(2)) },
      { group: groupBKey, count: nB, mean: parseFloat(sB.mean.toFixed(2)), stdDev: parseFloat(sB.std.toFixed(2)) }
    ]
  };
}

// 2. Pearson Correlation Significance Test
// Validates whether numeric association is linear and significantly non-zero
export function runCorrelationTest(
  data: any[],
  col1: string,
  col2: string
): StatisticalTestResult {
  const resultBase: StatisticalTestResult = {
    type: "correlation",
    var1: col1,
    var2: col2,
    nullHypothesis: `There is no linear correlation (R = 0) between ${col1} and ${col2} in the population.`,
    altHypothesis: `There is a significant linear correlation (R ≠ 0) between ${col1} and ${col2}.`,
    statisticName: "Pearson r",
    statisticValue: 0,
    pValue: 1.0,
    degreesOfFreedom: 0,
    isSignificant: false,
    explanation: "Insufficient data.",
  };

  const pairs: [number, number][] = [];
  data.forEach((row) => {
    const val1 = Number(parseValue(row[col1]));
    const val2 = Number(parseValue(row[col2]));
    if (!isNaN(val1) && val1 !== null && !isNaN(val2) && val2 !== null) {
      pairs.push([val1, val2]);
    }
  });

  const n = pairs.length;
  if (n < 4) {
    resultBase.explanation = `Correlation significance test requires more than 3 paired data rows. Currently found only ${n} rows.`;
    return resultBase;
  }

  const sumX = pairs.reduce((sum, p) => sum + p[0], 0);
  const sumY = pairs.reduce((sum, p) => sum + p[1], 0);
  const sumXSq = pairs.reduce((sum, p) => sum + Math.pow(p[0], 2), 0);
  const sumYSq = pairs.reduce((sum, p) => sum + Math.pow(p[1], 2), 0);
  const sumXY = pairs.reduce((sum, p) => sum + p[0] * p[1], 0);

  const numerator = n * sumXY - sumX * sumY;
  const denominator = Math.sqrt((n * sumXSq - Math.pow(sumX, 2)) * (n * sumYSq - Math.pow(sumY, 2)));

  const r = denominator === 0 ? 0 : numerator / denominator;
  const df = n - 2;

  // Compute standard error / t statistic for r
  // t = r * sqrt(df / (1 - r^2))
  const dev = 1 - r * r;
  const tStat = dev <= 0 ? 0 : r * Math.sqrt(df / dev);

  const pVal = tDistributionPValue(tStat, df);
  const isSignificant = pVal < 0.05;

  let explanation = `The Pearson Linear Correlation Coefficient (R) between ${col1} and ${col2} is ${r.toFixed(3)} based on a sample of ${n} pairs. `;
  
  if (isSignificant) {
    const powerStr = r > 0 ? "positive" : "negative";
    const strength = Math.abs(r) > 0.7 ? "strong" : Math.abs(r) > 0.4 ? "moderate" : "weak";
    explanation += `With a p-value of ${pVal < 0.0001 ? "< 0.0001" : pVal.toFixed(4)}, we reject the Null Hypothesis. There is a statistically significant, ${strength} ${powerStr} association.`;
  } else {
    explanation += `With a p-value of ${pVal.toFixed(4)}, we fail to reject the Null Hypothesis. The correlation score is not statistically significant at 95% confidence, indicating the observed relation may arise from random sampling.`;
  }

  return {
    type: "correlation",
    var1: col1,
    var2: col2,
    nullHypothesis: `Linear correlation (R) between '${col1}' and '${col2}' equals exactly 0.0.`,
    altHypothesis: `Linear correlation differs significantly from 0.0 (indicates direct relational trend).`,
    statisticName: "Pearson's Correlation Coefficient (R)",
    statisticValue: parseFloat(r.toFixed(4)),
    pValue: pVal,
    degreesOfFreedom: df,
    isSignificant,
    explanation,
  };
}

// 3. Chi-Square Test of Independence
// Evaluates independence between two categorical dimensions
export function runChiSquareTest(
  data: any[],
  catCol1: string,
  catCol2: string
): StatisticalTestResult {
  const resultBase: StatisticalTestResult = {
    type: "chi-square",
    var1: catCol1,
    var2: catCol2,
    nullHypothesis: `The variables ${catCol1} and ${catCol2} are independent (no association).`,
    altHypothesis: `The variables ${catCol1} and ${catCol2} are dependent (significant association).`,
    statisticName: "Chi-Square",
    statisticValue: 0,
    pValue: 1.0,
    degreesOfFreedom: 0,
    isSignificant: false,
    explanation: "Insufficient data.",
  };

  // Find all observed counts for catCol1, catCol2 combinations
  const rows: string[] = []; // distinct values for catCol1
  const cols: string[] = []; // distinct values for catCol2

  // Value mapping: rowIdx -> colIdx -> count
  const countsMap: { [key: string]: { [key: string]: number } } = {};

  data.forEach((row) => {
    const val1Raw = row[catCol1];
    const val2Raw = row[catCol2];

    if (val1Raw !== null && val1Raw !== undefined && val2Raw !== null && val2Raw !== undefined) {
      const val1 = String(val1Raw).trim();
      const val2 = String(val2Raw).trim();

      if (val1 && val2) {
        if (!rows.includes(val1)) rows.push(val1);
        if (!cols.includes(val2)) cols.push(val2);

        if (!countsMap[val1]) countsMap[val1] = {};
        countsMap[val1][val2] = (countsMap[val1][val2] || 0) + 1;
      }
    }
  });

  const rLength = rows.length;
  const cLength = cols.length;

  if (rLength < 2 || cLength < 2) {
    resultBase.explanation = `Chi-Square test of independence requires both variables to have at least two distinct categories in the data. '${catCol1}' has ${rLength} groups, and '${catCol2}' has ${cLength} groups.`;
    return resultBase;
  }

  // Row and Column margin sums
  const rowSums: { [key: string]: number } = {};
  const colSums: { [key: string]: number } = {};
  let grandTotal = 0;

  rows.forEach((r) => {
    rowSums[r] = 0;
    cols.forEach((c) => {
      const cellVal = countsMap[r]?.[c] || 0;
      rowSums[r] += cellVal;
    });
    grandTotal += rowSums[r];
  });

  cols.forEach((c) => {
    colSums[c] = 0;
    rows.forEach((r) => {
      const cellVal = countsMap[r]?.[c] || 0;
      colSums[c] += cellVal;
    });
  });

  if (grandTotal === 0) {
    resultBase.explanation = "Data cells resolved to zero joint sum. Chi-Square cannot be solved.";
    return resultBase;
  }

  // Calculate Chi^2 statistic and expected values
  let chiSquareStat = 0;
  let hasLowExpectedCells = false;

  const groupStats: { group: string; count: number; percentage: number }[] = [];

  rows.forEach((r) => {
    cols.forEach((c) => {
      const observed = countsMap[r]?.[c] || 0;
      const expected = (rowSums[r] * colSums[c]) / grandTotal;

      if (expected < 5) hasLowExpectedCells = true;

      if (expected > 0) {
        chiSquareStat += Math.pow(observed - expected, 2) / expected;
      }
    });

    // Feed groupStats with row margins
    groupStats.push({
      group: r,
      count: rowSums[r],
      percentage: parseFloat(((rowSums[r] / grandTotal) * 100).toFixed(1)),
    });
  });

  const df = (rLength - 1) * (cLength - 1);
  const pVal = chiSquarePValue(chiSquareStat, df);
  const isSignificant = pVal < 0.05;

  let explanation = `We evaluated a Pearson Chi-Square Test of Independence with a ${rLength}×${cLength} contingency grid between categorical dimensions '${catCol1}' and '${catCol2}' (total pairs sample size N=${grandTotal}). `;
  explanation += `We calculated a Chi-Square statistic of ${chiSquareStat.toFixed(4)} with ${df} d.f. `;

  if (isSignificant) {
    explanation += `With a p-value of ${pVal < 0.0001 ? "< 0.0001" : pVal.toFixed(4)}, we reject the Null Hypothesis of independence. There is a statistically significant link between '${catCol1}' and '${catCol2}'.`;
  } else {
    explanation += `With a p-value of ${pVal.toFixed(4)}, we fail to reject the Null Hypothesis. We find no statistical evidence that distribution of '${catCol1}' shifts conditionally based on '${catCol2}' at 95% confidence.`;
  }

  if (hasLowExpectedCells) {
    explanation += ` WARNING: Some contingency cells had expected utility counts < 5. The Pearson approximation may be slightly inaccurate (consider combining rare categories).`;
  }

  return {
    type: "chi-square",
    var1: catCol1,
    var2: catCol2,
    nullHypothesis: `Variability shifts in '${catCol1}' are entirely independent from distributions of '${catCol2}'.`,
    altHypothesis: `A conditional association exists; category distributions are dependent on each other.`,
    statisticName: "Pearson Chi-Square (χ²)",
    statisticValue: parseFloat(chiSquareStat.toFixed(4)),
    pValue: pVal,
    degreesOfFreedom: df,
    isSignificant,
    explanation,
    groupStats,
  };
}

// 4. One-Way Analysis of Variance (ANOVA)
// Compares numerical variable means across three or more categories (e.g., petalLength of setosa vs versicolor vs virginica)
export function runANOVATest(
  data: any[],
  numCol: string,
  catCol: string
): StatisticalTestResult {
  const resultBase: StatisticalTestResult = {
    type: "anova",
    var1: numCol,
    var2: catCol,
    nullHypothesis: `The population means of ${numCol} are exactly equal across all groups of ${catCol}.`,
    altHypothesis: `At least one categorical group has a population mean of ${numCol} that differs significantly.`,
    statisticName: "F-Statistic",
    statisticValue: 0,
    pValue: 1.0,
    degreesOfFreedom: "0, 0",
    isSignificant: false,
    explanation: "Insufficient data.",
  };

  // Group number arrays
  const groups: { [key: string]: number[] } = {};
  data.forEach((row) => {
    const rawCat = row[catCol];
    const rawNum = row[numCol];

    if (rawCat !== null && rawCat !== undefined && rawNum !== null && rawNum !== undefined) {
      const catStr = String(rawCat).trim();
      const numVal = Number(rawNum);

      if (catStr && !isNaN(numVal)) {
        if (!groups[catStr]) groups[catStr] = [];
        groups[catStr].push(numVal);
      }
    }
  });

  const groupKeys = Object.keys(groups);
  if (groupKeys.length < 2) {
    resultBase.explanation = `ANOVA requires at least 2 categories. Only found ${groupKeys.length} categories on '${catCol}'.`;
    return resultBase;
  }

  // We filter out groups with size < 2
  const activeKeys = groupKeys.filter((k) => groups[k].length >= 2);
  if (activeKeys.length < 2) {
    resultBase.explanation = `ANOVA demands at least multiple groups to contain 2 or more values. There are fewer than 2 active groups with n>=2 of column '${numCol}'.`;
    return resultBase;
  }

  // Counts, sums, means
  const groupStats: { group: string; count: number; mean: number; stdDev: number }[] = [];
  let grandCount = 0;
  let grandSum = 0;

  activeKeys.forEach((key) => {
    const grVals = groups[key];
    const stats = getMeanAndStdev(grVals);
    groupStats.push({
      group: key,
      count: grVals.length,
      mean: stats.mean,
      stdDev: stats.std,
    });
    grandCount += grVals.length;
    grandSum += grVals.reduce((a, b) => a + b, 0);
  });

  const grandMean = grandSum / grandCount;

  // Between-group sum of squares (SSB / SS_between)
  let ssBetween = 0;
  activeKeys.forEach((key) => {
    const arr = groups[key];
    const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
    ssBetween += arr.length * Math.pow(mean - grandMean, 2);
  });

  // Within-group sum of squares (SSW / SS_within)
  let ssWithin = 0;
  activeKeys.forEach((key) => {
    const arr = groups[key];
    const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
    arr.forEach((v) => {
      ssWithin += Math.pow(v - mean, 2);
    });
  });

  const dfBetween = activeKeys.length - 1;
  const dfWithin = grandCount - activeKeys.length;

  if (dfWithin <= 0 || ssWithin === 0) {
    resultBase.explanation = "Within-group variance is zero; F-test undefined.";
    return resultBase;
  }

  const msBetween = ssBetween / dfBetween;
  const msWithin = ssWithin / dfWithin;

  const fStat = msBetween / msWithin;
  const pVal = fDistributionPValue(fStat, dfBetween, dfWithin);
  const isSignificant = pVal < 0.05;

  let explanation = `One-Way Analysis of Variance (ANOVA) was calculated to check variance in '${numCol}' across ${activeKeys.length} categories of '${catCol}' (Total observations N=${grandCount}). `;
  explanation += `Degrees of Freedom are df1=${dfBetween} (between-groups) and df2=${dfWithin} (within-groups), calculating F-Ratio = ${fStat.toFixed(4)}. `;

  if (isSignificant) {
    explanation += `With a p-value of ${pVal < 0.0001 ? "< 0.0001" : pVal.toFixed(4)}, we reject the equality of means Null Hypothesis. At least one group mean of ${numCol} diverges significantly from the general average.`;
  } else {
    explanation += `With a p-value of ${pVal.toFixed(4)}, we fail to reject the Null Hypothesis. Group mean distributions are statistically comparable; there are no meaningful discrepancies at 95% confidence.`;
  }

  return {
    type: "anova",
    var1: numCol,
    var2: catCol,
    nullHypothesis: `The averages of ${numCol} are mathematically standard across all categories inside '${catCol}'.`,
    altHypothesis: `At least one distinct category exhibits a significantly divergent average of ${numCol}.`,
    statisticName: "F-Ratio (ANOVA)",
    statisticValue: parseFloat(fStat.toFixed(4)),
    pValue: pVal,
    degreesOfFreedom: `${dfBetween}, ${dfWithin}`,
    isSignificant,
    explanation,
    groupStats: groupStats.map((st) => ({
      group: st.group,
      count: st.count,
      mean: parseFloat(st.mean.toFixed(2)),
      stdDev: parseFloat(st.stdDev.toFixed(2)),
    })),
  };
}
