/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import {
  FileText,
  BarChart3,
  GitMerge,
  BadgePercent,
  Activity,
  HeartPulse,
  Brain,
  Layers,
  Sparkles,
  RefreshCw,
  FolderOpen
} from "lucide-react";
import { DatasetSummary, AnalyticalQuestion } from "./types";
import { DatasetSelector } from "./components/DatasetSelector";
import { DataStructureView } from "./components/DataStructureView";
import { UnivariateView } from "./components/UnivariateView";
import { BivariateView } from "./components/BivariateView";
import { HypothesisTestingView } from "./components/HypothesisTestingView";
import { DataQualityView } from "./components/DataQualityView";
import { AiCopilotPanel } from "./components/AiCopilotPanel";

type TabID = "load" | "schema" | "univariate" | "bivariate" | "testing" | "diagnostics";

export default function App() {
  const [activeTab, setActiveTab] = useState<TabID>("load");
  const [datasetSummary, setDatasetSummary] = useState<DatasetSummary | null>(null);
  const [rawData, setRawData] = useState<any[]>([]);
  const [questions, setQuestions] = useState<AnalyticalQuestion[]>([]);

  // Receive callback when a new dataset is parsed or selected
  const handleDatasetLoaded = (
    summary: DatasetSummary,
    data: any[],
    questionsList: AnalyticalQuestion[]
  ) => {
    setDatasetSummary(summary);
    setRawData(data);
    setQuestions(questionsList);
  };

  // Nav tabs definition
  const navigationTabs = [
    { id: "load", label: "Dataset & Hypotheses", icon: FolderOpen },
    { id: "schema", label: "Variables Profile", icon: FileText, disabled: !datasetSummary },
    { id: "univariate", label: "Distributions & Outliers", icon: BarChart3, disabled: !datasetSummary },
    { id: "bivariate", label: "Bivariate Relations", icon: GitMerge, disabled: !datasetSummary },
    { id: "testing", label: "Hypothesis Validation", icon: BadgePercent, disabled: !datasetSummary },
    { id: "diagnostics", label: "Quality Diagnostics", icon: HeartPulse, disabled: !datasetSummary },
  ];

  return (
    <div className="min-h-screen bg-slate-50/50 flex flex-col font-sans">
      {/* Top Professional App Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm shadow-indigo-150">
            <Activity className="w-5.5 h-5.5" />
          </div>
          <div>
            <h1 className="font-display font-bold text-lg text-slate-800 leading-snug">
              Interactive EDA Playground
            </h1>
            <p className="text-xs text-gray-400 font-medium">Exploratory Data Analysis CLI & Diagnostic Dashboard</p>
          </div>
        </div>

        {/* Global Dataset Status Pill */}
        {datasetSummary && (
          <div className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 bg-indigo-50/50 border border-indigo-100 rounded-xl text-xs font-medium text-indigo-700">
            <Layers className="w-4 h-4 text-indigo-505" />
            <span className="font-semibold truncate max-w-[200px]">{datasetSummary.fileName}Loaded</span>
            <span className="font-mono text-[10px] text-indigo-400">({datasetSummary.rowCount} rows)</span>
          </div>
        )}
      </header>

      {/* Main Dynamic Split Layout */}
      <main className="flex-grow p-6 grid grid-cols-1 xl:grid-cols-12 gap-8 max-w-7xl w-full mx-auto">
        {/* Left pane: Active EDA Modules */}
        <div className="xl:col-span-8 flex flex-col gap-6">
          {/* Navigation Rails */}
          <nav className="flex flex-wrap gap-1.5 bg-white border border-gray-100 p-1.5 rounded-2xl shadow-xs shrink-0">
            {navigationTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  id={`nav-tab-${tab.id}`}
                  key={tab.id}
                  disabled={tab.disabled}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    activeTab === tab.id
                      ? "bg-indigo-600 text-white shadow-sm shadow-indigo-150"
                      : tab.disabled
                      ? "text-slate-350 cursor-not-allowed opacity-50"
                      : "text-slate-600 hover:text-indigo-600 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="w-4.5 h-4.5" />
                  <span className="hidden md:inline">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Module view switch container */}
          <div className="flex-grow">
            {activeTab === "load" && (
              <DatasetSelector
                onDatasetLoaded={handleDatasetLoaded}
                currentSummary={datasetSummary}
              />
            )}

            {activeTab === "schema" && datasetSummary && (
              <DataStructureView summary={datasetSummary} />
            )}

            {activeTab === "univariate" && datasetSummary && (
              <UnivariateView summary={datasetSummary} rawData={rawData} />
            )}

            {activeTab === "bivariate" && datasetSummary && (
              <BivariateView summary={datasetSummary} rawData={rawData} />
            )}

            {activeTab === "testing" && datasetSummary && (
              <HypothesisTestingView summary={datasetSummary} rawData={rawData} />
            )}

            {activeTab === "diagnostics" && datasetSummary && (
              <DataQualityView summary={datasetSummary} rawData={rawData} />
            )}
          </div>
        </div>

        {/* Right pane: Dedicated AI Expert Copilot panel */}
        <div className="xl:col-span-4 self-stretch xl:sticky xl:top-24 h-fit">
          <div className="space-y-4">
            <div className="bg-gradient-to-r from-slate-900 to-indigo-950 rounded-2xl p-4 text-white shadow-xs">
              <h4 className="font-display font-medium text-xs text-indigo-300 flex items-center gap-1.5 uppercase tracking-wide">
                <Brain className="w-4 h-4 text-indigo-400" />
                Data Science Guidance
              </h4>
              <p className="text-xs text-gray-300 leading-normal mt-1">
                Need python automation or support modeling these features? Consult your continuous training copilot below.
              </p>
            </div>

            <AiCopilotPanel summary={datasetSummary} />
          </div>
        </div>
      </main>

      {/* Humble professional credit line */}
      <footer className="shrink-0 border-t border-gray-150/40 p-4 text-center text-[10px] text-gray-400 font-mono">
        Active Environment CLI • Standard RFC 4180 Parsing Enforced • UTC Timezone GMT+0
      </footer>
    </div>
  );
}
