/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from "react";
import Papa from "papaparse";
import { Upload, Database, HelpCircle, Sparkles, CheckCircle, FileText, ArrowRight } from "lucide-react";
import { sampleDatasets } from "../data/sampleDatasets";
import { DatasetSummary, AnalyticalQuestion, PreloadedDataset } from "../types";
import { processRawData } from "../utils/dataProcessor";

// Standard fallback questions so users always have queries even if API isn't connected
const fallbackQuestions: { [key: string]: AnalyticalQuestion[] } = {
  titanic: [
    {
      id: "t_q1",
      theme: "Categorical Comparison",
      question: "Did passenger class significantly affect survival rates?",
      hypothesis: "First-class passengers have a statistically higher rate of survival than third-class passengers.",
      variables: ["pclass", "survived"],
      suggestedPlot: "Contingency Heatmap",
      status: "unresolved",
    },
    {
      id: "t_q2",
      theme: "Numeric Comparison",
      question: "Did the survivors pay a higher average ticket fare?",
      hypothesis: "The mean fare paid by passengers who survived is significantly higher than that of passengers who perished.",
      variables: ["fare", "survived"],
      suggestedPlot: "Grouped Box Plot",
      status: "unresolved",
    },
    {
      id: "t_q3",
      theme: "Demographic Correlation",
      question: "Is there a strong correlation between age and fare?",
      hypothesis: "Older passengers generally purchased more expensive, higher-class tickets, showing positive correlation.",
      variables: ["age", "fare"],
      suggestedPlot: "Scatter Plot",
      status: "unresolved",
    },
  ],
  "student-performance": [
    {
      id: "s_q1",
      theme: "Correlation Analysis",
      question: "Does study research time heavily correlate with final exam scores?",
      hypothesis: "Students who dedicate more Study Hours exhibit a strong, statistically significant positive correlation with Exam Score.",
      variables: ["studyHours", "examScore"],
      suggestedPlot: "Scatter Plot with Trendline",
      status: "unresolved",
    },
    {
      id: "s_q2",
      theme: "Comparison of Means",
      question: "Do students who passed attend class more regularly?",
      hypothesis: "The average attendance rate is significantly higher for students classified as Passed compared to non-passers.",
      variables: ["attendanceRate", "passed"],
      suggestedPlot: "Grouped Bar Chart",
      status: "unresolved",
    },
  ],
  iris: [
    {
      id: "i_q1",
      theme: "Multi-class Variance",
      question: "Are petal measurements robust markers of iris species differences?",
      hypothesis: "Petal lengths significantly differ across setosa, versicolor, and virginica species (resolvable via ANOVA F-test).",
      variables: ["petalLength", "species"],
      suggestedPlot: "Split Distribution Histogram",
      status: "unresolved",
    },
    {
      id: "i_q2",
      theme: "Morphological Relations",
      question: "Is there a linear relational pattern between petal length and width?",
      hypothesis: "Petal Width and Petal Length have an extremely high, positive correlation coefficient (R > 0.85).",
      variables: ["petalLength", "petalWidth"],
      suggestedPlot: "Bivariate Scatter Plot",
      status: "unresolved",
    },
  ],
  housing: [
    {
      id: "h_q1",
      theme: "Relational Distribution",
      question: "How does property square footage relate to sale قیمت (median price)?",
      hypothesis: "Larger square footage (sqft) significantly correlates with higher prices, but with notable rural/urban variance.",
      variables: ["sqft", "medianPrice"],
      suggestedPlot: "Bivariate Scatter with Trend",
      status: "unresolved",
    },
    {
      id: "h_q2",
      theme: "Categorical Clustering",
      question: "Do real estate prices significantly vary across neighborhoods?",
      hypothesis: "Downtown neighborhoods exhibit higher average prices with wider variance compared to Suburbs or Rural nodes.",
      variables: ["medianPrice", "neighborhood"],
      suggestedPlot: "Grouped Box Plot",
      status: "unresolved",
    },
  ],
};

interface DatasetSelectorProps {
  onDatasetLoaded: (summary: DatasetSummary, rawData: any[], questions: AnalyticalQuestion[]) => void;
  currentSummary: DatasetSummary | null;
}

export const DatasetSelector: React.FC<DatasetSelectorProps> = ({
  onDatasetLoaded,
  currentSummary,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedPreset, setSelectedPreset] = useState<string>("titanic");
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Ask AI state
  const [isGeneratingAiQuestions, setIsGeneratingAiQuestions] = useState<boolean>(false);
  const [unlockedQuestions, setUnlockedQuestions] = useState<AnalyticalQuestion[]>(
    fallbackQuestions.titanic
  );
  const [customQuestionText, setCustomQuestionText] = useState<string>("");
  const [customHypothesisText, setCustomHypothesisText] = useState<string>("");

  // Select a preloaded sample dataset
  const handleLoadPreset = (presetId: string) => {
    setSelectedPreset(presetId);
    const preset = sampleDatasets.find((d) => d.id === presetId);
    if (!preset) return;

    setIsParsing(true);
    setErrorMessage(null);

    setTimeout(() => {
      try {
        const summary = processRawData(
          `${preset.name}.csv`,
          `${(JSON.stringify(preset.sampleData).length / 1024).toFixed(1)} KB`,
          preset.sampleData
        );
        const questions = fallbackQuestions[presetId] || [];
        setUnlockedQuestions(questions);
        onDatasetLoaded(summary, preset.sampleData, questions);
      } catch (err: any) {
        setErrorMessage("Failure to parse sample dataset: " + err.message);
      } finally {
        setIsParsing(false);
      }
    }, 400);
  };

  // Trigger loading first preset on mount if nothing is loaded yet
  React.useEffect(() => {
    if (!currentSummary) {
      handleLoadPreset("titanic");
    } else {
      // Find matching preset, if any, to match questions list
      const presetId = sampleDatasets.find(d => `${d.name}.csv` === currentSummary.fileName)?.id;
      if (presetId) {
        setSelectedPreset(presetId);
      }
    }
  }, []);

  // Handle Drag-and-Drop file uploads
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelected(e.dataTransfer.files[0]);
    }
  };

  // Direct CSV File upload and parsing with Papaparse
  const handleFileSelected = (file: File) => {
    if (!file.name.endsWith(".csv") && !file.name.endsWith(".json")) {
      setErrorMessage("Unsupported file. Please upload a structured .csv format file.");
      return;
    }

    setIsParsing(true);
    setErrorMessage(null);

    const sizeStr = `${(file.size / 1024).toFixed(1)} KB`;

    if (file.name.endsWith(".csv")) {
      Papa.parse(file, {
        header: true,
        dynamicTyping: true,
        skipEmptyLines: true,
        complete: (results) => {
          try {
            if (results.data.length === 0) {
              throw new Error("CSV file contains no rows.");
            }
            const summary = processRawData(file.name, sizeStr, results.data);
            
            // Derive some placeholder questions from the csv columns
            const numericCols = summary.columns.filter((c) => c.type === "numeric").map((c) => c.name);
            const categoricalCols = summary.columns.filter((c) => c.type === "categorical" || c.type === "boolean").map((c) => c.name);
            
            const derivedQuestions: AnalyticalQuestion[] = [];
            if (numericCols.length > 0 && categoricalCols.length > 0) {
              derivedQuestions.push({
                id: "derived_q1",
                theme: "Categorical Split",
                question: `Does the average value of '${numericCols[0]}' vary significantly according to groups in '${categoricalCols[0]}'?`,
                hypothesis: `The mean of '${numericCols[0]}' differs significantly between levels of '${categoricalCols[0]}'.`,
                variables: [numericCols[0], categoricalCols[0]],
                suggestedPlot: "Box Plot",
                status: "unresolved",
              });
            }
            if (numericCols.length >= 2) {
              derivedQuestions.push({
                id: "derived_q2",
                theme: "Linear Correlation",
                question: `Is there a significant statistical correlation between '${numericCols[0]}' and '${numericCols[1]}'?`,
                hypothesis: `There is a linearly significant association between '${numericCols[0]}' and '${numericCols[1]}' in the dataset.`,
                variables: [numericCols[0], numericCols[1]],
                suggestedPlot: "Scatter Plot",
                status: "unresolved",
              });
            }

            setUnlockedQuestions(derivedQuestions);
            onDatasetLoaded(summary, results.data, derivedQuestions);
            setSelectedPreset("custom");
          } catch (err: any) {
            setErrorMessage("Error parsing CSV: " + err.message);
          } finally {
            setIsParsing(false);
          }
        },
        error: (err) => {
          setErrorMessage("Failed to parse CSV file: " + err.message);
          setIsParsing(false);
        },
      });
    } else {
      // JSON File Parsing
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const content = e.target?.result as string;
          let parsed = JSON.parse(content);
          if (!Array.isArray(parsed)) {
            // Might be wrapped in an object
            const arrays = Object.values(parsed).find((v) => Array.isArray(v));
            if (arrays) parsed = arrays;
            else throw new Error("JSON structure must represent an array of structured rows.");
          }
          const summary = processRawData(file.name, sizeStr, parsed);
          onDatasetLoaded(summary, parsed, []);
          setSelectedPreset("custom");
        } catch (err: any) {
          setErrorMessage("Error parsing JSON: " + err.message);
        } finally {
          setIsParsing(false);
        }
      };
      reader.readAsText(file);
    }
  };

  // Call server-side Gemini API to generate smart questions
  const handleGenerateAiHypotheses = async () => {
    if (!currentSummary) return;

    setIsGeneratingAiQuestions(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/gemini/generate-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ datasetSummary: currentSummary }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Failed to make call to server proxy.");
      }

      const questionsList: AnalyticalQuestion[] = await response.json();
      if (questionsList && questionsList.length > 0) {
        const updatedList = questionsList.map((q, idx) => ({
          ...q,
          id: `ai_q_${idx}_${Date.now()}`,
          status: "unresolved" as const,
        }));
        setUnlockedQuestions(updatedList);
        onDatasetLoaded(currentSummary, sampleDatasets.find(d => `${d.name}.csv` === currentSummary.fileName)?.sampleData || [], updatedList);
      }
    } catch (err: any) {
      console.error(err);
      setErrorMessage(
        "AI Hypothesis generation failed: " +
        err.message +
        ". Fallback questions remain active for analysis."
      );
    } finally {
      setIsGeneratingAiQuestions(false);
    }
  };

  // Allow users to add a manual question to investigate
  const handleAddCustomQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQuestionText.trim() || !currentSummary) return;

    const newQuestion: AnalyticalQuestion = {
      id: `custom_q_${Date.now()}`,
      theme: "User Formulated",
      question: customQuestionText.trim(),
      hypothesis: customHypothesisText.trim() || "The factors interact inside the dataset in a meaningful pattern.",
      variables: [], // Will let bivariate view explore
      suggestedPlot: "Interactive Scatter/Distribution Plot",
      status: "unresolved",
      userAdded: true,
    };

    const updated = [newQuestion, ...unlockedQuestions];
    setUnlockedQuestions(updated);
    onDatasetLoaded(currentSummary, [], updated);
    setCustomQuestionText("");
    setCustomHypothesisText("");
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* LEFT: Dataset Loader */}
      <div className="lg:col-span-4 bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
        <h3 className="font-display font-semibold text-lg text-gray-800 mb-4 flex items-center gap-2">
          <Database className="w-5 h-5 text-indigo-500" />
          1. Select Dataset
        </h3>

        {/* Preset list */}
        <div className="space-y-3 mb-6">
          <p className="text-xs text-gray-400 uppercase font-medium tracking-wider">Preloaded Datasets</p>
          {sampleDatasets.map((set) => (
            <button
              id={`preset-btn-${set.id}`}
              key={set.id}
              onClick={() => handleLoadPreset(set.id)}
              className={`w-full text-left p-3 rounded-xl border transition-all flex flex-col ${
                selectedPreset === set.id
                  ? "border-indigo-500 bg-indigo-50/40 shadow-sm"
                  : "border-gray-100 hover:border-gray-200"
              }`}
            >
              <div className="flex justify-between items-center mb-1">
                <span className={`text-sm font-semibold ${selectedPreset === set.id ? "text-indigo-700" : "text-gray-700"}`}>
                  {set.name}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-mono font-medium">
                  {set.category}
                </span>
              </div>
              <p className="text-xs text-gray-500 leading-snug line-clamp-2">{set.description}</p>
            </button>
          ))}
        </div>

        {/* Divider */}
        <div className="relative my-6 text-center">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-gray-100"></span>
          </div>
          <span className="relative bg-white px-3 text-xs text-gray-400 font-mono">OR UPLOAD OWN CSV</span>
        </div>

        {/* File Drag Area */}
        <div
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all ${
            dragActive
              ? "border-indigo-500 bg-indigo-50/20"
              : "border-gray-200 hover:border-gray-300 hover:bg-gray-50/40"
          }`}
        >
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept=".csv"
            onChange={(e) => e.target.files?.[0] && handleFileSelected(e.target.files[0])}
          />
          <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-xs font-semibold text-slate-600 mb-1">Drag and drop your CSV here</p>
          <p className="text-[10px] text-slate-400">Supports standard RFC 4180 parsing format</p>
        </div>

        {isParsing && (
          <div className="mt-4 text-xs font-mono text-indigo-600 flex items-center justify-center gap-2">
            <span className="w-3 h-3 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></span>
            Assembling and normalizing dataset...
          </div>
        )}

        {errorMessage && (
          <div className="mt-4 p-3 bg-red-50 text-red-650 rounded-xl text-xs leading-relaxed border border-red-100">
            {errorMessage}
          </div>
        )}

        {/* Loaded Dataset Info */}
        {currentSummary && (
          <div className="mt-6 pt-6 border-t border-gray-100 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Active File</p>
              <h4 className="text-sm font-semibold text-gray-700 truncate">{currentSummary.fileName}</h4>
              <p className="text-xs font-mono text-gray-500">
                {currentSummary.rowCount} rows • {currentSummary.colCount} cols • {currentSummary.fileSize}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT: Ask meaningful questions (EDA Phase 1) */}
      <div className="lg:col-span-8 space-y-6">
        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-5 mb-5">
            <div>
              <h3 className="font-display font-bold text-xl text-gray-800 flex items-center gap-2">
                <HelpCircle className="w-6 h-6 text-indigo-600" />
                Ask Analytical Questions First
              </h3>
              <p className="text-sm text-gray-500 leading-relaxed mt-1">
                Exploratory analysis begins by framing targeted questions and explicit hypotheses before digging into stats or visualizations.
              </p>
            </div>

            <button
              id="ai-generate-questions-btn"
              onClick={handleGenerateAiHypotheses}
              disabled={isGeneratingAiQuestions || !currentSummary}
              className={`px-4 py-2 bg-gradient-to-r from-indigo-500 to-violet-650 hover:from-indigo-600 hover:to-violet-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all shrink-0`}
            >
              <Sparkles className="w-4 h-4 animate-pulse" />
              {isGeneratingAiQuestions ? "Instructing Gemini..." : "Generate AI Questions"}
            </button>
          </div>

          {/* List of active investigative questions */}
          <div className="space-y-4">
            {unlockedQuestions.length === 0 ? (
              <div className="text-center py-8 text-gray-400 text-sm">
                No active guidelines. Select a preset or upload a dataset to begin formulation.
              </div>
            ) : (
              unlockedQuestions.map((q, idx) => (
                <div
                  key={q.id || idx}
                  className="bg-slate-50/40 hover:bg-slate-50 border border-slate-100 rounded-xl p-4 transition-all flex gap-4 items-start"
                >
                  <div className="p-1 px-2 text-[10px] bg-indigo-50 text-indigo-600 font-bold rounded-lg shrink-0 uppercase tracking-widest font-mono">
                    {q.theme || "EDA Target"}
                  </div>
                  <div className="space-y-1.5 flex-grow">
                    <h4 className="text-sm font-semibold text-gray-800 leading-snug">
                      {q.question}
                    </h4>
                    <p className="text-xs text-gray-500 leading-relaxed">
                      <span className="font-semibold text-slate-600 uppercase tracking-wider text-[10px] mr-1">Hypothesis:</span>
                      {q.hypothesis}
                    </p>
                    {q.variables && q.variables.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {q.variables.map((v) => (
                          <span
                            key={v}
                            className="text-[9px] px-2 py-0.5 font-mono bg-indigo-50 text-indigo-600 rounded-md font-medium"
                          >
                            {v}
                          </span>
                        ))}
                        <span className="text-[9px] text-slate-400 italic flex items-center ml-1">
                          Suggests: {q.suggestedPlot}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0 text-slate-400">
                    <CheckCircle className="w-4 h-4 text-slate-300" />
                    <span className="text-[10px] font-mono leading-none font-bold">UNRESOLVED</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Add custom question manually */}
        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
          <h4 className="font-display font-semibold text-base text-gray-800 mb-3 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-violet-500" />
            Formulate Your Own Question & Hypothesis
          </h4>
          <form onSubmit={handleAddCustomQuestion} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Target Question</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Does high school attendance predict higher grades?"
                  value={customQuestionText}
                  onChange={(e) => setCustomQuestionText(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Draft Hypothesis (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g., Higher attendance exhibits positive linear correlation with final marks."
                  value={customHypothesisText}
                  onChange={(e) => setCustomHypothesisText(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!currentSummary}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors shadow-sm"
              >
                Add Hypothesis Target <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
