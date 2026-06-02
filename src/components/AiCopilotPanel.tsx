/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import { Sparkles, Send, Bot, User, Trash2, ArrowRightLeft, MessageCircleWarning, RefreshCw } from "lucide-react";
import { ChatMessage, DatasetSummary } from "../types";

interface AiCopilotPanelProps {
  summary: DatasetSummary | null;
}

const samplePrompts = [
  "Recommend a machine learning model based on these columns",
  "Write clean Python code to imputed missing values here",
  "What statistical validation should I run for this domain?",
];

export const AiCopilotPanel: React.FC<AiCopilotPanelProps> = ({ summary }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "Hello! I am your AI Data Scientist Copilot. Select a dataset, and I can help you formulate predictive models, draft Pandas code, recommend custom visualizations, or interpret your statistical findings.",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);

  const [inputMessage, setInputMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat when message list updates
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Handle message submission to Gemini
  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputMessage).trim();
    if (!text) return;

    if (!textToSend) {
      setInputMessage("");
    }

    const userMsg: ChatMessage = {
      id: `usr_${Date.now()}`,
      role: "user",
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);
    setErrorText(null);

    try {
      const response = await fetch("/api/gemini/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          datasetSummary: summary || { note: "No active dataset loaded by researcher yet" },
          messages: [...messages, userMsg].map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      if (!response.ok) {
        throw new Error("Proxy connection failed. Verify server environment parameters.");
      }

      const resData = await response.json();
      
      setMessages((prev) => [
        ...prev,
        {
          id: `ast_${Date.now()}`,
          role: "assistant",
          content: resData.message || "I evaluated your inquiry but did not get a textual return. Try adjusting the query.",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } catch (err: any) {
      console.error(err);
      setErrorText(err.message || "Failed to retrieve copilot guidance. Make sure process.env.GEMINI_API_KEY is active in Settings.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content: "Hello! I am your AI Data Scientist Copilot. What can we analyze today?",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
    setErrorText(null);
  };

  return (
    <div className="bg-white border border-gray-100 rounded-2xl shadow-sm h-[520px] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-400/20 flex items-center justify-center text-indigo-400">
            <Sparkles className="w-4.5 h-4.5 animate-pulse" />
          </div>
          <div>
            <h4 className="text-xs font-bold leading-none">AI Data Scientist</h4>
            <span className="text-[10px] text-gray-400 font-mono font-medium leading-none">Powered by Gemini 3.5</span>
          </div>
        </div>

        <button
          onClick={handleClearChat}
          title="Reset Conversation"
          className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Messages viewport */}
      <div className="flex-grow overflow-y-auto p-4 space-y-4 bg-slate-50/50">
        {messages.map((m) => {
          const isBot = m.role === "assistant";
          return (
            <div key={m.id} className={`flex gap-3 max-w-[85%] ${isBot ? "" : "ml-auto flex-row-reverse"}`}>
              {/* Avatar */}
              <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                isBot ? "bg-indigo-50 text-indigo-600" : "bg-slate-800 text-white"
              }`}>
                {isBot ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
              </div>

              {/* Speech card */}
              <div className="space-y-1">
                <div className={`p-3 rounded-2xl text-xs leading-relaxed font-sans shadow-xs ${
                  isBot ? "bg-white text-gray-800 border border-gray-150/40 rounded-tl-none" : "bg-indigo-600 text-white rounded-tr-none"
                }`}>
                  <p className="whitespace-pre-line">{m.content}</p>
                </div>
                <div className={`text-[9px] font-mono text-gray-400 ${isBot ? "text-left" : "text-right"}`}>
                  {m.timestamp}
                </div>
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex gap-3 max-w-[85%]">
            <div className="w-7 h-7 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 animate-spin">
              <RefreshCw className="w-4 h-4" />
            </div>
            <div className="p-3 bg-white text-gray-500 border border-gray-100 rounded-2xl rounded-tl-none text-xs flex items-center gap-2">
              <span className="flex gap-1">
                <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce"></span>
                <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce delay-100"></span>
                <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce delay-200"></span>
              </span>
              <span>Scanning feature arrays...</span>
            </div>
          </div>
        )}

        {errorText && (
          <div className="p-3 bg-red-50 text-red-650 rounded-xl text-xs leading-relaxed border border-red-100">
            {errorText}
          </div>
        )}

        <div ref={scrollRef} />
      </div>

      {/* Suggested prompts area */}
      {messages.length === 1 && (
        <div className="p-3 border-t border-slate-100 bg-white space-y-1.5 shrink-0">
          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1">Click a suggestion to ask</p>
          <div className="flex flex-wrap gap-1.5">
            {samplePrompts.map((p) => (
              <button
                key={p}
                onClick={() => handleSendMessage(p)}
                className="text-[9px] font-semibold text-slate-600 hover:text-indigo-600 bg-slate-55 border border-slate-200/50 hover:border-indigo-200 rounded-full py-1 px-2.5 transition-all text-left"
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input box */}
      <div className="p-3 border-t border-slate-150/40 bg-white flex gap-2 shrink-0 items-center">
        <input
          type="text"
          placeholder={summary ? "Ask copilot about this dataset..." : "Please load a dataset first..."}
          disabled={isLoading}
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
          className="flex-grow px-3 py-2 border border-gray-150 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-slate-50/50 focus:bg-white"
        />
        <button
          onClick={() => handleSendMessage()}
          disabled={isLoading || !inputMessage.trim()}
          className="p-2 bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 rounded-xl shrink-0 transition-colors shadow-xs"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
