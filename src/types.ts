/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type DataType = "numeric" | "categorical" | "boolean" | "datetime" | "text";

export interface ColumnValueFrequency {
  value: string;
  count: number;
  percentage: number;
}

export interface ColumnMetadata {
  name: string;
  type: DataType;
  originalType: string;
  missingCount: number;
  missingPercent: number;
  uniqueCount: number;
  // Stats
  mean?: number;
  median?: number;
  min?: number;
  max?: number;
  std?: number;
  sum?: number;
  variance?: number;
  skewness?: number;
  // Categorical stats
  topValues?: ColumnValueFrequency[];
  // Anomalies/health warnings
  warnings: string[];
}

export interface DatasetSummary {
  fileName: string;
  fileSize: string;
  rowCount: number;
  colCount: number;
  columns: ColumnMetadata[];
}

export interface AnalyticalQuestion {
  id: string;
  theme: string;
  question: string;
  hypothesis: string;
  variables: string[];
  suggestedPlot: string;
  status: "unresolved" | "exploring" | "validated_true" | "validated_false";
  userAdded?: boolean;
}

export interface StatisticalTestResult {
  type: "t-test" | "chi-square" | "correlation" | "anova";
  var1: string;
  var2: string;
  nullHypothesis: string;
  altHypothesis: string;
  statisticName: string;
  statisticValue: number;
  pValue: number;
  degreesOfFreedom: string | number;
  isSignificant: boolean;
  explanation: string;
  groupStats?: {
    group: string;
    count: number;
    mean?: number;
    stdDev?: number;
    percentage?: number;
  }[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface PreloadedDataset {
  id: string;
  name: string;
  description: string;
  category: string;
  rowCount: number;
  colCount: number;
  sampleData: any[]; // Array of row objects
}
