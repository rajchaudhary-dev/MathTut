"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Mic,
  Square,
  Sparkles,
  BookOpen,
  Focus,
  Loader2,
  X,
  AlertCircle,
  Zap,
  ChevronDown,
  Bot,
} from "lucide-react";

interface MathDockProps {
  onSubmit: (question: string) => void;
  onImportClick: () => void;
  onRecenterClick: () => void;
  isDocumentLoaded: boolean;
  loadedDocName?: string | null;
  isSolving: boolean;
  disabled?: boolean;
}

export function MathDock({
  onSubmit,
  onImportClick,
  onRecenterClick,
  isDocumentLoaded,
  loadedDocName,
  isSolving,
  disabled = false,
}: MathDockProps) {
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

  // If minimized: show ultra-compact floating pill at the bottom center
  if (isMinimized) {
    return (
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 font-sans select-none pointer-events-auto">
        <button
          onClick={() => setIsMinimized(false)}
          className="flex items-center gap-2 rounded-full border border-indigo-500/30 bg-slate-900/90 px-3.5 py-1.5 text-xs font-semibold text-slate-100 backdrop-blur-xl shadow-2xl transition hover:bg-slate-800 hover:border-indigo-500 active:scale-95"
          title="Open AI Tutor dock"
        >
          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-tr from-indigo-500 to-violet-500 text-white">
            <Sparkles className="h-3 w-3" />
          </div>
          <span>MathScribe AI</span>
          {isDocumentLoaded && loadedDocName && (
            <span className="text-[10px] text-indigo-400 font-normal truncate max-w-[100px]">
              {loadedDocName}
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-2.5 left-1/2 -translate-x-1/2 z-30 w-[calc(100vw-20px)] max-w-xl font-sans select-none pointer-events-auto">
      {/* Discreet Notice Toast */}
      {micNotice && (
        <div className="mb-1.5 flex items-center justify-between rounded-xl border border-amber-500/40 bg-slate-900/95 px-3 py-1.5 text-xs text-amber-300 backdrop-blur-md shadow-lg">
          <div className="flex items-center gap-1.5 truncate">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="truncate">{micNotice}</span>
          </div>
          <button
            onClick={() => setMicNotice(null)}
            className="ml-2 text-slate-400 hover:text-slate-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Floating Popover Quick Prompts Menu (Only visible when toggled) */}
      {showQuickMenu && (
        <div className="mb-2 rounded-2xl border border-slate-700/80 bg-slate-900/95 p-2 backdrop-blur-xl shadow-2xl animate-fade-in">
          <div className="flex items-center justify-between px-2 pb-1.5 border-b border-slate-800 text-[11px] font-semibold text-slate-400">
            <span>Quick Tutor Actions</span>
            <button
              onClick={() => setShowQuickMenu(false)}
              className="text-slate-500 hover:text-slate-200"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5 pt-1.5">
            <button
              onClick={() =>
                handleQuickPrompt(
                  "Check my mathematical steps, find any mistakes, and guide me on the next step."
                )
              }
              className="flex items-center gap-2 rounded-xl bg-slate-800/80 p-2 text-left text-xs text-slate-200 transition hover:bg-indigo-600/30 hover:text-white"
            >
              <Sparkles className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
              <div className="truncate">
                <p className="font-semibold text-[11px]">Check Steps</p>
                <p className="text-[10px] text-slate-400 truncate">
                  Diagnose handwritten work
                </p>
              </div>
            </button>

            <button
              onClick={() =>
                handleQuickPrompt(
                  "Is there a mistake in my written steps? If so, which line and what is the error?"
                )
              }
              className="flex items-center gap-2 rounded-xl bg-slate-800/80 p-2 text-left text-xs text-slate-200 transition hover:bg-rose-600/30 hover:text-white"
            >
              <span className="text-rose-400 font-bold shrink-0">🔍</span>
              <div className="truncate">
                <p className="font-semibold text-[11px]">Find Mistake</p>
                <p className="text-[10px] text-slate-400 truncate">
                  Pinpoint algebra/sign slip
                </p>
              </div>
            </button>

            <button
              onClick={() =>
                handleQuickPrompt(
                  "Give me a pedagogical hint for what to write next without giving away the answer."
                )
              }
              className="flex items-center gap-2 rounded-xl bg-slate-800/80 p-2 text-left text-xs text-slate-200 transition hover:bg-amber-600/30 hover:text-white"
            >
              <span className="text-amber-400 font-bold shrink-0">💡</span>
              <div className="truncate">
                <p className="font-semibold text-[11px]">Next Hint</p>
                <p className="text-[10px] text-slate-400 truncate">
                  Clue without full spoiler
                </p>
              </div>
            </button>

            <button
              onClick={() =>
                handleQuickPrompt(
                  "Provide the complete step-by-step mathematical derivation."
                )
              }
              className="flex items-center gap-2 rounded-xl bg-slate-800/80 p-2 text-left text-xs text-slate-200 transition hover:bg-emerald-600/30 hover:text-white"
            >
              <span className="text-emerald-400 font-bold shrink-0">📐</span>
              <div className="truncate">
                <p className="font-semibold text-[11px]">Full Steps</p>
                <p className="text-[10px] text-slate-400 truncate">
                  Complete LaTeX derivation
                </p>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Main Single Minimal Bar (Height ~44px, Zero Screen Clutter) */}
      <div className="flex items-center gap-1.5 rounded-2xl border border-slate-700/70 bg-slate-900/90 p-1.5 backdrop-blur-xl shadow-2xl text-slate-100">
        {/* PDF Import Button (Compact) */}
        <button
          onClick={onImportClick}
          disabled={disabled || isSolving}
          className="relative shrink-0 flex h-8 w-8 items-center justify-center rounded-xl bg-slate-800/80 text-slate-300 transition hover:bg-slate-700 hover:text-white active:scale-95 disabled:opacity-50"
          title={
            isDocumentLoaded
              ? `Loaded: ${loadedDocName || "PDF"}. Click to import another.`
              : "Import PDF or Image"
          }
        >
          <BookOpen className="h-4 w-4 text-indigo-400" />
          {isDocumentLoaded && (
            <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-emerald-400" />
          )}
        </button>

        {/* Recenter Button (Appears only when document active) */}
        {isDocumentLoaded && (
          <button
            onClick={onRecenterClick}
            disabled={disabled || isSolving}
            className="shrink-0 flex h-8 w-8 items-center justify-center rounded-xl bg-slate-800/80 text-slate-300 transition hover:bg-slate-700 hover:text-white active:scale-95"
            title="Recenter Document"
          >
            <Focus className="h-4 w-4 text-indigo-400" />
          </button>
        )}

        {/* Mic Button: Tap to Talk */}
        <button
          type="button"
          onClick={handleMicToggle}
          disabled={disabled || isSolving || isTranscribing}
          className={`relative shrink-0 flex h-8 w-8 items-center justify-center rounded-xl font-bold transition shadow-md active:scale-95 disabled:opacity-50 ${
            isRecording
              ? "bg-rose-600 text-white shadow-rose-600/40 animate-pulse ring-2 ring-rose-400"
              : isTranscribing
              ? "bg-amber-600 text-white"
              : "bg-indigo-600 text-white hover:bg-indigo-500 shadow-indigo-600/30"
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
            <Square className="h-3 w-3 fill-white" />
          ) : (
            <Mic className="h-4 w-4" />
          )}
        </button>

        {/* Input Form: Live Transcript or Typed Text */}
        <form
          onSubmit={handleFormSubmit}
          className="flex-1 flex items-center min-w-0"
        >
          <div className="relative flex-1 flex items-center">
            {isRecording ? (
              <div className="flex-1 flex items-center gap-1.5 rounded-xl bg-rose-950/40 border border-rose-500/40 px-2.5 py-1 text-xs text-rose-200">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
                </span>
                <span className="font-semibold text-rose-300 text-[11px]">
                  {formatSeconds(recordingSeconds)}
                </span>
                <span className="truncate italic text-rose-100 text-[11px]">
                  {queryText || "Speak now, tap stop when done..."}
                </span>
              </div>
            ) : isTranscribing ? (
              <div className="flex-1 flex items-center gap-1.5 rounded-xl bg-amber-950/40 border border-amber-500/40 px-2.5 py-1 text-xs text-amber-200">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
                <span className="text-[11px]">Transcribing with Gemini...</span>
              </div>
            ) : (
              <input
                ref={inputRef}
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Ask question or tap Mic..."
                disabled={disabled || isSolving}
                className="w-full rounded-xl bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-400 border border-slate-700/80 focus:outline-none focus:border-indigo-500 disabled:opacity-50"
              />
            )}

            {queryText && !isRecording && !isTranscribing && (
              <button
                type="button"
                onClick={() => setQueryText("")}
                className="absolute right-2 text-slate-400 hover:text-slate-200"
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
            className={`ml-1 shrink-0 flex h-8 w-8 items-center justify-center rounded-xl transition ${
              showQuickMenu
                ? "bg-indigo-600 text-white"
                : "bg-slate-800/80 text-amber-400 hover:bg-slate-700 hover:text-amber-300"
            }`}
            title="Quick Tutor Prompts"
          >
            <Zap className="h-3.5 w-3.5" />
          </button>

          {/* Ask AI Submit Button */}
          <button
            type="submit"
            disabled={disabled || isSolving || isTranscribing}
            className="ml-1 shrink-0 flex items-center gap-1 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 px-3 py-1.5 text-xs font-semibold text-white shadow-md shadow-indigo-600/30 transition active:scale-95 disabled:opacity-50"
            title="Ask AI Math Tutor"
          >
            {isSolving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Ask AI</span>
              </>
            )}
          </button>
        </form>

        {/* Minimize Button */}
        <button
          type="button"
          onClick={() => setIsMinimized(true)}
          className="shrink-0 flex h-8 w-6 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition"
          title="Minimize Dock"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
