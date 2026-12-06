"use client";

import React from "react";
import {
  Camera,
  X,
  CheckCircle,
  Copy,
  Download,
  Sparkles,
  MessageSquare,
  Clock,
} from "lucide-react";

interface SnapshotModalProps {
  isOpen: boolean;
  onClose: () => void;
  snapshotDataUrl: string | null;
  captureTimeMs?: number;
  question?: string | null;
}

export function SnapshotModal({
  isOpen,
  onClose,
  snapshotDataUrl,
  captureTimeMs,
  question,
}: SnapshotModalProps) {
  if (!isOpen || !snapshotDataUrl) return null;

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="relative flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl text-slate-100 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400">
              <Camera className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Active Viewport Snapshot</h2>
              <p className="text-xs text-slate-400">
                Exact canvas image sent to Gemini Vision
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Question Prompt Banner */}
        {question && (
          <div className="border-b border-slate-800 bg-indigo-950/20 px-6 py-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-indigo-400 shrink-0" />
              <span className="text-xs font-medium text-slate-200 italic">
                &ldquo;{question}&rdquo;
              </span>
            </div>
          </div>
        )}

        {/* Image Preview Container */}
        <div className="flex-1 overflow-auto p-6 flex flex-col items-center justify-center bg-slate-950/80">
          <div className="relative max-h-[48vh] w-full overflow-hidden rounded-xl border border-slate-800 bg-white shadow-inner flex items-center justify-center p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={snapshotDataUrl}
              alt="Canvas Snapshot"
              className="max-h-[44vh] max-w-full object-contain rounded"
            />
          </div>

          {/* Metadata badges */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 text-xs text-slate-300">
            <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-emerald-400 border border-emerald-500/20">
              <CheckCircle className="h-3.5 w-3.5" /> High-Res Viewport Composited
            </span>
            <span className="rounded-full bg-slate-800 px-3 py-1 border border-slate-700">
              Size: ~{dataSizeKb} KB
            </span>
            {captureTimeMs !== undefined && (
              <span className="flex items-center gap-1 rounded-full bg-slate-800 px-3 py-1 border border-slate-700">
                <Clock className="h-3 w-3 text-slate-400" /> {captureTimeMs} ms
              </span>
            )}
            <span className="rounded-full bg-indigo-500/10 px-3 py-1 text-indigo-300 border border-indigo-500/20">
              Multimodal Vision Engine
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-800 px-6 py-4 bg-slate-900">
          <button
            onClick={handleCopyBase64}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 transition"
          >
            <Copy className="h-4 w-4" /> Copy Base64
          </button>
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 transition shadow-lg shadow-indigo-600/20"
          >
            <Download className="h-4 w-4" /> Download PNG
          </button>
          <button
            onClick={onClose}
            className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
