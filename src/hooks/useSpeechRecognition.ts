"use client";

import { useState, useEffect, useRef, useCallback } from "react";

interface SpeechRecognitionHookOptions {
  onTranscriptFinalized?: (finalTranscript: string) => void;
  lang?: string;
}

export function useSpeechRecognition({
  onTranscriptFinalized,
  lang = "en-US",
}: SpeechRecognitionHookOptions = {}) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [isSupported, setIsSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const latestTranscriptRef = useRef<string>("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition =
        (window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        setIsSupported(true);
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = lang;

        recognition.onstart = () => {
          setIsListening(true);
          setError(null);
        };

        recognition.onresult = (event: any) => {
          let currentInterim = "";
          let finalAccumulated = "";

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              finalAccumulated += event.results[i][0].transcript + " ";
            } else {
              currentInterim += event.results[i][0].transcript;
            }
          }

          if (finalAccumulated) {
            setTranscript((prev) => {
              const updated = (prev + " " + finalAccumulated).trim();
              latestTranscriptRef.current = updated;
              return updated;
            });
          }

          setInterimTranscript(currentInterim);
          latestTranscriptRef.current = (
            latestTranscriptRef.current +
            " " +
            currentInterim
          ).trim();

          // Reset silence timer: when user pauses talking for 1.4s, auto-trigger evaluation
          if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
          }
          silenceTimerRef.current = setTimeout(() => {
            const textToProcess = latestTranscriptRef.current;
            if (textToProcess && textToProcess.length > 2) {
              onTranscriptFinalized?.(textToProcess);
              setTranscript("");
              setInterimTranscript("");
              latestTranscriptRef.current = "";
            }
          }, 1400);
        };

        recognition.onerror = (event: any) => {
          console.warn("Speech recognition error:", event.error);
          if (event.error !== "no-speech") {
            setError(event.error);
          }
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = recognition;
      } else {
        setIsSupported(false);
      }
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {}
      }
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
      }
    };
  }, [lang, onTranscriptFinalized]);

  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    setError(null);
    setTranscript("");
    setInterimTranscript("");
    latestTranscriptRef.current = "";
    try {
      recognitionRef.current.start();
    } catch (err: any) {
      console.warn("Failed to start speech recognition:", err);
    }
  }, []);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    try {
      recognitionRef.current.stop();
    } catch (err) {}

    // Flush any pending transcript
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
    }
    const finalVal = latestTranscriptRef.current;
    if (finalVal && finalVal.length > 1) {
      onTranscriptFinalized?.(finalVal);
    }
    setTranscript("");
    setInterimTranscript("");
    latestTranscriptRef.current = "";
  }, [onTranscriptFinalized]);

  return {
    isListening,
    transcript,
    interimTranscript,
    isSupported,
    error,
    startListening,
    stopListening,
  };
}
