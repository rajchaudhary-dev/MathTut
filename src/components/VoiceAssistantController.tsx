"use client";

import React, { useState, useEffect } from "react";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import {
  Mic,
  MicOff,
  Sparkles,
  Volume2,
  Brain,
  MessageSquare,
  AlertCircle,
  Radio,
  Send,
  Keyboard,
} from "lucide-react";

export type AssistantState =
  | "idle"
  | "listening"
  | "evaluating"
  | "chatter_ignored"
  | "question_detected";

export interface IntentDecisionPayload {
  transcript: string;
  intent: "HINT" | "STEP_CHECK" | "THEORY" | "FULL_SOLUTION" | "NONE";
  reason: string;
  durationMs: number;
  engine: string;
}

interface VoiceAssistantControllerProps {
  onQuestionDetected: (decision: IntentDecisionPayload) => Promise<void>;
  isProcessing?: boolean;
}

export function VoiceAssistantController({
  onQuestionDetected,
  isProcessing = false,
}: VoiceAssistantControllerProps) {
  const [assistantState, setAssistantState] = useState<AssistantState>("idle");
  const [statusMessage, setStatusMessage] = useState<string>("Ready for voice");
  const [lastTranscript, setLastTranscript] = useState<string>("");
  const [decisionDetails, setDecisionDetails] =
    useState<IntentDecisionPayload | null>(null);

  // Manual text prompt modal / input for testing without mic
  const [showTextInput, setShowTextInput] = useState<boolean>(false);
  const [textInputValue, setTextInputValue] = useState<string>("");

  const evaluateTranscript = async (text: string) => {
    if (!text || text.trim().length === 0) return;

    setLastTranscript(text);
    setAssistantState("evaluating");
    setStatusMessage("Decision Model evaluating speech...");

    try {
      const res = await fetch("/api/intent-gate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: text }),
      });

      const data = await res.json();

      if (data.isQuestion) {
        // Valid Math Question Detected!
        setAssistantState("question_detected");
        setStatusMessage(`Question Detected (${data.intent})`);
        setDecisionDetails(data);

        // Notify parent to capture snapshot!
        await onQuestionDetected({
          transcript: text,
          intent: data.intent,
          reason: data.reason,
          durationMs: data.durationMs,
          engine: data.engine || "Gemini Flash",
        });

        setTimeout(() => {
          setAssistantState("idle");
          setStatusMessage("Ready for voice");
        }, 3000);
      } else {
        // Ambient Chatter / Muttering Ignored - NO SNAPSHOT
        setAssistantState("chatter_ignored");
        setStatusMessage(
          data.reason ? `Ignored: ${data.reason}` : "Muttering / Chatter ignored"
        );

        setTimeout(() => {
          setAssistantState("idle");
          setStatusMessage("Ready for voice");
        }, 2500);
      }
    } catch (err: any) {
      console.error("Evaluation error:", err);
      setAssistantState("idle");
      setStatusMessage("Error evaluating speech");
    }
  };

  const {
    isListening,
    transcript,
    interimTranscript,
    isSupported,
    error,
    startListening,
    stopListening,
  } = useSpeechRecognition({
    onTranscriptFinalized: (finalText) => {
      evaluateTranscript(finalText);
    },
  });

  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      setAssistantState("listening");
      setStatusMessage("Listening... Speak your math question");
      startListening();
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInputValue.trim()) return;
    const query = textInputValue.trim();
    setTextInputValue("");
    setShowTextInput(false);
    evaluateTranscript(query);
  };

  return (
    <div className="fixed top-4 right-4 z-30 flex flex-col items-end gap-2 font-sans select-none pointer-events-auto">
      {/* Floating Assistant Status Pill */}
      <div className="flex items-center gap-2.5 rounded-2xl border border-slate-700/70 bg-slate-900/90 p-2 pl-3 backdrop-blur-md shadow-2xl text-slate-100">
        {/* Status Indicator Badge */}
        <div className="flex items-center gap-2 text-xs">
          {assistantState === "listening" ? (
            <span className="flex items-center gap-1.5 font-medium text-sky-400">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-500" />
              </span>
              Listening...
            </span>
          ) : assistantState === "evaluating" ? (
            <span className="flex items-center gap-1.5 font-medium text-amber-400">
              <Brain className="h-3.5 w-3.5 animate-pulse" />
              Decision Gate...
            </span>
          ) : assistantState === "question_detected" ? (
            <span className="flex items-center gap-1.5 font-semibold text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" />
              Question Confirmed!
            </span>
          ) : assistantState === "chatter_ignored" ? (
            <span className="flex items-center gap-1.5 font-medium text-slate-400">
              <MicOff className="h-3.5 w-3.5 text-slate-500" />
              Chatter Ignored
            </span>
          ) : (
            <span className="flex items-center gap-1.5 font-medium text-slate-300">
              <Radio className="h-3.5 w-3.5 text-indigo-400" />
              Voice Tutor Active
            </span>
          )}
        </div>

        <div className="h-4 w-[1px] bg-slate-800" />

        {/* Text Input Toggle (Testing without mic) */}
        <button
          onClick={() => setShowTextInput(!showTextInput)}
          className={`rounded-xl p-2 transition ${
            showTextInput
              ? "bg-slate-700 text-white"
              : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          }`}
          title="Type question text (Testing)"
        >
          <Keyboard className="h-4 w-4" />
        </button>

        {/* Main Mic Button */}
        <button
          onClick={toggleListening}
          className={`relative flex h-10 w-10 items-center justify-center rounded-xl font-bold transition shadow-lg ${
            isListening
              ? "bg-rose-600 text-white shadow-rose-600/40 animate-pulse"
              : "bg-indigo-600 text-white hover:bg-indigo-500 shadow-indigo-600/30 active:scale-95"
          }`}
          title={isListening ? "Stop Listening" : "Push to Speak / Hands-free"}
        >
          {isListening ? (
            <MicOff className="h-5 w-5" />
          ) : (
            <Mic className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Live Speech Wave / Transcript Bubble */}
      {(isListening || assistantState === "evaluating") && (
        <div className="flex flex-col items-end gap-1 max-w-sm">
          <div className="rounded-2xl border border-sky-500/30 bg-slate-900/95 px-4 py-2.5 backdrop-blur-md shadow-xl text-xs text-slate-200">
            <div className="flex items-center gap-2 mb-1 text-[10px] uppercase font-bold tracking-wider text-sky-400">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-ping" />
              Live Speech Transcript
            </div>
            <p className="italic text-slate-300">
              {transcript || interimTranscript || "Listening for speech..."}
            </p>
          </div>
        </div>
      )}

      {/* Chatter Ignored Toast */}
      {assistantState === "chatter_ignored" && (
        <div className="rounded-xl border border-slate-700 bg-slate-900/95 px-3 py-1.5 backdrop-blur-md shadow-lg text-xs text-slate-400 max-w-xs text-right animate-fade-in">
          <p className="text-[11px] font-semibold text-slate-300">
            Ambient chatter / thinking aloud
          </p>
          <p className="text-[10px] text-slate-500 truncate">{statusMessage}</p>
        </div>
      )}

      {/* Manual Text Query Form (For testing without microphone) */}
      {showTextInput && (
        <form
          onSubmit={handleManualSubmit}
          className="flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/95 p-2 backdrop-blur-md shadow-2xl w-80"
        >
          <input
            type="text"
            value={textInputValue}
            onChange={(e) => setTextInputValue(e.target.value)}
            placeholder="e.g. Is my third step right?"
            className="flex-1 rounded-xl bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 border border-slate-800 focus:outline-none focus:border-indigo-500"
            autoFocus
          />
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 p-2 text-white hover:bg-indigo-500 transition"
            title="Evaluate Question"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      )}
    </div>
  );
}
