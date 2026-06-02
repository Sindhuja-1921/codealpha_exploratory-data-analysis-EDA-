/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  Line,
  ComposedChart
} from "recharts";
import { Hash, Layers, AlertTriangle, TrendingUp, Sparkles, Filter, ChevronRight } from "lucide-react";
import { DatasetSummary, ColumnMetadata } from "../types";
import { parseValue } from "../utils/dataProcessor";

interface UnivariateViewProps {
  summary: DatasetSummary;
  rawData: any[];
}

export const UnivariateView: React.FC<UnivariateViewProps> = ({ summary, rawData }) => {
  const [selectedColName, setSelectedColName] = useState<string>(summary.columns[0]?.name || "");

  // Find column metadata
  const activeCol = useMemo(() => {
    return summary.columns.find((c) => c.name === selectedColName) || null;
  }, [selectedColName, summary]);

  // Extract non-null values for the active column
  const validValues = useMemo(() => {
    if (!selectedColName) return [];
    return rawData
      .map((row) => parseValue(row[selectedColName]))
      .filter((v) => v !== null && v !== undefined);
  }, [selectedColName, rawData]);

  // Generate bins for numeric histogram
  const histogramData = useMemo(() => {
    if (!activeCol || activeCol.type !== "numeric" || validValues.length === 0) return [];

    const numbers = validValues.map(v => Number(v)).sort((a, b) => a - b);
    const min = numbers[0];
    const max = numbers[numbers.length - 1];
    
    if (min === max) {
      return [{ binLabel: `${min}`, count: numbers.length }];
    }

    // Determine 10 bins
    const numBins = 10;
    const binWidth = (max - min) / numBins;
    const bins = Array.from({ length: numBins }, (_, idx) => {
      const lower = min + idx * binWidth;
      const upper = lower + binWidth;
      return {
        lower,
        upper,
        binLabel: `[${lower.toFixed(1)}, ${upper.toFixed(1)}]`,
        count: 0,
      };
    });

    numbers.forEach((v) => {
      // Find matching bin
      let binIdx = Math.floor((v - min) / binWidth);
      if (binIdx >= numBins) binIdx = numBins - 1; // edge case for max value
      if (binIdx < 0) binIdx = 0;
      bins[binIdx].count++;
    });

    return bins;
  }, [activeCol, validValues]);

  // Prepare categorical frequencies chart data
  const freqChartData = useMemo(() => {
    if (!activeCol || activeCol.type === "numeric" || !activeCol.topValues) return [];
    return activeCol.topValues.map((item) => ({
      name: item.value,
      count: item.count,
      percent: item.percentage,
    }));
  }, [activeCol]);

  // Outlier listings (value beyond IQR limits)
  const outliersList = useMemo(() => {
    if (!activeCol || activeCol.type !== "numeric" || validValues.length === 0) return [];
    const numbers = validValues.map(v => Number(v)).sort((a, b) => a - b);
    const q1 = numbers[Math.floor(numbers.length * 0.25)];
    const q3 = numbers[Math.floor(numbers.length * 0.75)];
    const iqr = q3 - q1;
    const lowerBound = q1 - 1.5 * iqr;
    const upperBound = q3 + 1.5 * iqr;

    return rawData
      .map((row, idx) => ({
        index: idx + 1,
        value: Number(parseValue(row[selectedColName])),
      }))
      .filter((o) => !isNaN(o.value) && (o.value < lowerBound || o.value > upperBound))
      .sort((a, b) => b.value - a.value);
  }, [activeCol, validValues, selectedColName, rawData]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT COLUMN: Selector and Statistics */}
      <div className="lg:col-span-4 space-y-6">
        {/* Dropdown selector */}
        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
          <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            Select Feature to Analyze
          </label>
          <select
            id="feature-analyzer-select"
            className="w-full px-3 py-2.5 bg-slate-50 border border-gray-100 rounded-xl text-xs font-semibold text-slate-800 cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500"
            value={selectedColName}
            onChange={(e) => setSelectedColName(e.target.value)}
          >
            {summary.columns.map((col) => (
              <option key={col.name} value={col.name}>
                {col.name} ({col.type.toUpperCase()})
              </option>
            ))}
          </select>

          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs text-gray-400">Total Valid Values:</span>
            <span className="text-xs font-mono font-bold text-gray-700">
              {validValues.length.toLocaleString()} / {rawData.length.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Dynamic Statistics Panel */}
        {activeCol && (
          <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm space-y-4">
            <h4 className="font-display font-semibold text-gray-800 text-sm flex items-center gap-1.5 border-b border-gray-50 pb-3">
              <Hash className="w-4 h-4 text-indigo-500" />
              Descriptive Statistics
            </h4>

            {activeCol.type === "numeric" ? (
              <div className="space-y-2.5">
                {[
                  { label: "Mean (Average)", value: activeCol.mean },
                  { label: "Median (Middle Point)", value: activeCol.median },
                  { label: "Std Deviation (Spread)", value: activeCol.std },
                  { label: "Variance", value: activeCol.variance },
                  { label: "Fisher Skewness", value: activeCol.skewness },
                  { label: "Minimum Value", value: activeCol.min },
                  { label: "Maximum Value", value: activeCol.max },
                  { label: "Sum Total", value: activeCol.sum },
                ].map((stat) => (
                  <div key={stat.label} className="flex justify-between items-center text-xs">
                    <span className="text-gray-500">{stat.label}</span>
                    <span className="font-mono font-bold text-gray-800">
                      {stat.value !== undefined ? stat.value.toLocaleString() : "N/A"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex justify-between items-center text-xs border-b border-gray-50 pb-2">
                  <span className="text-gray-500">Unique Categories</span>
                  <span className="font-mono font-bold text-gray-800">{activeCol.uniqueCount}</span>
                </div>
                <div>
                  <p className="text-[10px] text-gray-400 uppercase font-medium tracking-wider mb-2">Category Frequency distribution</p>
                  <div className="space-y-2">
                    {activeCol.topValues?.slice(0, 5).map((ct) => (
                      <div key={ct.value} className="space-y-1">
                        <div className="flex justify-between text-xs font-medium">
                          <span className="text-gray-700 max-w-[150px] truncate">{ct.value}</span>
                          <span className="text-gray-500 font-mono font-bold">
                            {ct.count} ({ct.percentage}%)
                          </span>
                        </div>
                        {/* Inline micro-bar indicator */}
                        <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${ct.percentage}%` }}></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* RIGHT COLUMN: Interactive Charts & Outliers warnings */}
      <div className="lg:col-span-8 space-y-6">
        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
          <h4 className="font-display font-semibold text-gray-800 text-sm mb-4 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-indigo-500" />
              Univariate Pattern Visualization
            </span>
            <span className="text-[10px] bg-slate-100 rounded-md px-2 py-0.5 text-slate-500 font-mono">
              Chart type: {activeCol?.type === "numeric" ? "Distribution Histogram" : "Frequency Bar Chart"}
            </span>
          </h4>

          {/* Graphical rendering */}
          {activeCol?.type === "numeric" ? (
            <div className="h-[300px] w-full mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={histogramData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="binLabel" fontSize={10} tickLine={false} stroke="#64748b" />
                  <YAxis fontSize={10} tickLine={false} axisLine={false} stroke="#64748b" />
                  <Tooltip
                    contentStyle={{ borderRadius: "8px", border: "1px solid #f1f5f9", fontSize: "11px" }}
                    labelClassName="font-mono font-semibold"
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} fill="#8b5cf6">
                    {histogramData.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={index % 2 === 0 ? "#6366f1" : "url(#barGradient)"} />
                    ))}
                  </Bar>
                  {/* Subtle vector gradient definitions */}
                  <defs>
                    <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.8} />
                      <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.9} />
                    </linearGradient>
                  </defs>
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : freqChartData.length > 0 ? (
            <div className="h-[300px] w-full mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={freqChartData} margin={{ top: 15, right: 10, left: -20, bottom: 10 }} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                  <XAxis type="number" fontSize={10} stroke="#64748b" tickLine={false} />
                  <YAxis type="category" dataKey="name" fontSize={10} stroke="#64748b" tickLine={false} width={80} />
                  <Tooltip
                    contentStyle={{ borderRadius: "8px", border: "1px solid #f1f5f9", fontSize: "11px" }}
                  />
                  <Bar dataKey="count" fill="#4f46e5" radius={[0, 4, 4, 0]} maxBarSize={28}>
                    {freqChartData.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={index === 0 ? "#4f46e5" : "#818cf8"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-gray-400 font-mono">
              Insufficient visual parameters for formatting.
            </div>
          )}

          {/* Mathematical Distribution analysis */}
          {activeCol?.type === "numeric" && activeCol.skewness !== undefined && (
            <p className="text-xs text-gray-500 leading-relaxed mt-4 bg-slate-50 border border-slate-100 p-3 rounded-lg flex items-start gap-1.5">
              <TrendingUp className="w-4 h-4 text-indigo-500 mt-0.5 shrink-0" />
              <span>
                <strong>Skewness Insight:</strong> A Pearson's coefficient of <strong>{activeCol.skewness}</strong> indicates a{" "}
                {activeCol.skewness > 1
                  ? "strongly right-skewed (positively skewed)"
                  : activeCol.skewness < -1
                  ? "strongly left-skewed (negatively skewed)"
                  : "fairly symmetrical"}{" "}
                distribution structure. Right-skewed statistics are frequently stabilized using logarithmic models.
              </span>
            </p>
          )}
        </div>

        {/* Anomaly detector panel */}
        {activeCol?.type === "numeric" && (
          <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
            <h4 className="font-display font-semibold text-gray-800 text-sm mb-3 flex items-center gap-1.5">
              <AlertTriangle className="w-4.5 h-4.5 text-amber-500 animate-pulse" />
              Anomalies & Outliers Listing
            </h4>
            <p className="text-xs text-gray-500 leading-relaxed mb-4">
              We leverage the standard <strong>Interquartile Range (IQR)</strong> rule. Records situated outside 1.5 times the IQR are flagged as extreme anomalies needing scrutiny.
            </p>

            {outliersList.length === 0 ? (
              <div className="p-4 bg-emerald-50/50 text-emerald-800 border border-emerald-100 rounded-xl text-xs flex gap-2 items-center">
                <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full"></span>
                <span>Congratulations! No extreme outliers or mathematical standard anomalies are detected in this feature.</span>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-amber-700 bg-amber-55/20 border border-amber-100 p-3 rounded-xl flex items-center justify-between">
                  <span>Detected {outliersList.length} anomalies (out of {rawData.length} entries)</span>
                  <span className="font-mono bg-amber-50 px-2 py-0.5 rounded text-[10px] font-bold">
                    {((outliersList.length / rawData.length) * 100).toFixed(1)}% anomaly rate
                  </span>
                </div>

                <div className="max-h-[150px] overflow-y-auto border border-gray-100 rounded-xl divide-y divide-gray-50">
                  {outliersList.map((o) => (
                    <div key={o.index} className="p-2.5 px-4 text-xs font-mono flex items-center justify-between hover:bg-slate-50/50">
                      <span className="text-gray-400">Row index #{o.index}</span>
                      <span className="font-bold text-gray-850">
                        {o.value} (flagged)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
