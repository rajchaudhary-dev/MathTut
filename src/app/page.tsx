"use client";

import React, { useRef, useState } from "react";
import { Whiteboard, WhiteboardHandle } from "@/components/Whiteboard";
import { SnapshotModal } from "@/components/SnapshotModal";
import { TutorDrawer, MathSolutionPayload } from "@/components/TutorDrawer";
import { MathDock } from "@/components/MathDock";
import { renderAllPdfPages } from "@/utils/pdfDocument";
import { processImportedFile } from "@/utils/fileImporter";
import { Loader2 } from "lucide-react";

export default function Home() {
  const whiteboardRef = useRef<WhiteboardHandle>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [activeQuestion, setActiveQuestion] = useState<string | null>(null);
  const [captureDuration, setCaptureDuration] = useState<number>(0);

  const [solution, setSolution] = useState<MathSolutionPayload | null>(null);
  const [solveError, setSolveError] = useState<string | null>(null);
  const [isSolving, setIsSolving] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSnapshotModalOpen, setIsSnapshotModalOpen] = useState(false);

  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [loadedDocName, setLoadedDocName] = useState<string | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  // Directly capture canvas snapshot and invoke Gemini Math Tutor model
  const handleSolveMath = async (question: string) => {
    if (!whiteboardRef.current) return;

    try {
      setIsSolving(true);
      setIsDrawerOpen(true);
      setSolution(null);
      setSolveError(null);
      setActiveQuestion(question);

      // 1. Capture exact viewport canvas snapshot
      const captureStart = performance.now();
      const base64Png = await whiteboardRef.current.captureSnapshot();
      const captureEnd = performance.now();
      const capDuration = Math.round(captureEnd - captureStart);

      setSnapshotUrl(base64Png);
      setCaptureDuration(capDuration);

      // 2. Call multimodal Gemini Math Tutor API directly (no middleman gate)
      const res = await fetch("/api/solve-math", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64Png,
          question,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Server responded with ${res.status}`);
      }

      const data: MathSolutionPayload = await res.json();
      setSolution(data);
    } catch (err: any) {
      console.error("Math Tutor error:", err);
      setSolveError(err.message || "Failed to process math problem");
    } finally {
      setIsSolving(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !whiteboardRef.current) return;

    try {
      setIsImporting(true);

      if (file.type === "application/pdf" || file.name.endsWith(".pdf")) {
        const pages = await renderAllPdfPages(
          file,
          900,
          (current, total) => setImportProgress({ current, total })
        );

        await whiteboardRef.current.importPdfDocument(pages);
        setLoadedDocName(file.name);
      } else {
        const dataUrl = await processImportedFile(file);
        await whiteboardRef.current.insertImageOnCanvas(dataUrl);
        setLoadedDocName(file.name);
      }
    } catch (err: any) {
      console.error("Error importing file:", err);
      alert(`Could not import file: ${err.message || err}`);
    } finally {
      setIsImporting(false);
      setImportProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <main
      className={`relative h-screen w-screen overflow-hidden font-sans transition-colors ${
        theme === "dark" ? "bg-[#121212]" : "bg-white"
      }`}
    >
      {/* Hidden File Input for PDF / Image Question Bank */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="application/pdf,image/png,image/jpeg,image/webp"
        className="hidden"
      />

      {/* Excalidraw Fullscreen Canvas */}
      <div className="absolute inset-0 z-0">
        <Whiteboard
          ref={whiteboardRef}
          onCanvasReady={() => setIsReady(true)}
          onThemeChange={setTheme}
        />
      </div>

      {/* Loading Overlay when rendering multi-page continuous PDF */}
      {isImporting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-700 bg-slate-900 px-6 py-5 shadow-2xl text-slate-100">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
            <div className="text-center">
              <p className="text-sm font-semibold">
                {importProgress
                  ? `Loading PDF Page ${importProgress.current} of ${importProgress.total}...`
                  : "Processing Document..."}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Building seamless vertical continuous document
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Sleek, 100% Responsive Bottom Dock (Push-to-Talk Mic, Text Query, Chips, PDF) */}
      <MathDock
        onSubmit={handleSolveMath}
        onImportClick={() => fileInputRef.current?.click()}
        onRecenterClick={() => whiteboardRef.current?.recenterDocument()}
        isDocumentLoaded={Boolean(loadedDocName)}
        loadedDocName={loadedDocName}
        isSolving={isSolving}
        disabled={!isReady}
        theme={theme}
      />

      {/* AI Tutor Slide-out HUD Drawer with KaTeX & TTS voice playback */}
      <TutorDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        solution={solution}
        isLoading={isSolving}
        errorMessage={solveError}
        onRetry={() => handleSolveMath(activeQuestion || "")}
        onViewSnapshot={() => setIsSnapshotModalOpen(true)}
        theme={theme}
      />

      {/* Viewport Canvas Snapshot Inspector Modal */}
      <SnapshotModal
        isOpen={isSnapshotModalOpen}
        onClose={() => setIsSnapshotModalOpen(false)}
        snapshotDataUrl={snapshotUrl}
        captureTimeMs={captureDuration}
        question={activeQuestion}
        theme={theme}
      />
    </main>
  );
}
