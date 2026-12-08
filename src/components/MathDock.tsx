"use client";

import React, { useState, useRef } from "react";
import {
  Mic,
  Square,
  BookOpen,
  Focus,
  Loader2,
  X,
  AlertCircle,
  SlidersHorizontal,
  ChevronDown,
  ArrowUp,
  ListChecks,
  SearchCheck,
  Lightbulb,
  Sigma,
} from "lucide-react";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { getThemeStyles } from "@/lib/theme";
import type { ThemeMode } from "@/types/tutor";

const DEFAULT_MATH_PROMPT =
  "Please check my mathematical working, diagnose any mistakes, and guide me on the next step.";

const QUICK_PROMPTS = [
  {
    label: "Check steps",
    icon: ListChecks,
    prompt:
      "Check my mathematical steps, find any mistakes, and guide me on the next step.",
  },
  {
    label: "Find mistake",
    icon: SearchCheck,
    prompt:
      "Is there a mistake in my written steps? If so, which line and what is the error?",
  },
  {
    label: "Next hint",
    icon: Lightbulb,
    prompt:
      "Give me a pedagogical hint for what to write next without giving away the answer.",
  },
  {
    label: "Full steps",
    icon: Sigma,
    prompt: "Provide the complete step-by-step mathematical derivation.",
  },
] as const;

function formatSeconds(sec: number): string {
  const mins = Math.floor(sec / 60);
  const s = sec % 60;
  return `${mins}:${s < 10 ? "0" : ""}${s}`;
}

interface MathDockProps {
  onSubmit: (question: string) => void;
  onImportClick: () => void;
  onRecenterClick: () => void;
  isDocumentLoaded: boolean;
  loadedDocName?: string | null;
  isSolving: boolean;
  disabled?: boolean;
  theme?: ThemeMode;
}

export function MathDock({
  onSubmit,
  onImportClick,
  onRecenterClick,
  isDocumentLoaded,
  loadedDocName,
  isSolving,
  disabled = false,
  theme = "light",
}: MathDockProps) {
  const {
    isDark,
    islandClass,
    borderSubtle,
    mutedText,
    toolBtnClass,
    activeToolBtnClass,
    dividerClass,
  } = getThemeStyles(theme);

  const [queryText, setQueryText] = useState("");
  const [micNotice, setMicNotice] = useState<string | null>(null);
  const [showQuickMenu, setShowQuickMenu] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const queryTextRef = useRef(queryText);
  queryTextRef.current = queryText;

  const submitPrompt = (text: string) => {
    setShowQuickMenu(false);
    onSubmit(text.trim() || DEFAULT_MATH_PROMPT);
  };

  const {
    isRecording,
    isTranscribing,
    recordingSeconds,
    startRecording,
    stopRecording,
  } = useAudioRecorder({
    onLiveTranscript: (text) => setQueryText(text),
    onRecordingComplete: (transcript) => {
      if (transcript) {
        setQueryText(transcript);
        submitPrompt(transcript);
      } else {
        submitPrompt(queryTextRef.current);
      }
    },
    onErrorNotice: (msg) => {
      setMicNotice(msg);
      setTimeout(() => setMicNotice(null), 5000);
      inputRef.current?.focus();
    },
  });

  const handleMicToggle = () => {
    if (disabled || isSolving || isTranscribing) return;
    if (isRecording) {
      void stopRecording();
    } else {
      setMicNotice(null);
      setShowQuickMenu(false);
      void startRecording();
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isRecording) {
      void stopRecording();
      return;
    }
    submitPrompt(queryText);
  };

  const handleQuickPrompt = (prompt: string) => {
    setQueryText(prompt);
    submitPrompt(prompt);
  };

  if (isMinimized) {
    return (
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 font-sans select-none pointer-events-auto">
        <button
          onClick={() => setIsMinimized(false)}
          className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium transition active:scale-95 ${islandClass} ${
            isDark ? "hover:bg-[#2e2d39]" : "hover:bg-[#f8f8fc]"
          }`}
          title="Open AI Tutor dock"
        >
          <div
            className={`flex h-5 w-5 items-center justify-center rounded-md ${
              isDark
                ? "bg-[#2e2d39] text-[#a8a5ff]"
                : "bg-[#f1f0ff] text-[#5b57d1]"
            }`}
          >
            <Sigma className="h-3.5 w-3.5" strokeWidth={2} />
          </div>
          <span>Math Tutor</span>
          {isDocumentLoaded && loadedDocName && (
            <span
              className={`text-[11px] font-normal truncate max-w-[110px] ${
                isDark ? "text-[#a8a5ff]" : "text-[#6965db]"
              }`}
            >
              {loadedDocName}
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 w-[calc(100vw-24px)] max-w-xl font-sans select-none pointer-events-auto">
      {micNotice && (
        <div
          className={`mb-2 flex items-center justify-between rounded-xl px-3 py-2 text-xs ${islandClass} ${
            isDark ? "text-amber-300" : "text-amber-700"
          }`}
        >
          <div className="flex items-center gap-1.5 truncate">
            <AlertCircle
              className={`h-3.5 w-3.5 shrink-0 ${
                isDark ? "text-amber-400" : "text-amber-600"
              }`}
            />
            <span className="truncate">{micNotice}</span>
          </div>
          <button
            onClick={() => setMicNotice(null)}
            className={`ml-2 rounded-md p-0.5 transition ${toolBtnClass}`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {showQuickMenu && (
        <div className={`mb-2 rounded-xl p-1.5 animate-fade-in ${islandClass}`}>
          <div
            className={`flex items-center justify-between px-2 pb-1.5 mb-1 border-b text-[11px] font-medium ${borderSubtle} ${mutedText}`}
          >
            <span>Quick actions</span>
            <button
              onClick={() => setShowQuickMenu(false)}
              className={`rounded-md p-0.5 transition ${toolBtnClass}`}
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1">
            {QUICK_PROMPTS.map(({ label, icon: Icon, prompt }) => (
              <button
                key={label}
                onClick={() => handleQuickPrompt(prompt)}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${toolBtnClass}`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={`flex items-center gap-1 rounded-xl p-1 ${islandClass}`}>
        <button
          onClick={onImportClick}
          disabled={disabled || isSolving}
          className={`relative shrink-0 flex h-9 w-9 items-center justify-center rounded-lg transition active:scale-95 disabled:opacity-40 ${
            isDocumentLoaded ? activeToolBtnClass : toolBtnClass
          }`}
          title={
            isDocumentLoaded
              ? `Loaded: ${loadedDocName || "PDF"}. Click to import another.`
              : "Import PDF or Image"
          }
        >
          <BookOpen className="h-4 w-4" strokeWidth={1.75} />
          {isDocumentLoaded && (
            <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500" />
          )}
        </button>

        {isDocumentLoaded && (
          <button
            onClick={onRecenterClick}
            disabled={disabled || isSolving}
            className={`shrink-0 flex h-9 w-9 items-center justify-center rounded-lg transition active:scale-95 disabled:opacity-40 ${toolBtnClass}`}
            title="Recenter Document"
          >
            <Focus className="h-4 w-4" strokeWidth={1.75} />
          </button>
        )}

        <div className={`mx-0.5 h-5 w-px shrink-0 ${dividerClass}`} />

        <button
          type="button"
          onClick={handleMicToggle}
          disabled={disabled || isSolving || isTranscribing}
          className={`relative shrink-0 flex h-9 w-9 items-center justify-center rounded-lg transition active:scale-95 disabled:opacity-40 ${
            isRecording
              ? "bg-rose-500 text-white animate-pulse"
              : isTranscribing
              ? "bg-amber-500 text-white"
              : toolBtnClass
          }`}
          title={
            isRecording
              ? "Tap to Stop & Send Question"
              : "Tap Mic & Speak Question"
          }
        >
          {isTranscribing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : isRecording ? (
            <Square className="h-3.5 w-3.5 fill-white" />
          ) : (
            <Mic className="h-4 w-4" strokeWidth={1.75} />
          )}
        </button>

        <form
          onSubmit={handleFormSubmit}
          className="flex-1 flex items-center gap-1 min-w-0"
        >
          <div className="relative flex-1 flex items-center min-w-0">
            {isRecording ? (
              <div
                className={`flex-1 flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs ${
                  isDark
                    ? "bg-rose-950/40 border-rose-500/40 text-rose-200"
                    : "bg-rose-50 border-rose-200 text-rose-700"
                }`}
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
                </span>
                <span className="font-semibold text-[11px] shrink-0">
                  {formatSeconds(recordingSeconds)}
                </span>
                <span className="truncate italic text-[11px]">
                  {queryText || "Speak now, tap stop when done..."}
                </span>
              </div>
            ) : isTranscribing ? (
              <div
                className={`flex-1 flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs ${
                  isDark
                    ? "bg-amber-950/40 border-amber-500/40 text-amber-200"
                    : "bg-amber-50 border-amber-200 text-amber-700"
                }`}
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                <span className="text-[11px] truncate">
                  Transcribing with Gemini...
                </span>
              </div>
            ) : (
              <input
                ref={inputRef}
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Ask a math question or tap mic..."
                disabled={disabled || isSolving}
                className={`h-9 w-full rounded-lg px-2.5 pr-7 text-xs border border-transparent transition focus:outline-none disabled:opacity-40 ${
                  isDark
                    ? "bg-[#18181c] text-[#e3e3e8] placeholder-[#868696] focus:bg-[#121216] focus:border-[#6965db]/60"
                    : "bg-[#f5f5fa] text-[#1b1b1f] placeholder-[#8c8c9e] focus:bg-white focus:border-[#6965db]/40"
                }`}
              />
            )}

            {queryText && !isRecording && !isTranscribing && (
              <button
                type="button"
                onClick={() => setQueryText("")}
                className={`absolute right-2 rounded p-0.5 transition ${
                  isDark
                    ? "text-[#868696] hover:text-[#e3e3e8]"
                    : "text-[#8c8c9e] hover:text-[#1b1b1f]"
                }`}
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowQuickMenu(!showQuickMenu)}
            disabled={disabled || isSolving || isRecording}
            className={`shrink-0 flex h-9 w-9 items-center justify-center rounded-lg transition disabled:opacity-40 ${
              showQuickMenu ? activeToolBtnClass : toolBtnClass
            }`}
            title="Quick actions"
          >
            <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />
          </button>

          <button
            type="submit"
            disabled={disabled || isSolving || isTranscribing}
            className="shrink-0 flex h-9 items-center gap-1.5 rounded-lg bg-[#6965db] hover:bg-[#5b57d1] px-3 text-xs font-medium text-white transition active:scale-95 disabled:opacity-40"
            title="Check & solve"
          >
            {isSolving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <>
                <ArrowUp className="h-3.5 w-3.5" strokeWidth={2} />
                <span className="hidden sm:inline">Solve</span>
              </>
            )}
          </button>
        </form>

        <div className={`mx-0.5 h-5 w-px shrink-0 ${dividerClass}`} />

        <button
          type="button"
          onClick={() => setIsMinimized(true)}
          className={`shrink-0 flex h-9 w-8 items-center justify-center rounded-lg transition ${toolBtnClass}`}
          title="Minimize Dock"
        >
          <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
