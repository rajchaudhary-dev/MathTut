"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Volume2,
  VolumeX,
  Sparkles,
  AlertTriangle,
  Lightbulb,
  BookOpen,
  CheckCircle2,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  Camera,
} from "lucide-react";
import { MathRenderer } from "./MathRenderer";

export interface MathSolutionPayload {
  voiceSummary: string;
  mistakeFound: boolean;
  mistakeLocation?: string | null;
  hint: string;
  concept: string;
  stepByStepSolution: string;
  question?: string;
  durationMs?: number;
}

interface TutorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  solution: MathSolutionPayload | null;
  isLoading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  onViewSnapshot?: () => void;
}

export function TutorDrawer({
  isOpen,
  onClose,
  solution,
  isLoading = false,
  errorMessage = null,
  onRetry,
  onViewSnapshot,
}: TutorDrawerProps) {
  const [activeTab, setActiveTab] = useState<"guidance" | "concept" | "solution">(
    "guidance"
  );
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Auto-play spoken voice summary when solution arrives
  useEffect(() => {
    if (solution?.voiceSummary && isOpen) {
      speakSummary(solution.voiceSummary);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.speechSynthesis?.cancel();
      }
    };
  }, [solution, isOpen]);

  const speakSummary = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  const toggleSpeech = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    } else if (solution?.voiceSummary) {
      speakSummary(solution.voiceSummary);
    }
  };

  if (!isOpen) return null;

  return (
    <aside className="fixed top-0 right-0 z-40 flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-slate-900/95 backdrop-blur-xl shadow-2xl text-slate-100 transition-all duration-300">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4 bg-slate-950/60">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-500/30">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-tight">AI Math Tutor</h2>
            <p className="text-[11px] text-slate-400">
              {isLoading ? "Analyzing whiteboard..." : "Feedback & Solution"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {onViewSnapshot && (
            <button
              onClick={onViewSnapshot}
              className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition"
              title="View Canvas Snapshot"
            >
              <Camera className="h-4 w-4" />
            </button>
          )}

          {solution?.voiceSummary && (
            <button
              onClick={toggleSpeech}
              className={`rounded-xl p-2 transition ${
                isSpeaking
                  ? "bg-indigo-600 text-white animate-pulse"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              }`}
              title={isSpeaking ? "Mute Voice" : "Listen to Explanation"}
            >
              {isSpeaking ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>
          )}

          <button
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition"
            title="Close Tutor Panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-slate-400">
          <div className="h-10 w-10 animate-spin rounded-full border-3 border-indigo-500 border-t-transparent mb-4" />
          <h3 className="text-sm font-semibold text-slate-200">
            Examining Whiteboard
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-xs">
            Reading handwritten equations, checking for mistakes, and formulating your steps...
          </p>
        </div>
      ) : errorMessage ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-slate-300">
          <div className="h-12 w-12 rounded-2xl bg-rose-500/10 flex items-center justify-center text-rose-400 mb-3 border border-rose-500/20">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-semibold text-slate-100">Analysis Notice</h3>
          <p className="text-xs text-slate-400 mt-1.5 max-w-xs leading-relaxed">{errorMessage}</p>
          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-4 flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition shadow-lg shadow-indigo-600/30 active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Retry Question</span>
            </button>
          )}
        </div>
      ) : solution ? (
        <>
          {/* User Question Prompt pill */}
          {solution.question && (
            <div className="border-b border-slate-800 bg-slate-950/40 px-5 py-2.5 text-xs text-slate-300 italic">
              &ldquo;{solution.question}&rdquo;
            </div>
          )}

          {/* Navigation Tabs */}
          <div className="flex border-b border-slate-800 bg-slate-950/30 px-3 pt-2">
            <button
              onClick={() => setActiveTab("guidance")}
              className={`flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition ${
                activeTab === "guidance"
                  ? "border-indigo-500 text-indigo-400"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>Hint & Guidance</span>
            </button>
            <button
              onClick={() => setActiveTab("concept")}
              className={`flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition ${
                activeTab === "concept"
                  ? "border-indigo-500 text-indigo-400"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Key Concept</span>
            </button>
            <button
              onClick={() => setActiveTab("solution")}
              className={`flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition ${
                activeTab === "solution"
                  ? "border-indigo-500 text-indigo-400"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Full Steps</span>
            </button>
          </div>

          {/* Drawer Body Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {activeTab === "guidance" && (
              <div className="space-y-4">
                {/* Spoken Explanation Card */}
                <div className="rounded-2xl border border-indigo-500/20 bg-indigo-950/20 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-indigo-400">
                      <Volume2 className="h-3.5 w-3.5" /> Spoken Feedback
                    </span>
                    <button
                      onClick={toggleSpeech}
                      className="text-[11px] font-medium text-indigo-400 hover:underline"
                    >
                      {isSpeaking ? "Pause" : "Play Voice"}
                    </button>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {solution.voiceSummary}
                  </p>
                </div>

                {/* Mistake Alert Banner */}
                {solution.mistakeFound ? (
                  <div className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-rose-400 mb-1">
                      <AlertTriangle className="h-4 w-4" />
                      <span>Mistake Detected</span>
                    </div>
                    <p className="text-xs text-slate-200">
                      {solution.mistakeLocation ||
                        "A calculation slip was found in your steps."}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 mb-1">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Working Looks Solid!</span>
                    </div>
                    <p className="text-xs text-slate-300">
                      No errors spotted in your written steps so far.
                    </p>
                  </div>
                )}

                {/* Next Step Hint Card */}
                {solution.hint && (
                  <div className="rounded-2xl border border-amber-500/20 bg-amber-950/20 p-4">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400 mb-1.5">
                      <Lightbulb className="h-4 w-4" />
                      <span>Next Step Hint</span>
                    </div>
                    <MathRenderer content={solution.hint} className="text-xs" />
                  </div>
                )}
              </div>
            )}

            {activeTab === "concept" && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
                  <h3 className="text-xs font-bold text-slate-300 mb-2 uppercase tracking-wider">
                    Core Formula & Theory
                  </h3>
                  <MathRenderer
                    content={solution.concept || "No specific theory required."}
                    className="text-xs"
                  />
                </div>
              </div>
            )}

            {activeTab === "solution" && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
                  <h3 className="text-xs font-bold text-slate-300 mb-3 uppercase tracking-wider">
                    Step-by-Step Derivation
                  </h3>
                  <MathRenderer
                    content={
                      solution.stepByStepSolution || "Solution generated."
                    }
                    className="text-xs"
                  />
                </div>
              </div>
            )}
          </div>
        </>
      ) : null}
    </aside>
  );
}
