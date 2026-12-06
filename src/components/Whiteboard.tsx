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
import type {
  ExcalidrawImperativeAPI,
  AppState,
  BinaryFiles,
} from "@excalidraw/excalidraw/types";
import "@excalidraw/excalidraw/index.css";
import type { RenderedPdfPage } from "@/utils/pdfDocument";

// Dynamically import Excalidraw to ensure client-only execution
const Excalidraw = dynamic(
  () => import("@excalidraw/excalidraw").then((mod) => mod.Excalidraw),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-white text-slate-500">
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#6965db] border-t-transparent" />
          <p className="text-sm font-medium text-[#6b6b7b]">Initializing Math Whiteboard...</p>
        </div>
      </div>
    ),
  }
);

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
  onThemeChange?: (theme: "light" | "dark") => void;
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
    const lastThemeRef = useRef<"light" | "dark">("light");

    useEffect(() => {
      setIsMounted(true);
      // Load Excalidraw helpers dynamically
      import("@excalidraw/excalidraw").then((mod) => {
        setExportToBlobFn(() => mod.exportToBlob);
        setGetVisibleSceneBoundsFn(() => mod.getVisibleSceneBounds);
      });
    }, []);

    // Smooth elastic snap-back when touch/drag ends
    // NEVER fights during active touchmove, eliminating all flicker and gesture lockups!
    // Now fully supports zoomed-in left/right margin panning on tablets & phones!
    const snapToBounds = useCallback(() => {
      const doc = docBoundsRef.current;
      if (!doc || !excalidrawAPI) return;

      const appState = excalidrawAPI.getAppState();
      const screenWidth = appState.width || window.innerWidth;
      const screenHeight = appState.height || window.innerHeight;
      const z = appState.zoom.value || 1;

      // Comfortable margin in scene coordinates (80px on screen)
      const marginX = 80 / z;
      const marginY = 80 / z;

      // 1. Horizontal bounds:
      // When zoomed in, allow full panning between the left and right sides of the PDF!
      let minScrollX: number;
      let maxScrollX: number;

      if (doc.width > screenWidth / z) {
        // Zoomed in: right edge on right of screen
        minScrollX = screenWidth / z - doc.width - marginX;
        // left edge on left of screen
        maxScrollX = marginX;
      } else {
        // Zoomed out: keep centered with comfortable margin
        const targetCenterScrollX = screenWidth / (2 * z) - doc.width / 2;
        minScrollX = targetCenterScrollX - marginX;
        maxScrollX = targetCenterScrollX + marginX;
      }

      const clampedX = Math.max(
        minScrollX,
        Math.min(maxScrollX, appState.scrollX)
      );

      // 2. Vertical bounds: clamp between top of page 1 and end of last page
      let minScrollY: number;
      let maxScrollY: number;

      if (doc.height > screenHeight / z) {
        minScrollY = screenHeight / z - doc.height - marginY;
        maxScrollY = marginY;
      } else {
        minScrollY = 24;
        maxScrollY = 24;
      }

      const clampedY = Math.max(minScrollY, Math.min(maxScrollY, appState.scrollY));

      // 3. Zoom bounds: allow close-up math writing and wide overview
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

    // Attach native window pointerup / touchend listeners for snap-back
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
        if (!doc || !excalidrawAPI) return;

        const appState = excalidrawAPI.getAppState();
        const screenWidth = appState.width || window.innerWidth;
        const fitZoom = Math.min(
          1.2,
          Math.max(0.68, (screenWidth * 0.75) / doc.width)
        );

        const sceneCenterX = doc.width / 2;
        const targetScrollX = screenWidth / (2 * fitZoom) - sceneCenterX;

        excalidrawAPI.updateScene({
          appState: {
            ...appState,
            scrollX: targetScrollX,
            scrollY: 24,
            zoom: { value: fitZoom as any },
          },
        });
      },

      isDocumentLoaded: () => Boolean(docBoundsRef.current),

      captureSnapshot: async (): Promise<string> => {
        if (!excalidrawAPI) {
          throw new Error("Whiteboard canvas is not ready yet.");
        }

        const appState = excalidrawAPI.getAppState();
        const backgroundColor = appState.viewBackgroundColor || "#ffffff";

        // Viewport-Exact DOM Canvas Compositing
        if (containerRef.current) {
          const wrapper = containerRef.current.querySelector(
            ".excalidraw__canvas-wrapper"
          );
          if (wrapper) {
            const canvases = Array.from(
              wrapper.querySelectorAll("canvas")
            ) as HTMLCanvasElement[];

            if (canvases.length > 0) {
              const primaryCanvas = canvases[0];
              const width = primaryCanvas.width;
              const height = primaryCanvas.height;

              if (width > 0 && height > 0) {
                const offscreen = document.createElement("canvas");
                offscreen.width = width;
                offscreen.height = height;
                const ctx = offscreen.getContext("2d");

                if (ctx) {
                  // Fill solid background
                  ctx.fillStyle = backgroundColor;
                  ctx.fillRect(0, 0, width, height);

                  // Composite visible scene canvases (PDF + handwritten ink)
                  for (const c of canvases) {
                    ctx.drawImage(c, 0, 0);
                  }

                  return offscreen.toDataURL("image/png", 0.95);
                }
              }
            }
          }
        }

        // Fallback: Visible bounds extraction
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
            reader.onloadend = () => {
              resolve(reader.result as string);
            };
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

        const maxWidth = Math.min(img.naturalWidth || 600, appState.width * 0.7);
        const scale = maxWidth / (img.naturalWidth || 600);
        const width = (img.naturalWidth || 600) * scale;
        const height = (img.naturalHeight || 800) * scale;

        const imageElement: any = {
          type: "image",
          id: `el_${Date.now()}`,
          status: "saved",
          fileId,
          x: centerX - width / 2,
          y: centerY - height / 2,
          width,
          height,
          angle: 0,
          strokeColor: "transparent",
          backgroundColor: "transparent",
          fillStyle: "solid",
          strokeWidth: 1,
          strokeStyle: "solid",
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
          updated: Date.now(),
          link: null,
          locked: true,
          scale: [1, 1],
        };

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
          elements: [imageElement, ...currentElements],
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

          const pageElement: any = {
            type: "image",
            id: `el_page_${p.pageNumber}_${Date.now()}`,
            status: "saved",
            fileId,
            x: 0,
            y: accumulatedY,
            width: targetDocWidth,
            height: p.height,
            angle: 0,
            strokeColor: "#94a3b8",
            backgroundColor: "#ffffff",
            fillStyle: "solid",
            strokeWidth: 1,
            strokeStyle: "solid",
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
            updated: Date.now(),
            link: null,
            locked: true,
            scale: [1, 1],
          };

          newElements.push(pageElement);
          accumulatedY += p.height + pageGap;
        }

        // Set document boundaries to constrain infinite scrolling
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
            viewBackgroundColor: "#f1f5f9", // Cool desk mat background so white paper pages stand out
          },
        });

        // Compute optimal zoom and viewport alignment
        const appState = excalidrawAPI.getAppState();
        const screenWidth = appState.width || window.innerWidth;
        const fitZoom = Math.min(
          1.2,
          Math.max(0.68, (screenWidth * 0.75) / targetDocWidth)
        );

        const sceneCenterX = targetDocWidth / 2;
        const targetScrollX = screenWidth / (2 * fitZoom) - sceneCenterX;

        excalidrawAPI.updateScene({
          appState: {
            ...appState,
            scrollX: targetScrollX,
            scrollY: 24, // Start right at the top
            zoom: { value: fitZoom as any },
          },
        });
      },

      clearCanvas: () => {
        docBoundsRef.current = null;
        if (excalidrawAPI) {
          excalidrawAPI.resetScene();
        }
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
            const nextTheme = appState.theme === "dark" ? "dark" : "light";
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
