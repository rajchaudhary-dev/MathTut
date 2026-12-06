"use client";

import React from "react";
import {
  Camera,
  X,
  Copy,
  Download,
  MessageSquare,
  Clock,
} from "lucide-react";

interface SnapshotModalProps {
  isOpen: boolean;
  onClose: () => void;
  snapshotDataUrl: string | null;
  captureTimeMs?: number;
  question?: string | null;
  theme?: "light" | "dark";
}

export function SnapshotModal({
  isOpen,
  onClose,
  snapshotDataUrl,
  captureTimeMs,
  question,
  theme = "light",
}: SnapshotModalProps) {
  if (!isOpen || !snapshotDataUrl) return null;

  const isDark = theme === "dark";
  const dataSizeKb = Math.round((snapshotDataUrl.length * 3) / 4 / 1024);

  const handleCopyBase64 = () => {
    navigator.clipboard.writeText(snapshotDataUrl);
    alert("Base64 image string copied to clipboard!");
  };

  const handleDownload = () => {
    const a = document.createElement("a");
    a.href = snapshotDataUrl;
    a.download = `mathscribe-snapshot-${Date.now()}.png`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4">
      <div
        className={`relative flex max-h-[92vh] w-full max-w-2xl flex-col rounded-xl border overflow-hidden ${
          isDark
            ? "border-white/[0.08] bg-[#232329] text-[#e3e3e8] shadow-[0_8px_32px_rgba(0,0,0,0.5)]"
            : "border-black/[0.08] bg-white text-[#1b1b1f] shadow-[0_8px_32px_rgba(0,0,0,0.12)]"
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between border-b px-5 py-3.5 ${
            isDark ? "border-white/[0.08]" : "border-black/[0.06]"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                isDark
                  ? "bg-[#2e2d39] text-[#a8a5ff]"
                  : "bg-[#f1f0ff] text-[#5b57d1]"
              }`}
            >
              <Camera className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Canvas Snapshot</h2>
              <p
                className={`text-xs ${
                  isDark ? "text-[#9b9ba8]" : "text-[#6b6b7b]"
                }`}
              >
                Viewport image captured for analysis
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`rounded-lg p-1.5 transition ${
              isDark
                ? "text-[#9b9ba8] hover:bg-[#2e2d39] hover:text-[#e3e3e8]"
                : "text-[#6b6b7b] hover:bg-[#f1f0ff] hover:text-[#1b1b1f]"
            }`}
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Question Prompt Banner */}
        {question && (
          <div
            className={`border-b px-5 py-2.5 ${
              isDark
                ? "border-white/[0.08] bg-[#18181c]"
                : "border-black/[0.06] bg-[#f8f8fc]"
            }`}
          >
            <div className="flex items-center gap-2">
              <MessageSquare
                className={`h-3.5 w-3.5 shrink-0 ${
                  isDark ? "text-[#9b9ba8]" : "text-[#6b6b7b]"
                }`}
              />
              <span className="text-xs italic truncate">
                &ldquo;{question}&rdquo;
              </span>
            </div>
          </div>
        )}

        {/* Image Preview Container */}
        <div
          className={`flex-1 overflow-auto p-5 flex flex-col items-center justify-center ${
            isDark ? "bg-[#18181c]" : "bg-[#f5f5fa]"
          }`}
        >
          <div
            className={`relative max-h-[48vh] w-full overflow-hidden rounded-lg border bg-white flex items-center justify-center p-2 ${
              isDark ? "border-white/[0.08]" : "border-black/[0.08]"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={snapshotDataUrl}
              alt="Canvas Snapshot"
              className="max-h-[44vh] max-w-full object-contain rounded"
            />
          </div>

          {/* Factual metadata */}
          <div
            className={`mt-3 flex flex-wrap items-center justify-center gap-3 text-xs ${
              isDark ? "text-[#9b9ba8]" : "text-[#6b6b7b]"
            }`}
          >
            <span>Size: ~{dataSizeKb} KB</span>
            {captureTimeMs !== undefined && (
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" /> {captureTimeMs} ms
              </span>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className={`flex items-center justify-end gap-2 border-t px-5 py-3.5 ${
            isDark ? "border-white/[0.08]" : "border-black/[0.06]"
          }`}
        >
          <button
            onClick={handleCopyBase64}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
              isDark
                ? "bg-[#2e2d39] text-[#e3e3e8] hover:bg-[#3a3947]"
                : "bg-[#f1f0ff] text-[#1b1b1f] hover:bg-[#e0dfff]"
            }`}
          >
            <Copy className="h-3.5 w-3.5" /> Copy Base64
          </button>
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#6965db] hover:bg-[#5b57d1] px-3.5 py-2 text-xs font-medium text-white transition"
          >
            <Download className="h-3.5 w-3.5" /> Download PNG
          </button>
          <button
            onClick={onClose}
            className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
              isDark
                ? "border-white/[0.1] text-[#e3e3e8] hover:bg-[#2e2d39]"
                : "border-black/[0.1] text-[#1b1b1f] hover:bg-[#f5f5fa]"
            }`}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
