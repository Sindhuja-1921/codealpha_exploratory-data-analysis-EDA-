/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from "react";
import {
  FileCode2,
  TrendingUp,
  GitBranch,
  CircleCheck,
  CircleAlert,
  Percent,
  Play,
  RotateCcw
} from "lucide-react";
import { DatasetSummary, StatisticalTestResult } from "../types";
import { runTTest, runCorrelationTest, runChiSquareTest, runANOVATest } from "../utils/statCalculators";

interface HypothesisTestingViewProps {
  summary: DatasetSummary;
  rawData: any[];
}

export const HypothesisTestingView: React.FC<HypothesisTestingViewProps> = ({ summary, rawData }) => {
  const [testType, setTestType] = useState<"t-test" | "correlation" | "chi-square" | "anova">("t-test");
  const [var1Name, setVar1Name] = useState<string>("");
  const [var2Name, setVar2Name] = useState<string>("");
  const [testResult, setTestResult] = useState<StatisticalTestResult | null>(null);

  // Lists of appropriate categorical & numerical columns
  const numericColumns = useMemo(() => summary.columns.filter((c) => c.type === "numeric"), [summary]);
  const categoricalColumns = useMemo(() => summary.columns.filter((c) => c.type === "categorical" || c.type === "boolean"), [summary]);

  // Handle changing test type to reset and auto-select compatible default columns
  React.useEffect(() => {
    setTestResult(null);
    if (testType === "t-test" || testType === "anova") {
      setVar1Name(numericColumns[0]?.name || "");
      setVar2Name(categoricalColumns[0]?.name || "");
    } else if (testType === "correlation") {
      setVar1Name(numericColumns[0]?.name || "");
      setVar2Name(numericColumns[1]?.name || "");
    } else if (testType === "chi-square") {
      setVar1Name(categoricalColumns[0]?.name || "");
      setVar2Name(categoricalColumns[1]?.name || "");
    }
  }, [testType, numericColumns, categoricalColumns]);

  // Execute the active mathematical test
  const handleRunStatisticalTest = () => {
    if (!var1Name || !var2Name) return;

    let res: StatisticalTestResult;
    if (testType === "t-test") {
      res = runTTest(rawData, var1Name, var2Name);
    } else if (testType === "correlation") {
      res = runCorrelationTest(rawData, var1Name, var2Name);
    } else if (testType === "chi-square") {
      res = runChiSquareTest(rawData, var1Name, var2Name);
    } else {
      res = runANOVATest(rawData, var1Name, var2Name);
    }

    setTestResult(res);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* LEFT COLUMN: Test Configuration */}
      <div className="lg:col-span-4 bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-6">
        <div>
          <h3 className="font-display font-semibold text-base text-gray-800 mb-1 flex items-center gap-1.5">
            <Percent className="w-5 h-5 text-indigo-500" />
            Statistical Validation
          </h3>
          <p className="text-xs text-gray-400">Validate assumptions and check standard hypotheses on variables dynamically.</p>
        </div>

        {/* List of available statistical tests */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
            Choose Validation Model
          </label>
          {[
            { id: "t-test", label: "Two-Sample t-Test", desc: "Compare average of an outcome between 2 groups (Numeric + Cat)" },
            { id: "anova", label: "One-Way ANOVA", desc: "Compare average of an outcome between 3+ groups (Numeric + Cat)" },
            { id: "correlation", label: "Pearson Correlation", desc: "Compute linear correlation significance (Numeric + Numeric)" },
            { id: "chi-square", label: "Chi-Square Independence", desc: "Validate relationship of categorical outcomes (Cat + Cat)" },
          ].map((test) => (
            <button
              id={`test-type-${test.id}`}
              key={test.id}
              onClick={() => setTestType(test.id as any)}
              className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all flex flex-col ${
                testType === test.id
                  ? "border-indigo-500 bg-indigo-50/20 font-semibold"
                  : "border-gray-100 hover:border-gray-200"
              }`}
            >
              <span className={testType === test.id ? "text-indigo-700" : "text-gray-800"}>{test.label}</span>
              <span className="text-[10px] text-gray-400 font-normal leading-normal mt-0.5">{test.desc}</span>
            </button>
          ))}
        </div>

        {/* Feature selection parameters */}
        <div className="space-y-4 pt-4 border-t border-gray-50">
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">
              {testType === "correlation" ? "First Numeric Field" : testType === "chi-square" ? "First Categorical field" : "Numerical Variable"}
            </label>
            <select
              id="test-param-1"
              className="w-full px-3 py-2 bg-slate-50 border border-gray-100 rounded-xl text-xs font-semibold text-slate-800 cursor-pointer"
              value={var1Name}
              onChange={(e) => {
                setVar1Name(e.target.value);
                setTestResult(null);
              }}
            >
              <option value="">-- Choose Column --</option>
              {(testType === "correlation" || testType === "t-test" || testType === "anova" ? numericColumns : categoricalColumns).map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">
              {testType === "correlation" ? "Second Numeric Field" : "Categorical Factor"}
            </label>
            <select
              id="test-param-2"
              className="w-full px-3 py-2 bg-slate-50 border border-gray-100 rounded-xl text-xs font-semibold text-slate-800 cursor-pointer"
              value={var2Name}
              onChange={(e) => {
                setVar2Name(e.target.value);
                setTestResult(null);
              }}
            >
              <option value="">-- Choose Column --</option>
              {(testType === "correlation" ? numericColumns : categoricalColumns).map((c) => (
                <option key={c.name} value={c.name} disabled={c.name === var1Name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <button
            id="run-calculators-btn"
            onClick={handleRunStatisticalTest}
            disabled={!var1Name || !var2Name}
            className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-sm"
          >
            <Play className="w-3.5 h-3.5 filling-white" />
            Compute Statistical Test
          </button>
        </div>
      </div>

      {/* RIGHT COLUMN: Output Analysis */}
      <div className="lg:col-span-8">
        {!testResult ? (
          <div className="bg-white border border-gray-50 rounded-2xl p-12 text-center text-gray-450 shadow-sm flex flex-col items-center justify-center h-full min-h-[350px]">
            <FileCode2 className="w-12 h-12 text-gray-300 stroke-[1.5] mb-3" />
            <p className="text-sm font-semibold text-slate-600">No test results loaded.</p>
            <p className="text-xs text-gray-400 mt-1 max-w-sm leading-relaxed">
              Configure parameters on the left and hit "Compute" to execute exact Welch t-test, ANOVA, or Chi-Square tests instantly on valid records.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-6">
            {/* Header: Hypotheses and Significance Decision */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-5">
              <div>
                <h4 className="text-xs font-mono font-bold text-indigo-600 uppercase tracking-wider">
                  Test Results Profile
                </h4>
                <h3 className="font-display font-bold text-lg text-gray-800 capitalize mt-0.5">
                  {testResult.type === "anova" ? "One-Way ANOVA F-Test" : `${testResult.type} Assessment`}
                </h3>
              </div>

              {testResult.isSignificant ? (
                <div className="px-4 py-2 bg-emerald-50 text-emerald-800 border border-emerald-100 rounded-xl flex items-center gap-2 font-semibold">
                  <CircleCheck className="w-5 h-5 text-emerald-500" />
                  <div className="text-left leading-tight">
                    <div className="text-xs">Reject H₀</div>
                    <div className="text-[10px] text-emerald-600 font-normal">Highly Significant link</div>
                  </div>
                </div>
              ) : (
                <div className="px-4 py-2 bg-slate-50 text-slate-650 border border-slate-200 rounded-xl flex items-center gap-2 font-medium">
                  <CircleAlert className="w-5 h-5 text-slate-400" />
                  <div className="text-left leading-tight">
                    <div className="text-xs">Fail to Reject H₀</div>
                    <div className="text-[10px] text-gray-500 font-normal">Lack of significant statistical evidence</div>
                  </div>
                </div>
              )}
            </div>

            {/* Formal Hypothesis definitions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50/50 border border-slate-100 rounded-xl">
                <span className="text-[10px] font-bold font-mono text-slate-400 uppercase tracking-widest block mb-1">Null Hypothesis (H₀)</span>
                <p className="text-xs text-slate-700 leading-relaxed font-semibold">{testResult.nullHypothesis}</p>
              </div>
              <div className="p-4 bg-slate-50/50 border border-slate-100 rounded-xl">
                <span className="text-[10px] font-bold font-mono text-indigo-400 uppercase tracking-widest block mb-1">Alternative Hypothesis (H₁)</span>
                <p className="text-xs text-indigo-900 leading-relaxed font-semibold">{testResult.altHypothesis}</p>
              </div>
            </div>

            {/* Numerical Test Stats */}
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-5">
              <h5 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">Calculated Output Parameters</h5>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="text-center sm:text-left">
                  <span className="text-[10px] text-gray-400 block truncate">{testResult.statisticName}</span>
                  <span className="font-mono text-lg font-bold text-gray-800">{testResult.statisticValue}</span>
                </div>
                <div className="text-center sm:text-left border-l border-gray-150 pl-4">
                  <span className="text-[10px] text-gray-400 block">p-Value (Significance)</span>
                  <span className={`font-mono text-lg font-bold ${testResult.pValue < 0.05 ? "text-emerald-500" : "text-gray-800"}`}>
                    {testResult.pValue < 0.0001 ? "< 0.0001" : testResult.pValue.toFixed(5)}
                  </span>
                </div>
                <div className="text-center sm:text-left border-l border-gray-150 pl-4 font-mono">
                  <span className="text-[10px] text-gray-400 block">Degrees of Freedom</span>
                  <span className="text-xs font-bold text-gray-800">{testResult.degreesOfFreedom}</span>
                </div>
                <div className="text-center sm:text-left border-l border-gray-150 pl-4 font-mono">
                  <span className="text-[10px] text-gray-400 block">Critical Threshold (α)</span>
                  <span className="text-xs font-bold text-gray-850">0.05 (95% CI)</span>
                </div>
              </div>
            </div>

            {/* Group summary means for T-test and ANOVA */}
            {testResult.groupStats && testResult.groupStats.length > 0 && (
              <div className="space-y-2">
                <h5 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Calculated Cluster Group Metrics</h5>
                <div className="border border-gray-100 rounded-xl overflow-hidden divide-y divide-gray-50">
                  <div className="grid grid-cols-4 p-3 bg-slate-50/50 text-[10px] font-bold text-gray-400 uppercase">
                    <span>Group Level</span>
                    <span>Sample size N</span>
                    <span>Computed average</span>
                    <span>Std dev</span>
                  </div>
                  {testResult.groupStats.map((st) => (
                    <div key={st.group} className="grid grid-cols-4 p-3 items-center text-xs font-mono">
                      <span className="font-semibold text-gray-800 truncate">{st.group}</span>
                      <span className="text-gray-500">{st.count} entries</span>
                      <span className="font-bold text-gray-850">
                        {st.mean !== undefined ? st.mean.toLocaleString() : "-"}
                      </span>
                      <span className="text-gray-400">
                        {st.stdDev !== undefined ? st.stdDev.toLocaleString() : "-"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Plain English explanatory commentary */}
            <div className="p-4 bg-indigo-50/40 rounded-xl leading-relaxed border border-indigo-150/40">
              <h5 className="text-[10px] font-bold text-indigo-950 uppercase tracking-wider mb-1 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-indigo-505" />
                Real-World Data Inference:
              </h5>
              <p className="text-xs text-indigo-905 font-medium leading-relaxed font-sans">{testResult.explanation}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
