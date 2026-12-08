import type { RenderedPdfPage } from "@/types/tutor";

const PDFJS_CDN_URL =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const PDFJS_WORKER_URL =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

async function loadPdfJs() {
  if (typeof window === "undefined") {
    throw new Error("Client execution required");
  }

  const win = window as unknown as { pdfjsLib?: any };
  if (win.pdfjsLib) {
    return win.pdfjsLib;
  }

  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = PDFJS_CDN_URL;
    script.onload = () => {
      win.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
      resolve();
    };
    script.onerror = () =>
      reject(new Error("Unable to load PDF parser from CDN"));
    document.head.appendChild(script);
  });

  return win.pdfjsLib;
}

export function readImageAsDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    return Promise.reject(
      new Error("Unsupported file format. Please upload a PDF or an Image.")
    );
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Renders all pages of a PDF into high-res PNG data URLs for continuous vertical layout.
 */
export async function renderAllPdfPages(
  file: File,
  targetWidth = 900,
  onProgress?: (current: number, total: number) => void
): Promise<RenderedPdfPage[]> {
  const pdfjsLib = await loadPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const totalPages = pdf.numPages;

  const renderedPages: RenderedPdfPage[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    onProgress?.(pageNum, totalPages);
    const page = await pdf.getPage(pageNum);
    const unscaledViewport = page.getViewport({ scale: 1.0 });

    const scale = (targetWidth / unscaledViewport.width) * 1.5;
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      throw new Error("Could not acquire 2D canvas context");
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;

    renderedPages.push({
      pageNumber: pageNum,
      dataUrl: canvas.toDataURL("image/png"),
      width: targetWidth,
      height: (unscaledViewport.height / unscaledViewport.width) * targetWidth,
    });
  }

  return renderedPages;
}
