import { NextRequest, NextResponse } from "next/server";
import { callGeminiFlashLite } from "@/lib/gemini";
import { safeParseGeminiJson } from "@/lib/json-repair";

const DEFAULT_USER_PROMPT =
  "Please check my mathematical working, diagnose any mistakes, and guide me on the next step.";

function buildSystemPrompt(userPrompt: string): string {
  return `You are an expert, supportive AI Math Tutor assisting a student on their digital tablet whiteboard.
The student has provided an image of their active canvas (which may contain a question paper/PDF document, handwritten work, diagrams, and handwritten pen ink) and asks: "${userPrompt}".

Carefully analyze the image:
1. IDENTIFY TARGET QUESTION: Look for any handwritten pen marks, ink circles, underlines, stars, checks, or arrows drawn by the student pointing to or circling a specific math problem on the document/worksheet. If marked or circled, focus directly on solving/checking that specific marked problem! If a question number is mentioned in the prompt (e.g. "Question 28" or "number 1"), solve that problem.
2. READ STUDENT STEPS: Read the student's handwritten mathematical steps in order if present.
3. DIAGNOSE MISTAKES: Check for any arithmetic slips, sign errors, algebraic mistakes, or conceptual misunderstandings. If there is a mistake, pinpoint the exact step where the mistake occurred.
4. PEDAGOGICAL GUIDANCE: Provide a clear hint and complete step-by-step derivation for the marked/requested problem.
5. JSON FORMATTING SAFETY: When writing LaTeX formulas inside JSON string values, ALWAYS double-escape all backslashes (use \\\\frac, \\\\int, \\\\sqrt, \\\\alpha, \\\\beta, \\\\theta, \\\\Gamma, etc.) so the JSON output is strictly valid.

Respond ONLY with valid JSON in this exact structure:
{
  "voiceSummary": "Warm, natural conversational explanation intended to be spoken aloud via TTS. Explain the math in spoken words without raw LaTeX markup (e.g. say 'to evaluate the double integral, first integrate x with respect to y' or 'the inner integral evaluates to e to the power x squared minus one').",
  "mistakeFound": boolean,
  "mistakeLocation": "Specific step or equation where the error occurred, or null if correct or if asking for solution",
  "hint": "Pedagogical nudge for what to write next. Use LaTeX $...$ or $$...$$ if formulas are included.",
  "concept": "The core theorem, property, or formula involved (formatted in LaTeX, e.g. $$\\int u dv = uv - \\int v du$$)",
  "stepByStepSolution": "Clean, complete mathematical derivation formatted using standard LaTeX equations. Rules: Enclose standalone display equations in double dollars ($$...$$) on their own lines. Enclose inline variables/expressions in single dollars ($...$). Ensure all dollar signs are strictly matched and closed without nesting."
}`;
}

export async function POST(req: NextRequest) {
  const startTime = Date.now();

  try {
    const { imageBase64, question } = await req.json();

    if (!imageBase64) {
      return NextResponse.json(
        { error: "No canvas snapshot provided." },
        { status: 400 }
      );
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/[a-z]+;base64,/, "");
    const userPrompt = question?.trim() || DEFAULT_USER_PROMPT;

    const rawText = await callGeminiFlashLite({
      parts: [
        { text: buildSystemPrompt(userPrompt) },
        {
          inlineData: {
            mimeType: "image/png",
            data: cleanBase64,
          },
        },
      ],
      temperature: 0.2,
      responseMimeType: "application/json",
    });

    const parsed = safeParseGeminiJson(rawText);

    return NextResponse.json({
      ...parsed,
      question: userPrompt,
      durationMs: Date.now() - startTime,
    });
  } catch (err: unknown) {
    console.error("Solve math error:", err);
    const message =
      err instanceof Error ? err.message : "Failed to process math problem";
    return NextResponse.json(
      {
        error: message,
        durationMs: Date.now() - startTime,
      },
      { status: 500 }
    );
  }
}
