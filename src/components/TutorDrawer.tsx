"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Volume2,
  VolumeX,
  Sigma,
  AlertTriangle,
  Lightbulb,
  BookOpen,
  CheckCircle2,
  RotateCcw,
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
  theme?: "light" | "dark";
}

export function TutorDrawer({
  isOpen,
  onClose,
  solution,
  isLoading = false,
  errorMessage = null,
  onRetry,
  onViewSnapshot,
  theme = "light",
}: TutorDrawerProps) {
  const isDark = theme === "dark";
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

  const islandClass = isDark
    ? "border border-white/[0.08] bg-[#232329] text-[#e3e3e8] shadow-[0_0_0_1px_rgba(255,255,255,0.05),0_4px_16px_rgba(0,0,0,0.45)]"
    : "border border-black/[0.06] bg-white text-[#1b1b1f] shadow-[0_0_0_1px_rgba(0,0,0,0.03),0_1px_4px_rgba(0,0,0,0.06),0_6px_16px_rgba(0,0,0,0.04)]";

  const borderSubtle = isDark ? "border-white/[0.08]" : "border-black/[0.06]";
  const mutedText = isDark ? "text-[#9b9ba8]" : "text-[#6b6b7b]";
  const iconBtnClass = isDark
    ? "text-[#9b9ba8] hover:bg-[#2e2d39] hover:text-[#e3e3e8]"
    : "text-[#6b6b7b] hover:bg-[#f1f0ff] hover:text-[#1b1b1f]";

  return (
    <aside
      className={`fixed inset-0 sm:inset-auto sm:top-4 sm:right-4 sm:bottom-4 z-40 flex w-full sm:w-[376px] flex-col sm:rounded-xl transition-all duration-200 overflow-hidden ${islandClass}`}
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between border-b px-4 py-3 ${borderSubtle}`}
      >
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg ${
              isDark
                ? "bg-[#2e2d39] text-[#a8a5ff]"
                : "bg-[#f1f0ff] text-[#5b57d1]"
            }`}
          >
            <Sigma className="h-4 w-4" strokeWidth={2} />
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-tight">
              Math Tutor
            </h2>
            <p className={`text-[11px] ${mutedText}`}>
              {isLoading ? "Analyzing whiteboard..." : "Feedback & Solution"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {onViewSnapshot && (
            <button
              onClick={onViewSnapshot}
              className={`rounded-lg p-2 transition ${iconBtnClass}`}
              title="View Canvas Snapshot"
            >
              <Camera className="h-4 w-4" strokeWidth={1.75} />
            </button>
          )}

          {solution?.voiceSummary && (
            <button
              onClick={toggleSpeech}
              className={`rounded-lg p-2 transition ${
                isSpeaking
                  ? isDark
                    ? "bg-[#403e6a] text-[#a8a5ff]"
                    : "bg-[#e0dfff] text-[#030064]"
                  : iconBtnClass
              }`}
              title={isSpeaking ? "Mute Voice" : "Listen to Explanation"}
            >
              {isSpeaking ? (
                <Volume2 className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <VolumeX className="h-4 w-4" strokeWidth={1.75} />
              )}
            </button>
          )}

          <button
            onClick={onClose}
            className={`rounded-lg p-2 transition ${iconBtnClass}`}
            title="Close Tutor Panel"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div
          className={`flex flex-1 flex-col items-center justify-center p-8 text-center ${mutedText}`}
        >
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#6965db] border-t-transparent mb-4" />
          <h3
            className={`text-sm font-semibold ${
              isDark ? "text-[#e3e3e8]" : "text-[#1b1b1f]"
            }`}
          >
            Examining Whiteboard
          </h3>
          <p className="text-xs mt-1 max-w-xs leading-relaxed">
            Reading handwritten equations, checking for mistakes, and formulating your steps...
          </p>
        </div>
      ) : errorMessage ? (
        <div
          className={`flex flex-1 flex-col items-center justify-center p-8 text-center ${mutedText}`}
        >
          <div
            className={`h-11 w-11 rounded-xl flex items-center justify-center mb-3 border ${
              isDark
                ? "bg-rose-950/30 text-rose-400 border-rose-500/30"
                : "bg-rose-50 text-rose-600 border-rose-200"
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h3
            className={`text-sm font-semibold ${
              isDark ? "text-[#e3e3e8]" : "text-[#1b1b1f]"
            }`}
          >
            Analysis Notice
          </h3>
          <p className="text-xs mt-1.5 max-w-xs leading-relaxed">
            {errorMessage}
          </p>
          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-4 flex items-center gap-1.5 rounded-lg bg-[#6965db] hover:bg-[#5b57d1] px-4 py-2 text-xs font-medium text-white transition active:scale-95"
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
            <div
              className={`border-b px-4 py-2 text-xs italic ${borderSubtle} ${
                isDark
                  ? "bg-[#18181c] text-[#b4b4c0]"
                  : "bg-[#f8f8fc] text-[#6b6b7b]"
              }`}
            >
              &ldquo;{solution.question}&rdquo;
            </div>
          )}

          {/* Navigation Tabs */}
          <div
            className={`flex border-b px-3 pt-1.5 gap-1 ${borderSubtle} ${
              isDark ? "bg-[#1c1c21]" : "bg-[#fafafa]"
            }`}
          >
            <button
              onClick={() => setActiveTab("guidance")}
              className={`flex items-center gap-1.5 border-b-2 px-2.5 py-2 text-xs font-medium transition ${
                activeTab === "guidance"
                  ? "border-[#6965db] text-[#6965db]"
                  : `border-transparent ${mutedText} ${
                      isDark ? "hover:text-[#e3e3e8]" : "hover:text-[#1b1b1f]"
                    }`
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>Hint & Guidance</span>
            </button>
            <button
              onClick={() => setActiveTab("concept")}
              className={`flex items-center gap-1.5 border-b-2 px-2.5 py-2 text-xs font-medium transition ${
                activeTab === "concept"
                  ? "border-[#6965db] text-[#6965db]"
                  : `border-transparent ${mutedText} ${
                      isDark ? "hover:text-[#e3e3e8]" : "hover:text-[#1b1b1f]"
                    }`
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Key Concept</span>
            </button>
            <button
              onClick={() => setActiveTab("solution")}
              className={`flex items-center gap-1.5 border-b-2 px-2.5 py-2 text-xs font-medium transition ${
                activeTab === "solution"
                  ? "border-[#6965db] text-[#6965db]"
                  : `border-transparent ${mutedText} ${
                      isDark ? "hover:text-[#e3e3e8]" : "hover:text-[#1b1b1f]"
                    }`
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Full Steps</span>
            </button>
          </div>

          {/* Drawer Body Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {activeTab === "guidance" && (
              <div className="space-y-3">
                {/* Spoken Explanation Card */}
                <div
                  className={`rounded-xl border p-3.5 ${
                    isDark
                      ? "border-[#403e6a] bg-[#2a293a]"
                      : "border-[#e0dfff] bg-[#f5f4ff]"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span
                      className={`flex items-center gap-1.5 text-xs font-semibold ${
                        isDark ? "text-[#a8a5ff]" : "text-[#5b57d1]"
                      }`}
                    >
                      <Volume2 className="h-3.5 w-3.5" /> Spoken Feedback
                    </span>
                    <button
                      onClick={toggleSpeech}
                      className={`text-[11px] font-medium hover:underline ${
                        isDark ? "text-[#a8a5ff]" : "text-[#5b57d1]"
                      }`}
                    >
                      {isSpeaking ? "Pause" : "Play Voice"}
                    </button>
                  </div>
                  <p className="text-xs leading-relaxed">
                    {solution.voiceSummary}
                  </p>
                </div>

                {/* Mistake Alert Banner */}
                {solution.mistakeFound ? (
                  <div
                    className={`rounded-xl border p-3.5 ${
                      isDark
                        ? "border-rose-500/30 bg-rose-950/25"
                        : "border-rose-200/90 bg-rose-50/80"
                    }`}
                  >
                    <div
                      className={`flex items-center gap-1.5 text-xs font-semibold mb-1 ${
                        isDark ? "text-rose-400" : "text-rose-700"
                      }`}
                    >
                      <AlertTriangle className="h-4 w-4" />
                      <span>Mistake Detected</span>
                    </div>
                    <p className="text-xs leading-relaxed">
                      {solution.mistakeLocation ||
                        "A calculation slip was found in your steps."}
                    </p>
                  </div>
                ) : (
                  <div
                    className={`rounded-xl border p-3.5 ${
                      isDark
                        ? "border-emerald-500/30 bg-emerald-950/25"
                        : "border-emerald-200/90 bg-emerald-50/80"
                    }`}
                  >
                    <div
                      className={`flex items-center gap-1.5 text-xs font-semibold mb-1 ${
                        isDark ? "text-emerald-400" : "text-emerald-700"
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Working Looks Solid!</span>
                    </div>
                    <p className="text-xs leading-relaxed">
                      No errors spotted in your written steps so far.
                    </p>
                  </div>
                )}

                {/* Next Step Hint Card */}
                {solution.hint && (
                  <div
                    className={`rounded-xl border p-3.5 ${
                      isDark
                        ? "border-amber-500/25 bg-amber-950/25"
                        : "border-amber-200/90 bg-amber-50/80"
                    }`}
                  >
                    <div
                      className={`flex items-center gap-1.5 text-xs font-semibold mb-1.5 ${
                        isDark ? "text-amber-400" : "text-amber-700"
                      }`}
                    >
                      <Lightbulb className="h-4 w-4" />
                      <span>Next Step Hint</span>
                    </div>
                    <MathRenderer
                      content={solution.hint}
                      className="text-xs"
                      theme={theme}
                    />
                  </div>
                )}
              </div>
            )}

            {activeTab === "concept" && (
              <div className="space-y-3">
                <div
                  className={`rounded-xl border p-3.5 ${borderSubtle} ${
                    isDark ? "bg-[#18181c]" : "bg-[#f8f8fc]"
                  }`}
                >
                  <h3
                    className={`text-[11px] font-semibold mb-2 uppercase tracking-wider ${mutedText}`}
                  >
                    Core Formula & Theory
                  </h3>
                  <MathRenderer
                    content={solution.concept || "No specific theory required."}
                    className="text-xs"
                    theme={theme}
                  />
                </div>
              </div>
            )}

            {activeTab === "solution" && (
              <div className="space-y-3">
                <div
                  className={`rounded-xl border p-3.5 ${borderSubtle} ${
                    isDark ? "bg-[#18181c]" : "bg-[#f8f8fc]"
                  }`}
                >
                  <h3
                    className={`text-[11px] font-semibold mb-2.5 uppercase tracking-wider ${mutedText}`}
                  >
                    Step-by-Step Derivation
                  </h3>
                  <MathRenderer
                    content={
                      solution.stepByStepSolution || "Solution generated."
                    }
                    className="text-xs"
                    theme={theme}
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
