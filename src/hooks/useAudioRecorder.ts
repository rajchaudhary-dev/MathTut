"use client";

import { useState, useRef, useEffect, useCallback } from "react";

interface UseAudioRecorderOptions {
  onLiveTranscript?: (text: string) => void;
  onRecordingComplete: (transcript: string | null) => void;
  onErrorNotice: (message: string) => void;
}

function getSupportedMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "audio/webm";
  if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
    return "audio/webm;codecs=opus";
  }
  if (MediaRecorder.isTypeSupported("audio/webm")) return "audio/webm";
  if (MediaRecorder.isTypeSupported("audio/mp4")) return "audio/mp4";
  return "audio/webm";
}

export function useAudioRecorder({
  onLiveTranscript,
  onRecordingComplete,
  onErrorNotice,
}: UseAudioRecorderOptions) {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<any>(null);
  const speechTranscriptRef = useRef<string>("");
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const cleanupMedia = useCallback(() => {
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
      } catch {
        // Ignore stop errors if already stopped
      }
      recognitionRef.current = null;
    }
    setIsRecording(false);
  }, []);

  useEffect(() => cleanupMedia, [cleanupMedia]);

  const startTimer = () => {
    timerIntervalRef.current = setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
  };

  const processFinishedAudio = async () => {
    const liveTranscript = speechTranscriptRef.current.trim();
    if (liveTranscript.length > 2) {
      onRecordingComplete(liveTranscript);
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
              setIsTranscribing(false);
              onRecordingComplete(transcript);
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

    onRecordingComplete(null);
  };

  const startRecording = async () => {
    speechTranscriptRef.current = "";
    audioChunksRef.current = [];
    setRecordingSeconds(0);

    // 1. Try starting browser SpeechRecognition for instant live transcript
    if (typeof window !== "undefined") {
      const win = window as unknown as {
        SpeechRecognition?: any;
        webkitSpeechRecognition?: any;
      };
      const SpeechRecognition =
        win.SpeechRecognition || win.webkitSpeechRecognition;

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
              onLiveTranscript?.(clean);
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
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          "Microphone is not supported in this browser or blocked over insecure HTTP."
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;

      const recorder = new MediaRecorder(stream, {
        mimeType: getSupportedMimeType(),
      });
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.start(250);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      startTimer();
    } catch (err) {
      console.warn("getUserMedia error:", err);
      cleanupMedia();

      if (recognitionRef.current) {
        setIsRecording(true);
        startTimer();
        return;
      }

      onErrorNotice(
        "Microphone blocked (requires HTTPS or local permission). Type your question directly!"
      );
    }
  };

  const stopRecording = async () => {
    const recorder = mediaRecorderRef.current;
    cleanupMedia();

    if (recorder && recorder.state !== "inactive") {
      recorder.onstop = () => {
        void processFinishedAudio();
      };
      try {
        recorder.stop();
      } catch {
        await processFinishedAudio();
      }
    } else {
      await processFinishedAudio();
    }
  };

  return {
    isRecording,
    isTranscribing,
    recordingSeconds,
    startRecording,
    stopRecording,
  };
}
