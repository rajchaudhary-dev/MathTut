"use client";

import React, {
  useEffect,
  useState,
  useImperativeHandle,
  forwardRef,
  useRef,
  useCallback,
} from "react";
import dynamic from "next/dynamic";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import "@excalidraw/excalidraw/index.css";
import type { RenderedPdfPage, ThemeMode } from "@/types/tutor";

const Excalidraw = dynamic(
  () => import("@excalidraw/excalidraw").then((mod) => mod.Excalidraw),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-white text-slate-500">
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#6965db] border-t-transparent" />
          <p className="text-sm font-medium text-[#6b6b7b]">
            Initializing Math Whiteboard...
          </p>
        </div>
      </div>
    ),
  }
);

function createExcalidrawImageElement(params: {
  id: string;
  fileId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  strokeColor?: string;
  backgroundColor?: string;
}) {
  const now = Date.now();
  return {
    type: "image" as const,
    id: params.id,
    status: "saved" as const,
    fileId: params.fileId,
    x: params.x,
    y: params.y,
    width: params.width,
    height: params.height,
    angle: 0,
    strokeColor: params.strokeColor ?? "transparent",
    backgroundColor: params.backgroundColor ?? "transparent",
    fillStyle: "solid" as const,
    strokeWidth: 1,
    strokeStyle: "solid" as const,
    roughness: 0,
    opacity: 100,
    groupIds: [],
    frameId: null,
    roundness: null,
    seed: Math.floor(Math.random() * 100000),
    version: 1,
    versionNonce: Math.floor(Math.random() * 100000),
    isDeleted: false,
    boundElements: null,
    updated: now,
    link: null,
    locked: true,
    scale: [1, 1] as [number, number],
  };
}

export interface WhiteboardHandle {
  captureSnapshot: () => Promise<string>;
  clearCanvas: () => void;
  hasElements: () => boolean;
  insertImageOnCanvas: (dataUrl: string, mimeType?: string) => Promise<void>;
  importPdfDocument: (pages: RenderedPdfPage[]) => Promise<void>;
  recenterDocument: () => void;
  isDocumentLoaded: () => boolean;
}

interface WhiteboardProps {
  onCanvasReady?: () => void;
  onThemeChange?: (theme: ThemeMode) => void;
}

export const Whiteboard = forwardRef<WhiteboardHandle, WhiteboardProps>(
  ({ onCanvasReady, onThemeChange }, ref) => {
    const [excalidrawAPI, setExcalidrawAPI] =
      useState<ExcalidrawImperativeAPI | null>(null);
    const [exportToBlobFn, setExportToBlobFn] = useState<any>(null);
    const [getVisibleSceneBoundsFn, setGetVisibleSceneBoundsFn] =
      useState<any>(null);
    const [isMounted, setIsMounted] = useState(false);

    const containerRef = useRef<HTMLDivElement>(null);
    const docBoundsRef = useRef<{ width: number; height: number } | null>(null);
    const lastThemeRef = useRef<ThemeMode>("light");

    useEffect(() => {
      setIsMounted(true);
      import("@excalidraw/excalidraw").then((mod) => {
        setExportToBlobFn(() => mod.exportToBlob);
        setGetVisibleSceneBoundsFn(() => mod.getVisibleSceneBounds);
      });
    }, []);

    const alignDocumentToViewport = useCallback(
      (docWidth: number) => {
        if (!excalidrawAPI) return;
        const appState = excalidrawAPI.getAppState();
        const screenWidth = appState.width || window.innerWidth;
        const fitZoom = Math.min(
          1.2,
          Math.max(0.68, (screenWidth * 0.75) / docWidth)
        );
        const targetScrollX = screenWidth / (2 * fitZoom) - docWidth / 2;

        excalidrawAPI.updateScene({
          appState: {
            ...appState,
            scrollX: targetScrollX,
            scrollY: 24,
            zoom: { value: fitZoom as any },
          },
        });
      },
      [excalidrawAPI]
    );

    const snapToBounds = useCallback(() => {
      const doc = docBoundsRef.current;
      if (!doc || !excalidrawAPI) return;

      const appState = excalidrawAPI.getAppState();
      const screenWidth = appState.width || window.innerWidth;
      const screenHeight = appState.height || window.innerHeight;
      const z = appState.zoom.value || 1;
      const marginX = 80 / z;
      const marginY = 80 / z;

      let minScrollX: number;
      let maxScrollX: number;

      if (doc.width > screenWidth / z) {
        minScrollX = screenWidth / z - doc.width - marginX;
        maxScrollX = marginX;
      } else {
        const targetCenterScrollX = screenWidth / (2 * z) - doc.width / 2;
        minScrollX = targetCenterScrollX - marginX;
        maxScrollX = targetCenterScrollX + marginX;
      }

      const clampedX = Math.max(minScrollX, Math.min(maxScrollX, appState.scrollX));

      let minScrollY = 24;
      let maxScrollY = 24;
      if (doc.height > screenHeight / z) {
        minScrollY = screenHeight / z - doc.height - marginY;
        maxScrollY = marginY;
      }

      const clampedY = Math.max(minScrollY, Math.min(maxScrollY, appState.scrollY));
      const clampedZoom = Math.max(0.4, Math.min(3.5, z));

      const needsScrollClamp =
        Math.abs(appState.scrollX - clampedX) > 6 ||
        Math.abs(appState.scrollY - clampedY) > 6;
      const needsZoomClamp = Math.abs(z - clampedZoom) > 0.05;

      if (needsScrollClamp || needsZoomClamp) {
        excalidrawAPI.updateScene({
          appState: {
            ...appState,
            scrollX: clampedX,
            scrollY: clampedY,
            zoom: { value: clampedZoom as any },
          },
        });
      }
    }, [excalidrawAPI]);

    useEffect(() => {
      const handlePointerEnd = () => {
        if (docBoundsRef.current) {
          snapToBounds();
        }
      };

      window.addEventListener("pointerup", handlePointerEnd);
      window.addEventListener("touchend", handlePointerEnd);

      return () => {
        window.removeEventListener("pointerup", handlePointerEnd);
        window.removeEventListener("touchend", handlePointerEnd);
      };
    }, [snapToBounds]);

    useImperativeHandle(ref, () => ({
      recenterDocument: () => {
        const doc = docBoundsRef.current;
        if (!doc) return;
        alignDocumentToViewport(doc.width);
      },

      isDocumentLoaded: () => Boolean(docBoundsRef.current),

      captureSnapshot: async (): Promise<string> => {
        if (!excalidrawAPI) {
          throw new Error("Whiteboard canvas is not ready yet.");
        }

        const appState = excalidrawAPI.getAppState();
        const backgroundColor = appState.viewBackgroundColor || "#ffffff";

        // Viewport-exact DOM canvas compositing
        const wrapper = containerRef.current?.querySelector(
          ".excalidraw__canvas-wrapper"
        );
        if (wrapper) {
          const canvases = Array.from(wrapper.querySelectorAll("canvas"));
          const primaryCanvas = canvases[0];
          if (primaryCanvas && primaryCanvas.width > 0 && primaryCanvas.height > 0) {
            const offscreen = document.createElement("canvas");
            offscreen.width = primaryCanvas.width;
            offscreen.height = primaryCanvas.height;
            const ctx = offscreen.getContext("2d");

            if (ctx) {
              ctx.fillStyle = backgroundColor;
              ctx.fillRect(0, 0, offscreen.width, offscreen.height);
              for (const c of canvases) {
                ctx.drawImage(c, 0, 0);
              }
              return offscreen.toDataURL("image/png", 0.95);
            }
          }
        }

        // Fallback: visible bounds extraction
        const elements = excalidrawAPI.getSceneElements();
        const files = excalidrawAPI.getFiles();

        let visibleElements = elements;
        if (getVisibleSceneBoundsFn && appState.width && appState.height) {
          const [minX, minY, maxX, maxY] = getVisibleSceneBoundsFn(appState);
          const marginX = (maxX - minX) * 0.08;
          const marginY = (maxY - minY) * 0.08;
          const bounds = [
            minX - marginX,
            minY - marginY,
            maxX + marginX,
            maxY + marginY,
          ];

          visibleElements = elements.filter((el) => {
            if (el.isDeleted) return false;
            const elMinX = Math.min(el.x, el.x + el.width);
            const elMaxX = Math.max(el.x, el.x + el.width);
            const elMinY = Math.min(el.y, el.y + el.height);
            const elMaxY = Math.max(el.y, el.y + el.height);

            return (
              elMinX <= bounds[2] &&
              elMaxX >= bounds[0] &&
              elMinY <= bounds[3] &&
              elMaxY >= bounds[1]
            );
          });
        }

        if (exportToBlobFn) {
          const blob = await exportToBlobFn({
            elements: visibleElements.length > 0 ? visibleElements : elements,
            appState: {
              ...appState,
              exportWithDarkMode: false,
              exportBackground: true,
              exportPadding: 24,
              viewBackgroundColor: backgroundColor,
            },
            files,
            mimeType: "image/png",
            quality: 0.95,
          });

          return new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
        }

        throw new Error("Unable to capture canvas snapshot.");
      },

      insertImageOnCanvas: async (dataUrl: string, mimeType = "image/png") => {
        if (!excalidrawAPI) return;

        const fileId = `img_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const appState = excalidrawAPI.getAppState();
        const zoom = appState.zoom.value || 1;
        const centerX = -appState.scrollX + appState.width / (2 * zoom);
        const centerY = -appState.scrollY + appState.height / (2 * zoom);

        const img = new Image();
        img.src = dataUrl;
        await new Promise((res) => {
          img.onload = res;
        });

        const naturalW = img.naturalWidth || 600;
        const naturalH = img.naturalHeight || 800;
        const maxWidth = Math.min(naturalW, appState.width * 0.7);
        const scale = maxWidth / naturalW;
        const width = naturalW * scale;
        const height = naturalH * scale;

        const imageElement = createExcalidrawImageElement({
          id: `el_${Date.now()}`,
          fileId,
          x: centerX - width / 2,
          y: centerY - height / 2,
          width,
          height,
        });

        excalidrawAPI.addFiles([
          {
            id: fileId as any,
            dataURL: dataUrl as any,
            mimeType: mimeType as any,
            created: Date.now(),
            lastRetrieved: Date.now(),
          },
        ]);

        const currentElements = excalidrawAPI.getSceneElements();
        excalidrawAPI.updateScene({
          elements: [imageElement as any, ...currentElements],
        });
      },

      importPdfDocument: async (pages: RenderedPdfPage[]) => {
        if (!excalidrawAPI || pages.length === 0) return;

        const targetDocWidth = 900;
        const pageGap = 40;
        let accumulatedY = 24;

        const newFiles: any[] = [];
        const newElements: any[] = [];

        for (const p of pages) {
          const fileId = `pdf_page_${p.pageNumber}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
          newFiles.push({
            id: fileId,
            dataURL: p.dataUrl,
            mimeType: "image/png",
            created: Date.now(),
            lastRetrieved: Date.now(),
          });

          newElements.push(
            createExcalidrawImageElement({
              id: `el_page_${p.pageNumber}_${Date.now()}`,
              fileId,
              x: 0,
              y: accumulatedY,
              width: targetDocWidth,
              height: p.height,
              strokeColor: "#94a3b8",
              backgroundColor: "#ffffff",
            })
          );

          accumulatedY += p.height + pageGap;
        }

        docBoundsRef.current = {
          width: targetDocWidth,
          height: accumulatedY,
        };

        excalidrawAPI.addFiles(newFiles);

        const existing = excalidrawAPI.getSceneElements();
        const nonImageElements = existing.filter((el) => el.type !== "image");
        excalidrawAPI.updateScene({
          elements: [...newElements, ...nonImageElements],
          appState: {
            ...excalidrawAPI.getAppState(),
            viewBackgroundColor: "#f1f5f9",
          },
        });

        alignDocumentToViewport(targetDocWidth);
      },

      clearCanvas: () => {
        docBoundsRef.current = null;
        excalidrawAPI?.resetScene();
      },

      hasElements: () => {
        if (!excalidrawAPI) return false;
        const elements = excalidrawAPI.getSceneElements();
        return Boolean(elements && elements.length > 0);
      },
    }));

    if (!isMounted) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-white text-slate-500">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#6965db] border-t-transparent" />
        </div>
      );
    }

    return (
      <div
        ref={containerRef}
        className="relative h-full w-full overflow-hidden select-none"
      >
        <Excalidraw
          excalidrawAPI={(api) => {
            setExcalidrawAPI(api);
            onCanvasReady?.();
          }}
          onChange={(_elements, appState) => {
            const nextTheme: ThemeMode =
              appState.theme === "dark" ? "dark" : "light";
            if (nextTheme !== lastThemeRef.current) {
              lastThemeRef.current = nextTheme;
              onThemeChange?.(nextTheme);
            }
          }}
          initialData={{
            appState: {
              viewBackgroundColor: "#ffffff",
              currentItemStrokeColor: "#1e293b",
              currentItemFontFamily: 1,
              gridSize: 20,
            },
          }}
          UIOptions={{
            canvasActions: {
              changeViewBackgroundColor: true,
              clearCanvas: true,
              loadScene: false,
              saveToActiveFile: false,
              toggleTheme: true,
              saveAsImage: true,
            },
          }}
        />
      </div>
    );
  }
);

Whiteboard.displayName = "Whiteboard";
