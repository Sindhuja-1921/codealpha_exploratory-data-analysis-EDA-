/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ColumnMetadata, DataType, DatasetSummary, ColumnValueFrequency } from "../types";

// Parse a single cell value to see if it represents numeric/boolean/null
export function parseValue(val: any): any {
  if (val === null || val === undefined) return null;
  const str = String(val).trim();
  if (str === "" || str.toLowerCase() === "null" || str.toLowerCase() === "nan" || str === "undefined") {
    return null;
  }
  
  // Try boolean
  if (str.toLowerCase() === "true") return true;
  if (str.toLowerCase() === "false") return false;

  // Try numeric
  const num = Number(str);
  if (!isNaN(num) && str !== "") {
    return num;
  }

  // Try date
  const dateNum = Date.parse(str);
  if (!isNaN(dateNum) && str.length > 6 && /^\d{4}[-/.]\d{2}[-/.]\d{2}/.test(str)) {
    return new Date(dateNum);
  }

  return str;
}

// Infer data type for an entire array of values
export function inferColumnType(values: any[]): DataType {
  const nonNulls = values.filter((v) => v !== null && v !== undefined && v !== "");
  if (nonNulls.length === 0) return "text";

  let numericCount = 0;
  let booleanCount = 0;
  let dateCount = 0;

  for (const v of nonNulls) {
    const str = String(v).trim();
    if (str.toLowerCase() === "true" || str.toLowerCase() === "false" || v === true || v === false) {
      booleanCount++;
      continue;
    }
    const num = Number(str);
    if (!isNaN(num) && str !== "") {
      numericCount++;
      continue;
    }
    const parsedDate = Date.parse(str);
    if (!isNaN(parsedDate) && str.length > 6 && /^\d{4}[-/.]\d{2}[-/.]\d{2}/.test(str)) {
      dateCount++;
    }
  }

  const total = nonNulls.length;
  if (booleanCount / total > 0.8) return "boolean";
  if (numericCount / total > 0.8) return "numeric";
  if (dateCount / total > 0.8) return "datetime";

  // Check unique ratio to see if it is text vs categorical
  const uniqueVals = new Set(nonNulls.map((v) => String(v).trim().toLowerCase()));
  if (uniqueVals.size > 20 && uniqueVals.size / total > 0.7) {
    return "text";
  }

  return "categorical";
}

// Calculate Standard Deviation
export function getStandardDeviation(array: number[], mean: number): number {
  if (array.length <= 1) return 0;
  const sumOfSquares = array.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0);
  return Math.sqrt(sumOfSquares / (array.length - 1)); // Sample std dev (n-1)
}

// Calculate Skewness (Fisher-Pearson coefficient of skewness)
export function getSkewness(array: number[], mean: number, std: number): number {
  if (array.length < 3 || std === 0) return 0;
  const n = array.length;
  const m3 = array.reduce((sum, val) => sum + Math.pow(val - mean, 3), 0) / n;
  const s3 = Math.pow(std, 3);
  return (n * m3) / ((n - 1) * (n - 2) * s3) || 0;
}

// Generate statistical metadata for each column
export function processRawData(
  fileName: string,
  fileSizeStr: string,
  rawData: any[]
): DatasetSummary {
  if (rawData.length === 0) {
    return { fileName, fileSize: fileSizeStr, rowCount: 0, colCount: 0, columns: [] };
  }

  const keys = Object.keys(rawData[0]);
  const rowCount = rawData.length;
  
  const columns: ColumnMetadata[] = keys.map((key) => {
    // Collect all raw values for this key
    const rawValues = rawData.map((row) => row[key]);
    const parsedValues = rawValues.map(parseValue);
    
    const missingCount = parsedValues.filter((v) => v === null).length;
    const missingPercent = rowCount > 0 ? (missingCount / rowCount) * 100 : 0;
    
    // Non-missing values
    const validValues = parsedValues.filter((v) => v !== null);
    const uniqueValues = Array.from(new Set(validValues.map((v) => (v instanceof Date ? v.toISOString() : v))));
    const uniqueCount = uniqueValues.length;

    // Detect column type
    const type = inferColumnType(validValues);

    const metadata: ColumnMetadata = {
      name: key,
      type,
      originalType: typeof rawValues.find((v) => v !== null && v !== undefined) || "string",
      missingCount,
      missingPercent: parseFloat(missingPercent.toFixed(2)),
      uniqueCount,
      warnings: [],
    };

    // Numerical analysis
    if (type === "numeric" && validValues.length > 0) {
      const numbers: number[] = validValues.map((v) => Number(v));
      numbers.sort((a, b) => a - b);

      const sum = numbers.reduce((s, val) => s + val, 0);
      const mean = sum / numbers.length;
      const median = numbers[Math.floor(numbers.length / 2)];
      const min = numbers[0];
      const max = numbers[numbers.length - 1];
      const std = getStandardDeviation(numbers, mean);
      const variance = Math.pow(std, 2);
      const skewness = getSkewness(numbers, mean, std);

      metadata.mean = parseFloat(mean.toFixed(2));
      metadata.median = parseFloat(median.toFixed(2));
      metadata.min = min;
      metadata.max = max;
      metadata.std = parseFloat(std.toFixed(2));
      metadata.sum = parseFloat(sum.toFixed(2));
      metadata.variance = parseFloat(variance.toFixed(2));
      metadata.skewness = parseFloat(skewness.toFixed(3));

      // Check numeric/distribution anomalies
      if (std === 0) {
        metadata.warnings.push("Zero Variance column: This numerical value is identical across all non-null entries. Provides zero predictive power.");
      }
      if (Math.abs(skewness) > 1.5) {
        metadata.warnings.push(`Highly Skewed distribution (skewness: ${skewness.toFixed(2)}). Consider applying a logarithmic or box-cox transformation.`);
      }

      // IQR outlier detection
      const q1 = numbers[Math.floor(numbers.length * 0.25)];
      const q3 = numbers[Math.floor(numbers.length * 0.75)];
      const iqr = q3 - q1;
      const lowerBound = q1 - 1.5 * iqr;
      const upperBound = q3 + 1.5 * iqr;
      const outlierCount = numbers.filter((n) => n < lowerBound || n > upperBound).length;
      if (outlierCount > 0) {
        const outlierPct = (outlierCount / numbers.length) * 100;
        metadata.warnings.push(`Detected ${outlierCount} outliers (${outlierPct.toFixed(1)}% of values are outside 1.5 × IQR). Check extreme values like Min (${min}) or Max (${max}).`);
      }
    }

    // Categorical & General Frequency Analysis
    if (validValues.length > 0) {
      const frequencyMap: { [key: string]: number } = {};
      validValues.forEach((val) => {
        const strVal = val instanceof Date ? val.toLocaleDateString() : String(val);
        frequencyMap[strVal] = (frequencyMap[strVal] || 0) + 1;
      });

      const frequencies: ColumnValueFrequency[] = Object.entries(frequencyMap)
        .map(([value, count]) => ({
          value,
          count,
          percentage: parseFloat(((count / validValues.length) * 100).toFixed(1)),
        }))
        .sort((a, b) => b.count - a.count);

      metadata.topValues = frequencies.slice(0, 10); // Hold top 10 values for visual preview

      // Check categorical warnings
      if (type === "categorical" || type === "text") {
        if (uniqueCount === 1) {
          metadata.warnings.push("Single Cardinality column: Entire column has only one unique value across all entries.");
        } else if (uniqueCount > 20 && type === "categorical") {
          metadata.warnings.push(`High Cardinality (${uniqueCount} unique categories): May result in overfitting or sparse parameters if encoded.`);
        }

        // Check if unbalanced class ratio
        if (frequencies.length > 1 && frequencies[0].percentage > 85) {
          metadata.warnings.push(`Extreme Class Imbalance: Category '${frequencies[0].value}' occupies over ${frequencies[0].percentage}% of the non-null data.`);
        }
      }
    }

    // Missing value warnings
    if (missingPercent > 20) {
      metadata.warnings.push(`Missing Values Threat: ${missingPercent.toFixed(1)}% of the records in this column are empty. Missing value imputation is heavily advised.`);
    }

    return metadata;
  });

  return {
    fileName,
    fileSize: fileSizeStr,
    rowCount,
    colCount: columns.length,
    columns,
  };
}

// Calculate pairwise correlation matrix for numerical columns
export interface CorrelationPair {
  col1: string;
  col2: string;
  coefficient: number;
}

export function calculateCorrelationMatrix(
  data: any[],
  columns: ColumnMetadata[]
): CorrelationPair[] {
  const numericCols = columns.filter((c) => c.type === "numeric").map((c) => c.name);
  if (numericCols.length < 2) return [];

  const results: CorrelationPair[] = [];

  for (let i = 0; i < numericCols.length; i++) {
    for (let j = i + 1; j < numericCols.length; j++) {
      const col1 = numericCols[i];
      const col2 = numericCols[j];

      // Match row values
      const pairs: [number, number][] = [];
      data.forEach((row) => {
        const val1 = Number(parseValue(row[col1]));
        const val2 = Number(parseValue(row[col2]));
        if (!isNaN(val1) && val1 !== null && !isNaN(val2) && val2 !== null) {
          pairs.push([val1, val2]);
        }
      });

      if (pairs.length < 5) continue;

      const n = pairs.length;
      const sumX = pairs.reduce((sum, p) => sum + p[0], 0);
      const sumY = pairs.reduce((sum, p) => sum + p[1], 0);
      const sumXSq = pairs.reduce((sum, p) => sum + Math.pow(p[0], 2), 0);
      const sumYSq = pairs.reduce((sum, p) => sum + Math.pow(p[1], 2), 0);
      const sumXY = pairs.reduce((sum, p) => sum + p[0] * p[1], 0);

      const num = n * sumXY - sumX * sumY;
      const den = Math.sqrt((n * sumXSq - Math.pow(sumX, 2)) * (n * sumYSq - Math.pow(sumY, 2)));

      const coefficient = den === 0 ? 0 : num / den;
      results.push({
        col1,
        col2,
        coefficient: parseFloat(coefficient.toFixed(4)),
      });
    }
  }

  return results;
}
