/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Search, Filter, AlertCircle, Info, Database, CircleAlert, CheckCircle2 } from "lucide-react";
import { DatasetSummary, ColumnMetadata } from "../types";

interface DataStructureViewProps {
  summary: DatasetSummary;
}

export const DataStructureView: React.FC<DataStructureViewProps> = ({ summary }) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState<string>("all");

  // Get data type color badge
  const getTypeBadgeClass = (type: string) => {
    switch (type) {
      case "numeric":
        return "bg-blue-50 text-blue-700 border-blue-100";
      case "categorical":
        return "bg-amber-50 text-amber-700 border-amber-100";
      case "boolean":
        return "bg-violet-50 text-violet-700 border-violet-100";
      case "datetime":
        return "bg-teal-50 text-teal-700 border-teal-100";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const filteredColumns = summary.columns.filter((col) => {
    const matchesSearch = col.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = selectedType === "all" || col.type === selectedType;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6">
      {/* Structural summary metrics cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-xs">
          <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Row Count (Samples)</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-display font-semibold text-2xl text-gray-800">{summary.rowCount.toLocaleString()}</span>
            <span className="text-xs text-gray-500 font-mono">rows</span>
          </div>
        </div>

        <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-xs">
          <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Column Count (Features)</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-display font-semibold text-2xl text-gray-800">{summary.colCount}</span>
            <span className="text-xs text-gray-500 font-mono">dimensions</span>
          </div>
        </div>

        <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-xs">
          <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Total Cells count</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-display font-semibold text-2xl text-gray-800">
              {(summary.rowCount * summary.colCount).toLocaleString()}
            </span>
            <span className="text-xs text-gray-500 font-mono">values</span>
          </div>
        </div>

        <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-xs">
          <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Primary Storage Footprint</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-display font-semibold text-2xl text-gray-800">{summary.fileSize}</span>
            <span className="text-xs text-gray-500 font-mono">allocated</span>
          </div>
        </div>
      </div>

      {/* Variables details schema table */}
      <div className="bg-white border border-gray-50 rounded-2xl shadow-sm overflow-hidden">
        {/* Table Filters & Toolbar */}
        <div className="p-5 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="font-display font-bold text-lg text-gray-800 flex items-center gap-1.5">
              <Database className="w-5 h-5 text-indigo-500" />
              Dataset Schema Profile
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">Explore each variable's statistical presence, inferred structural type, and general data density.</p>
          </div>

          <div className="flex items-center gap-3">
            {/* Search Input */}
            <div className="relative">
              <input
                type="text"
                placeholder="Search variables..."
                className="pl-8 pr-4 py-2 border border-gray-100 rounded-xl text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none w-48 font-medium"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-gray-400" />
            </div>

            {/* Inferred Type filter dropdown */}
            <div className="relative flex items-center">
              <select
                className="pl-8 pr-4 py-2 bg-white border border-gray-100 rounded-xl text-xs font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500 outline-none text-gray-600 cursor-pointer appearance-none"
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
              >
                <option value="all">All Inferred Types</option>
                <option value="numeric">Numerical</option>
                <option value="categorical">Categorical</option>
                <option value="boolean">Boolean</option>
                <option value="datetime">Date & Time</option>
                <option value="text">Raw Text/UUID</option>
              </select>
              <Filter className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Responsive Table UI */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/70 border-b border-gray-100">
                <th className="py-3.5 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">#</th>
                <th className="py-3.5 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Variable (Column Name)</th>
                <th className="py-3.5 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Inferred Type</th>
                <th className="py-3.5 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Missing Values</th>
                <th className="py-3.5 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Cardinality (Uniques)</th>
                <th className="py-3.5 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Alerts & Diagnostic Health</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredColumns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-gray-400 font-mono">
                    No schema columns matched the search parameters.
                  </td>
                </tr>
              ) : (
                filteredColumns.map((col, idx) => {
                  const hasMissingThreat = col.missingPercent > 20;
                  const isClean = col.warnings.length === 0;

                  return (
                    <tr key={col.name} className="hover:bg-slate-50/40 transition-colors">
                      <td className="py-4 px-5 text-xs text-gray-400 font-mono font-bold">{idx + 1}</td>
                      <td className="py-4 px-5">
                        <span className="font-mono text-xs font-semibold text-gray-800 bg-gray-50 px-2 py-1 rounded border border-gray-100">
                          {col.name}
                        </span>
                      </td>
                      <td className="py-4 px-5">
                        <span className={`text-[10px] uppercase font-bold tracking-widest px-2.5 py-0.5 rounded-full border ${getTypeBadgeClass(col.type)}`}>
                          {col.type}
                        </span>
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex flex-col">
                          <span className={`text-xs font-mono font-semibold ${hasMissingThreat ? "text-red-500" : "text-gray-700"}`}>
                            {col.missingCount.toLocaleString()} values
                          </span>
                          <span className={`text-[10px] mt-0.5 ${hasMissingThreat ? "text-red-400 font-bold" : "text-gray-450"}`}>
                            {col.missingPercent.toFixed(1)}% missing
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-gray-750 font-mono">
                            {col.uniqueCount.toLocaleString()} values
                          </span>
                          <span className="text-[10px] text-gray-400 mt-0.5">
                            Ratio: {summary.rowCount > 0 ? ((col.uniqueCount / summary.rowCount) * 100).toFixed(1) : 0}%
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-5 max-w-xs">
                        {isClean ? (
                          <div className="flex items-center gap-1 text-emerald-600">
                            <CheckCircle2 className="w-4 h-4" />
                            <span className="text-[10px] font-semibold uppercase font-mono tracking-wider">clean</span>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            {col.warnings.map((warn, wIdx) => (
                              <div key={wIdx} className="flex gap-1.5 items-start text-amber-600 bg-amber-50/40 border border-amber-100/40 rounded-lg p-1.5 px-2">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-500 mt-0.5" />
                                <span className="text-[10px] leading-snug font-medium text-amber-800">
                                  {warn.split(":")[0]}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
