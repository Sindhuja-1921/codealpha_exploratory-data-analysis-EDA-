/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from "react";
import { AlertTriangle, CheckCircle, Info, ShieldAlert, Sparkles, HelpCircle, Code } from "lucide-react";
import { DatasetSummary } from "../types";
import { calculateCorrelationMatrix } from "../utils/dataProcessor";

interface DataQualityViewProps {
  summary: DatasetSummary;
  rawData: any[];
}

export const DataQualityView: React.FC<DataQualityViewProps> = ({ summary, rawData }) => {
  // Compute correlation matrix to scan for Multicollinearity (r >= 0.8)
  const collinearPairs = useMemo(() => {
    const matrix = calculateCorrelationMatrix(rawData, summary.columns);
    return matrix.filter((pair) => Math.abs(pair.coefficient) >= 0.8);
  }, [summary, rawData]);

  // Collate all column alerts/warnings
  const healthAlerts = useMemo(() => {
    const criticals: { colName: string; warn: string }[] = [];
    const warnings: { colName: string; warn: string }[] = [];

    summary.columns.forEach((col) => {
      col.warnings.forEach((warn) => {
        if (warn.includes("Threat") || warn.includes("Zero Variance")) {
          criticals.push({ colName: col.name, warn });
        } else {
          warnings.push({ colName: col.name, warn });
        }
      });
    });

    return { criticals, warnings };
  }, [summary]);

  const numIssuesCount = healthAlerts.criticals.length + healthAlerts.warnings.length + collinearPairs.length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* LEFT: Diagnostic Results List */}
      <div className="lg:col-span-8 space-y-6">
        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-50 pb-4 mb-4">
            <div>
              <h3 className="font-display font-bold text-lg text-gray-800 flex items-center gap-1.5">
                <ShieldAlert className="w-5.5 h-5.5 text-indigo-500" />
                Data Quality & Preprocessing Diagnostics
              </h3>
              <p className="text-xs text-gray-450 mt-0.5">Scans columns and joint distributions to flag numerical and structural hazards before modelling.</p>
            </div>

            <span className={`text-[10px] font-bold font-mono px-2.5 py-1 rounded-full ${
              numIssuesCount > 0 ? "bg-amber-100 text-amber-700 border border-amber-200" : "bg-emerald-150 text-emerald-800"
            }`}>
              {numIssuesCount > 0 ? `${numIssuesCount} ISSUES FLAGGED` : "DATA HEALTH EXCELLENT"}
            </span>
          </div>

          {numIssuesCount === 0 ? (
            <div className="p-8 text-center bg-emerald-50/50 border border-emerald-100 rounded-2xl max-w-md mx-auto my-6">
              <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
              <h4 className="font-display font-semibold text-emerald-900 text-sm">Perfect Data Health Profile!</h4>
              <p className="text-xs text-emerald-705 mt-1.5 leading-relaxed">
                The scanner found zero severe missing values, zero zero-variance constants, no collinear numeric pairs, and balanced sample categories. You are ready for predictive training!
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Critical Threats */}
              {healthAlerts.criticals.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[9px] font-bold font-mono text-red-500 uppercase tracking-widest block mb-1">Critical threats</span>
                  {healthAlerts.criticals.map((issue, idx) => (
                    <div key={idx} className="p-4 bg-red-50/70 border border-red-100/60 rounded-xl flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5 animate-pulse" />
                      <div>
                        <h4 className="text-xs font-bold text-red-950 font-mono">Column '{issue.colName}'</h4>
                        <p className="text-xs text-red-800 mt-0.5 leading-relaxed">{issue.warn}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Standard Warnings */}
              {healthAlerts.warnings.length > 0 && (
                <div className="space-y-2 pt-2">
                  <span className="text-[9px] font-bold font-mono text-amber-600 uppercase tracking-widest block mb-1 font-semibold">Pre-modeling Warning alerts</span>
                  {healthAlerts.warnings.map((issue, idx) => (
                    <div key={idx} className="p-4 bg-amber-50/50 border border-amber-100/60 rounded-xl flex items-start gap-3">
                      <AlertTriangle className="w-4.5 h-4.5 text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-xs font-bold text-amber-950 font-mono">Column '{issue.colName}'</h4>
                        <p className="text-xs text-amber-700 mt-0.5 leading-relaxed">{issue.warn}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Multicollinearity (Correlated features) */}
              {collinearPairs.length > 0 && (
                <div className="space-y-2 pt-2">
                  <span className="text-[9px] font-bold font-mono text-indigo-500 uppercase tracking-widest block mb-1">High Multicollinearity detected</span>
                  {collinearPairs.map((pair, idx) => (
                    <div key={idx} className="p-4 bg-indigo-50/35 border border-indigo-100/40 rounded-xl flex items-start gap-3">
                      <Info className="w-4.5 h-4.5 text-indigo-500 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-xs font-bold text-indigo-950 font-mono">
                          Pair: '{pair.col1}' & '{pair.col2}'
                        </h4>
                        <p className="text-xs text-indigo-850 mt-0.5 leading-relaxed">
                          Severe linear redundance detected layout (R-coefficient = <strong>{pair.coefficient}</strong>). Keeping both variables can inflate regression errors. Consider dropping one or combining them via Principal Component Analysis (PCA).
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Preprocessing Code Suggestion Panel */}
      <div className="lg:col-span-4 bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
        <h4 className="font-display font-semibold text-gray-800 text-sm flex items-center gap-1.5 pb-2 border-b border-gray-50">
          <Code className="w-4.5 h-4.5 text-indigo-500" />
          Resolve with Python & Pandas
        </h4>

        <p className="text-xs text-gray-400 leading-normal">
          Incorporate these standard boilerplate scripts to clean and optimize these specific diagnostic problems inside a python script:
        </p>

        {/* Imputation Template */}
        <div className="space-y-3 pt-2">
          {healthAlerts.criticals.some((i) => i.warn.includes("Missing")) && (
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase font-bold text-slate-500 font-mono">1. Median Imputation</span>
              <pre className="bg-slate-900 border border-slate-800 text-slate-200 text-[10px] font-mono leading-relaxed p-3.5 rounded-xl overflow-x-auto">
{`# Resolve missing values
df['col'].fillna(df['col'].median(), inplace=True)`}
              </pre>
            </div>
          )}

          {healthAlerts.warnings.some((i) => i.warn.includes("Skewed")) && (
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase font-bold text-slate-500 font-mono">2. Log Transformation</span>
              <pre className="bg-slate-900 border border-slate-800 text-slate-200 text-[10px] font-mono leading-relaxed p-3.5 rounded-xl overflow-x-auto">
{`# Normalize skewed numerical value
import numpy as np
df['col_log'] = np.log1p(df['col'])`}
              </pre>
            </div>
          )}

          {collinearPairs.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase font-bold text-slate-500 font-mono">3. Drop Redundant Features</span>
              <pre className="bg-slate-900 border border-slate-800 text-slate-200 text-[10px] font-mono leading-relaxed p-3.5 rounded-xl overflow-x-auto">
{`# Drop highly collinear column
df.drop(columns=['col_correlated'], inplace=True)`}
              </pre>
            </div>
          )}

          <div className="space-y-1.5 pt-1">
            <span className="text-[10px] uppercase font-bold text-slate-400 font-mono">General Outlier Clip</span>
            <pre className="bg-slate-900 border border-slate-800 text-slate-200 text-[10px] font-mono leading-relaxed p-3.5 rounded-xl overflow-x-auto">
{`# Remove outliers using IQR clipping
Q1 = df['col'].quantile(0.25)
Q3 = df['col'].quantile(0.75)
IQR = Q3 - Q1
df = df[~((df['col'] < (Q1 - 1.5 * IQR)) |
          (df['col'] > (Q3 + 1.5 * IQR)))]`}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
