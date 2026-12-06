"use client";

import React, { useState, useRef, useEffect } from "react";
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

interface MathDockProps {
  onSubmit: (question: string) => void;
  onImportClick: () => void;
  onRecenterClick: () => void;
  isDocumentLoaded: boolean;
  loadedDocName?: string | null;
  isSolving: boolean;
  disabled?: boolean;
  theme?: "light" | "dark";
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
  const isDark = theme === "dark";
  const [queryText, setQueryText] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [micNotice, setMicNotice] = useState<string | null>(null);
  const [showQuickMenu, setShowQuickMenu] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<any>(null);
  const speechTranscriptRef = useRef<string>("");
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Clean up media on unmount
  useEffect(() => {
    return () => {
      stopAllMedia();
    };
  }, []);

  const stopAllMedia = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((track) => track.stop());
      audioStreamRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsRecording(false);
  };

  const startRecording = async () => {
    setMicNotice(null);
    speechTranscriptRef.current = "";
    audioChunksRef.current = [];
    setRecordingSeconds(0);
    setShowQuickMenu(false);

    // 1. Try starting browser SpeechRecognition for instant live transcript
    if (typeof window !== "undefined") {
      const SpeechRecognition =
        (window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        try {
          const rec = new SpeechRecognition();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = "en-US";

          rec.onresult = (event: any) => {
            let combined = "";
            for (let i = 0; i < event.results.length; ++i) {
              combined += event.results[i][0].transcript + " ";
            }
            const clean = combined.trim();
            if (clean) {
              speechTranscriptRef.current = clean;
              setQueryText(clean);
            }
          };

          rec.onerror = (err: any) => {
            console.warn("SpeechRecognition event warning:", err.error);
          };

          rec.start();
          recognitionRef.current = rec;
        } catch (e) {
          console.warn("Could not start Web SpeechRecognition:", e);
        }
      }
    }

    // 2. Start MediaRecorder as guaranteed fallback
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          "Microphone is not supported in this browser or blocked over insecure HTTP."
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;

      let mimeType = "audio/webm";
      if (typeof MediaRecorder !== "undefined") {
        if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
          mimeType = "audio/webm;codecs=opus";
        } else if (MediaRecorder.isTypeSupported("audio/webm")) {
          mimeType = "audio/webm";
        } else if (MediaRecorder.isTypeSupported("audio/mp4")) {
          mimeType = "audio/mp4";
        }
      }

      const recorder = new MediaRecorder(stream, { mimeType });
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.start(250);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);

      timerIntervalRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.warn("getUserMedia error:", err);
      stopAllMedia();

      if (recognitionRef.current) {
        setIsRecording(true);
        timerIntervalRef.current = setInterval(() => {
          setRecordingSeconds((prev) => prev + 1);
        }, 1000);
        return;
      }

      setMicNotice(
        "Microphone blocked (requires HTTPS or local permission). Type your question directly!"
      );
      setTimeout(() => setMicNotice(null), 5000);
      inputRef.current?.focus();
    }
  };

  const stopRecordingAndSubmit = async () => {
    setIsRecording(false);
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        // ignore
      }
      recognitionRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.onstop = async () => {
        await processFinishedAudio();
      };
      try {
        recorder.stop();
      } catch (e) {
        await processFinishedAudio();
      }
    } else {
      await processFinishedAudio();
    }

    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
  };

  const processFinishedAudio = async () => {
    const liveTranscript = speechTranscriptRef.current.trim();
    if (liveTranscript.length > 2) {
      setQueryText(liveTranscript);
      handleSubmitWithText(liveTranscript);
      return;
    }

    if (audioChunksRef.current.length > 0) {
      setIsTranscribing(true);
      try {
        const mimeType = mediaRecorderRef.current?.mimeType || "audio/webm";
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });

        if (audioBlob.size > 800) {
          const formData = new FormData();
          formData.append("audio", audioBlob, "recording.webm");

          const res = await fetch("/api/transcribe", {
            method: "POST",
            body: formData,
          });

          if (res.ok) {
            const data = await res.json();
            const transcript = data.transcript?.trim() || "";
            if (transcript) {
              setQueryText(transcript);
              setIsTranscribing(false);
              handleSubmitWithText(transcript);
              return;
            }
          }
        }
      } catch (err) {
        console.warn("Audio transcription error:", err);
      } finally {
        setIsTranscribing(false);
      }
    }

    const defaultPrompt =
      queryText.trim() ||
      "Please check my mathematical working, diagnose any mistakes, and guide me on the next step.";
    handleSubmitWithText(defaultPrompt);
  };

  const handleMicToggle = () => {
    if (disabled || isSolving || isTranscribing) return;

    if (isRecording) {
      stopRecordingAndSubmit();
    } else {
      startRecording();
    }
  };

  const handleSubmitWithText = (text: string) => {
    setShowQuickMenu(false);
    const prompt =
      text.trim() ||
      "Please check my mathematical working, diagnose any mistakes, and guide me on the next step.";
    onSubmit(prompt);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isRecording) {
      stopRecordingAndSubmit();
      return;
    }
    handleSubmitWithText(queryText);
  };

  const handleQuickPrompt = (prompt: string) => {
    setQueryText(prompt);
    setShowQuickMenu(false);
    handleSubmitWithText(prompt);
  };

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const s = sec % 60;
    return `${mins}:${s < 10 ? "0" : ""}${s}`;
  };

  const islandClass = isDark
    ? "border border-white/[0.08] bg-[#232329] text-[#e3e3e8] shadow-[0_0_0_1px_rgba(255,255,255,0.05),0_4px_16px_rgba(0,0,0,0.45)]"
    : "border border-black/[0.06] bg-white text-[#1b1b1f] shadow-[0_0_0_1px_rgba(0,0,0,0.03),0_1px_4px_rgba(0,0,0,0.06),0_6px_16px_rgba(0,0,0,0.04)]";

  const toolBtnClass = isDark
    ? "text-[#e3e3e8] hover:bg-[#2e2d39]"
    : "text-[#1b1b1f] hover:bg-[#f1f0ff]";

  const activeToolBtnClass = isDark
    ? "bg-[#403e6a] text-[#a8a5ff]"
    : "bg-[#e0dfff] text-[#030064]";

  const dividerClass = isDark ? "bg-white/[0.1]" : "bg-[#e8e7f4]";

  // If minimized: show ultra-compact floating pill at the bottom center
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
      {/* Discreet Notice Toast */}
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

      {/* Floating Popover Quick Prompts Menu (Only visible when toggled) */}
      {showQuickMenu && (
        <div className={`mb-2 rounded-xl p-1.5 animate-fade-in ${islandClass}`}>
          <div
            className={`flex items-center justify-between px-2 pb-1.5 mb-1 border-b text-[11px] font-medium ${
              isDark
                ? "border-white/[0.08] text-[#9b9ba8]"
                : "border-black/[0.06] text-[#6b6b7b]"
            }`}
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
            <button
              onClick={() =>
                handleQuickPrompt(
                  "Check my mathematical steps, find any mistakes, and guide me on the next step."
                )
              }
              className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${toolBtnClass}`}
            >
              <ListChecks className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span className="truncate">Check steps</span>
            </button>

            <button
              onClick={() =>
                handleQuickPrompt(
                  "Is there a mistake in my written steps? If so, which line and what is the error?"
                )
              }
              className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${toolBtnClass}`}
            >
              <SearchCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span className="truncate">Find mistake</span>
            </button>

            <button
              onClick={() =>
                handleQuickPrompt(
                  "Give me a pedagogical hint for what to write next without giving away the answer."
                )
              }
              className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${toolBtnClass}`}
            >
              <Lightbulb className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span className="truncate">Next hint</span>
            </button>

            <button
              onClick={() =>
                handleQuickPrompt(
                  "Provide the complete step-by-step mathematical derivation."
                )
              }
              className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${toolBtnClass}`}
            >
              <Sigma className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span className="truncate">Full steps</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Single Minimal Bar matching Excalidraw's native Island toolbar */}
      <div className={`flex items-center gap-1 rounded-xl p-1 ${islandClass}`}>
        {/* PDF Import Button */}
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

        {/* Recenter Button (Appears only when document active) */}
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

        {/* Mic Button: Tap to Talk */}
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

        {/* Input Form: Live Transcript or Typed Text */}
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

          {/* Quick Prompts Popover Toggle Button */}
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

          {/* Submit Button */}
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

        {/* Minimize Button */}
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
