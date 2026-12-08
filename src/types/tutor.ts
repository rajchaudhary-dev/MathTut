export type ThemeMode = "light" | "dark";

export interface MathSolutionPayload {
  voiceSummary: string;
  mistakeFound: boolean;
  mistakeLocation?: string | null;
  hint: string;
  concept: string;
  stepByStepSolution: string;
  question?: string;
  durationMs?: number;
}

export interface RenderedPdfPage {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}
