/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from "react";
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  Legend
} from "recharts";
import { Sparkles, BarChart2, Eye, LineChart, Table, AlertCircle, HelpCircle } from "lucide-react";
import { DatasetSummary } from "../types";
import { parseValue } from "../utils/dataProcessor";

interface BivariateViewProps {
  summary: DatasetSummary;
  rawData: any[];
}

export const BivariateView: React.FC<BivariateViewProps> = ({ summary, rawData }) => {
  const [var1Name, setVar1Name] = useState<string>(summary.columns[0]?.name || "");
  const [var2Name, setVar2Name] = useState<string>(summary.columns[1]?.name || "");

  // AI explanation state
  const [isExplaining, setIsExplaining] = useState<boolean>(false);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // Retrieve column objects
  const col1 = useMemo(() => summary.columns.find((c) => c.name === var1Name) || null, [var1Name, summary]);
  const col2 = useMemo(() => summary.columns.find((c) => c.name === var2Name) || null, [var2Name, summary]);

  // Derive layout view type matches
  const relationType = useMemo(() => {
    if (!col1 || !col2) return "unsupported";
    if (col1.name === col2.name) return "self";

    if (col1.type === "numeric" && col2.type === "numeric") {
      return "numeric-numeric"; // Scatter Plot with Trendline
    }
    if ((col1.type === "categorical" || col1.type === "boolean") && col2.type === "numeric") {
      return "categorical-numeric"; // Bar chart comparison of means
    }
    if (col1.type === "numeric" && (col2.type === "categorical" || col2.type === "boolean")) {
      return "numeric-categorical"; // Rotate labels or box plots
    }
    if (
      (col1.type === "categorical" || col1.type === "boolean") &&
      (col2.type === "categorical" || col2.type === "boolean")
    ) {
      return "categorical-categorical"; // Contingency cross matrix
    }

    return "general";
  }, [col1, col2]);

  // Numeric vs Numeric: Prepare scatter plot coordinates
  const scatterData = useMemo(() => {
    if (relationType !== "numeric-numeric" || !col1 || !col2) return [];
    return rawData
      .map((row) => {
        const x = parseValue(row[col1.name]);
        const y = parseValue(row[col2.name]);
        if (x !== null && typeof x === "number" && y !== null && typeof y === "number") {
          return { x, y };
        }
        return null;
      })
      .filter((v) => v !== null) as { x: number; y: number }[];
  }, [relationType, col1, col2, rawData]);

  // Categorical vs Numeric: Compute group averages
  const categoricalNumericData = useMemo(() => {
    const isVar1Cat = relationType === "categorical-numeric";
    const isVar2Cat = relationType === "numeric-categorical";

    if (!isVar1Cat && !isVar2Cat) return [];

    const catCol = isVar1Cat ? col1! : col2!;
    const numCol = isVar1Cat ? col2! : col1!;

    const groups: { [key: string]: number[] } = {};
    rawData.forEach((row) => {
      const catVal = String(parseValue(row[catCol.name])).trim();
      const numVal = Number(parseValue(row[numCol.name]));

      if (catVal && catVal !== "null" && !isNaN(numVal) && numVal !== null) {
        if (!groups[catVal]) groups[catVal] = [];
        groups[catVal].push(numVal);
      }
    });

    return Object.entries(groups).map(([catKey, nums]) => {
      const avg = nums.reduce((s, v) => s + v, 0) / nums.length;
      return {
        category: catKey,
        average: parseFloat(avg.toFixed(2)),
        count: nums.length,
      };
    });
  }, [relationType, col1, col2, rawData]);

  // Categorical vs Categorical: Contingency cross-grid frequency
  const contingencyData = useMemo(() => {
    if (relationType !== "categorical-categorical" || !col1 || !col2) return { matrix: [], rowKeys: [], colKeys: [], grandTotal: 0 };

    const rowValSet = new Set<string>();
    const colValSet = new Set<string>();
    const frequency: { [key: string]: { [key: string]: number } } = {};
    let grandTotal = 0;

    rawData.forEach((row) => {
      const val1 = String(parseValue(row[col1.name])).trim();
      const val2 = String(parseValue(row[col2.name])).trim();

      if (val1 && val1 !== "null" && val2 && val2 !== "null") {
        rowValSet.add(val1);
        colValSet.add(val2);

        if (!frequency[val1]) frequency[val1] = {};
        frequency[val1][val2] = (frequency[val1][val2] || 0) + 1;
        grandTotal++;
      }
    });

    const rowKeys = Array.from(rowValSet).sort();
    const colKeys = Array.from(colValSet).sort();

    // Map to a tabular cell representation
    const matrix = rowKeys.map((r) => {
      const cells = colKeys.map((c) => {
        const count = frequency[r]?.[c] || 0;
        return {
          colKey: c,
          count,
          percentage: grandTotal > 0 ? parseFloat(((count / grandTotal) * 100).toFixed(1)) : 0,
        };
      });
      const rowSum = cells.reduce((s, c) => s + c.count, 0);
      return {
        rowKey: r,
        cells,
        rowSum,
      };
    });

    return { matrix, rowKeys, colKeys, grandTotal };
  }, [relationType, col1, col2, rawData]);

  // Compute pearson correlation for bivariate header
  const pearsonCoefficient = useMemo(() => {
    if (relationType !== "numeric-numeric" || scatterData.length < 5) return null;
    const n = scatterData.length;
    const xs = scatterData.map(d => d.x);
    const ys = scatterData.map(d => d.y);
    const sumX = xs.reduce((a, b) => a + b, 0);
    const sumY = ys.reduce((a, b) => a + b, 0);
    const sumXSq = xs.reduce((a, b) => a + b * b, 0);
    const sumYSq = ys.reduce((a, b) => a + b * b, 0);
    const sumXY = scatterData.reduce((sum, d) => sum + d.x * d.y, 0);

    const num = n * sumXY - sumX * sumY;
    const den = Math.sqrt((n * sumXSq - sumX * sumX) * (n * sumYSq - sumY * sumY));
    return den === 0 ? 0 : num / den;
  }, [relationType, scatterData]);

  // Trigger Gemini AI pattern explanation endpoint
  const handleAskAiExplanation = async () => {
    if (!col1 || !col2) return;
    setIsExplaining(true);
    setAiExplanation(null);
    setAiError(null);

    // Prepare findings context for Gemini
    let findings = "";
    let plotType = "";

    if (relationType === "numeric-numeric") {
      plotType = "Bivariate Scatter Plot";
      findings = `Analyzing two linear numerical trends. Sample size is ${scatterData.length} entries. Calculated Pearson r Correlation is ${pearsonCoefficient?.toFixed(4)}.`;
    } else if (relationType === "categorical-numeric" || relationType === "numeric-categorical") {
      plotType = "Cat-Numeric Split Bar Chart";
      findings = `Comparing averages of numerical variable across categorical classifications: ${JSON.stringify(categoricalNumericData)}`;
    } else {
      plotType = "Categorical Contingency Matrix cross-tabs";
      findings = `Exposed structural grid counts for joint distributions: ${JSON.stringify(contingencyData.matrix)}`;
    }

    try {
      const response = await fetch("/api/gemini/explain-pattern", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          datasetSummary: summary,
          patternDetails: {
            columns: [col1.name, col2.name],
            plotType,
            findings,
          },
        }),
      });

      if (!response.ok) {
        throw new Error("Proxy response failed. Validate backend service configuration.");
      }

      const data = await response.json();
      setAiExplanation(data.explanation);
    } catch (err: any) {
      console.error(err);
      setAiError(err.message || "Failed to contact Gemini expert copilot. Double check that your API Key is configured.");
    } finally {
      setIsExplaining(false);
    }
  };

  // Cell heatmap intensity colors
  const cellBgMultiplier = (pct: number) => {
    if (pct === 0) return "rgba(244, 244, 245, 0.4)";
    if (pct < 10) return "rgba(99, 102, 241, 0.1)";
    if (pct < 30) return "rgba(99, 102, 241, 0.25)";
    if (pct < 60) return "rgba(99, 102, 241, 0.5)";
    return "rgba(99, 102, 241, 0.85)";
  };

  const cellTextClass = (pct: number) => {
    return pct > 60 ? "text-white font-bold" : "text-gray-800 font-semibold";
  };

  return (
    <div className="space-y-6">
      {/* Filters/selectors header */}
      <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
              Variable 1 - Horizontal Axis (X)
            </label>
            <select
              id="bivariate-x-var-select"
              className="w-full px-3 py-2.5 bg-slate-50 border border-gray-100 rounded-xl text-xs font-semibold text-slate-850 cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500"
              value={var1Name}
              onChange={(e) => {
                setVar1Name(e.target.value);
                setAiExplanation(null);
              }}
            >
              {summary.columns.map((col) => (
                <option key={col.name} value={col.name}>
                  {col.name} ({col.type.toUpperCase()})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
              Variable 2 - Vertical Axis (Y)
            </label>
            <select
              id="bivariate-y-var-select"
              className="w-full px-3 py-2.5 bg-slate-50 border border-gray-100 rounded-xl text-xs font-semibold text-slate-850 cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500"
              value={var2Name}
              onChange={(e) => {
                setVar2Name(e.target.value);
                setAiExplanation(null);
              }}
            >
              {summary.columns.map((col) => (
                <option key={col.name} value={col.name}>
                  {col.name} ({col.type.toUpperCase()})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main visualization grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Plot area */}
        <div className="lg:col-span-8 bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
          <div className="flex justify-between items-center mb-4 pb-4 border-b border-gray-50">
            <h4 className="font-display font-semibold text-gray-800 text-sm flex items-center gap-1.5">
              {relationType === "numeric-numeric" && <LineChart className="w-4 h-4 text-indigo-500" />}
              {relationType === "categorical-numeric" && <BarChart2 className="w-4 h-4 text-indigo-500" />}
              {relationType === "categorical-categorical" && <Table className="w-4 h-4 text-indigo-500" />}
              Interactive Bivariate View
            </h4>

            {relationType === "numeric-numeric" && pearsonCoefficient !== null && (
              <span className="text-xs font-mono font-bold bg-indigo-50 text-indigo-600 px-2.5 py-1 rounded-full border border-indigo-100">
                Pearson r: {pearsonCoefficient.toFixed(3)}
              </span>
            )}
          </div>

          {/* Visual representations */}
          {relationType === "self" ? (
            <div className="py-24 text-center text-xs text-amber-600 bg-amber-50/20 border border-amber-100/50 rounded-xl p-6">
              <AlertCircle className="w-8 h-8 text-amber-500 mx-auto mb-2" />
              Choose two distinct columns to visualize their relational dependencies.
            </div>
          ) : relationType === "numeric-numeric" ? (
            <div className="h-[320px] w-full mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis type="number" dataKey="x" name={var1Name} fontSize={10} stroke="#64748b" tickLine={false} />
                  <YAxis type="number" dataKey="y" name={var2Name} fontSize={10} stroke="#64748b" tickLine={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: "8px", border: "1px solid #f1f5f9", fontSize: "11px" }}
                    cursor={{ strokeDasharray: "3 3", stroke: "#a5b4fc" }}
                  />
                  <Scatter name="Bivariate Coordinates" data={scatterData} fill="#6366f1" opacity={0.7} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          ) : relationType === "categorical-numeric" || relationType === "numeric-categorical" ? (
            <div className="h-[320px] w-full mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoricalNumericData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="category" fontSize={10} stroke="#64748b" tickLine={false} />
                  <YAxis fontSize={10} stroke="#64748b" tickLine={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: "8px", border: "1px solid #f1f5f9", fontSize: "11px" }}
                  />
                  <Bar dataKey="average" fill="#818cf8" radius={[4, 4, 0, 0]} maxBarSize={45}>
                    {categoricalNumericData.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={index % 2 === 0 ? "#4f46e5" : "#6366f1"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : relationType === "categorical-categorical" ? (
            // Contingency Matrix view
            <div className="mt-4 overflow-x-auto border border-gray-100 rounded-xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-gray-100">
                    <th className="py-3 px-4 text-xs font-mono font-semibold text-slate-500 uppercase tracking-wider bg-slate-50/50">
                      {var1Name} \ {var2Name}
                    </th>
                    {contingencyData.colKeys.map((c) => (
                      <th key={c} className="py-3 px-4 text-xs font-semibold text-slate-700 min-w-[100px]">
                        {c}
                      </th>
                    ))}
                    <th className="py-3 px-4 text-xs font-bold text-indigo-700 bg-indigo-50/20">Row Sum</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {contingencyData.matrix.map((row) => (
                    <tr key={row.rowKey} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3 px-4 text-xs font-bold text-slate-800 bg-slate-50/30 whitespace-nowrap">
                        {row.rowKey}
                      </td>
                      {row.cells.map((cell) => (
                        <td
                          key={cell.colKey}
                          className="py-3 px-4 text-center transition-all"
                          style={{ backgroundColor: cellBgMultiplier(cell.percentage) }}
                        >
                          <div className="flex flex-col items-center">
                            <span className={`text-xs ${cellTextClass(cell.percentage)}`}>{cell.count}</span>
                            <span className="text-[9px] text-gray-400 mt-0.5">{cell.percentage}%</span>
                          </div>
                        </td>
                      ))}
                      <td className="py-3 px-4 text-xs font-bold font-mono text-indigo-900 bg-indigo-50/10">
                        {row.rowSum}
                      </td>
                    </tr>
                  ))}
                  {/* Bottom totals row */}
                  <tr className="bg-indigo-50/5 font-bold">
                    <td className="py-3 px-4 text-xs text-indigo-900 font-mono">Column Total</td>
                    {contingencyData.colKeys.map((c) => {
                      const colTotalCount = contingencyData.matrix.reduce((sum, r) => {
                        const matchedCell = r.cells.find((cell) => cell.colKey === c);
                        return sum + (matchedCell ? matchedCell.count : 0);
                      }, 0);
                      return (
                        <td key={c} className="py-3 px-4 text-center text-xs font-mono text-indigo-900">
                          {colTotalCount}
                        </td>
                      );
                    })}
                    <td className="py-3 px-4 text-xs font-mono text-indigo-950 bg-indigo-50/30">
                      {contingencyData.grandTotal}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-gray-400">
              Select compatible data columns to resolve visual layout.
            </div>
          )}
        </div>

        {/* AI pattern explainer column */}
        <div className="lg:col-span-4 bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
          <h4 className="font-display font-semibold text-gray-800 text-sm flex items-center gap-1.5 pb-2 border-b border-gray-50">
            <Sparkles className="w-4 h-4 text-violet-500 animate-pulse" />
            AI Trend Analyst
          </h4>

          <p className="text-xs text-gray-650 leading-relaxed">
            Unsure of what this correlation signifies or the underlying business context? Instruct the Gemini Data Scientist to interpret the pattern.
          </p>

          <button
            id="ask-ai-explain-btn"
            onClick={handleAskAiExplanation}
            disabled={isExplaining || relationType === "self"}
            className="w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-sm"
          >
            {isExplaining ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                Drafting Data Science Insight...
              </>
            ) : (
              <>
                <Eye className="w-4 h-4" />
                Explain This Pattern
              </>
            )}
          </button>

          {aiExplanation && (
            <div className="mt-4 p-4 bg-indigo-50/40 border border-indigo-100/40 rounded-xl space-y-3 shadow-xs">
              <h5 className="text-xs font-bold text-indigo-950 uppercase tracking-wide flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                Gemini Staff Scientist Commentary:
              </h5>
              <div className="text-xs text-indigo-905 font-medium leading-relaxed prose prose-indigo max-h-[250px] overflow-y-auto pr-1">
                {aiExplanation.split("\n\n").map((para, pIdx) => (
                  <p key={pIdx} className="mb-2 last:mb-0">
                    {para}
                  </p>
                ))}
              </div>
            </div>
          )}

          {aiError && (
            <div className="p-3 bg-red-50 text-red-650 rounded-xl text-xs leading-relaxed border border-red-100">
              {aiError}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
