/**
 * Renders all pages of a PDF into high-res images for continuous vertical document layout in Excalidraw
 */

export interface RenderedPdfPage {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

export async function renderAllPdfPages(
  file: File,
  targetWidth = 900,
  onProgress?: (current: number, total: number) => void
): Promise<RenderedPdfPage[]> {
  if (typeof window === "undefined") throw new Error("Client execution required");

  // Dynamically load PDF.js from CDN
  if (!(window as any).pdfjsLib) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
      script.onload = () => {
        (window as any).pdfjsLib.GlobalWorkerOptions.workerSrc =
          "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        resolve();
      };
      script.onerror = () =>
        reject(new Error("Unable to load PDF parser from CDN"));
      document.head.appendChild(script);
    });
  }

  const pdfjsLib = (window as any).pdfjsLib;
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const totalPages = pdf.numPages;

  const renderedPages: RenderedPdfPage[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    onProgress?.(pageNum, totalPages);
    const page = await pdf.getPage(pageNum);
    const unscaledViewport = page.getViewport({ scale: 1.0 });

    // Target crisp resolution: 900px wide (or 2x screen density)
    const scale = (targetWidth / unscaledViewport.width) * 1.5;
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");

    if (!ctx) throw new Error("Could not acquire 2D canvas context");

    // Draw solid white paper background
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
