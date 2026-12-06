import { NextRequest, NextResponse } from "next/server";

function repairJsonString(str: string): string {
  let inString = false;
  let result = "";

  for (let i = 0; i < str.length; i++) {
    const char = str[i];

    if (!inString) {
      if (char === '"') {
        inString = true;
      }
      result += char;
    } else {
      // Inside string literal
      if (char === "\\") {
        const next = str[i + 1];
        if (next === '"') {
          // Escaped quote: keep as \"
          result += '\\"';
          i++;
        } else if (next === "\\") {
          // Already escaped backslash: keep as \\
          result += "\\\\";
          i++;
        } else if (
          next === "n" &&
          (str[i + 2] === " " ||
            str[i + 2] === '"' ||
            str[i + 2] === "\\" ||
            str[i + 2] === undefined)
        ) {
          // Genuine JSON newline escape \n
          result += "\\n";
          i++;
        } else if (
          next === "t" &&
          (str[i + 2] === " " || str[i + 2] === '"' || str[i + 2] === "\\")
        ) {
          // Genuine JSON tab escape \t
          result += "\\t";
          i++;
        } else if (
          next === "u" &&
          /^[0-9a-fA-F]{4}/.test(str.slice(i + 2, i + 6))
        ) {
          // Valid unicode escape \uXXXX
          result += "\\u";
          i++;
        } else {
          // LaTeX backslash (e.g. \int, \frac, \beta, \theta, \alpha, \sum, etc.)
          // Double-escape it so JSON.parse sees a literal backslash!
          result += "\\\\";
        }
      } else if (char === '"') {
        inString = false;
        result += char;
      } else if (char === "\n") {
        // Raw newline inside string -> convert to escaped \n
        result += "\\n";
      } else if (char === "\r") {
        // Raw carriage return -> ignore
      } else if (char === "\t") {
        // Raw tab inside string -> convert to \t
        result += "\\t";
      } else {
        result += char;
      }
    }
  }

  // Remove any trailing commas before closing braces/brackets
  result = result.replace(/,\s*([\}\]])/g, "$1");

  return result;
}

function safeParseGeminiJson(rawText: string): any {
  let text = rawText.trim();
  // Strip markdown code fences if present
  if (text.startsWith("```")) {
    text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }

  // 1. Direct JSON.parse
  try {
    return JSON.parse(text);
  } catch (err1) {
    // 2. Repair LaTeX backslashes & unescaped control chars
    try {
      const repaired = repairJsonString(text);
      return JSON.parse(repaired);
    } catch (err2) {
      // 3. Extract JSON object substring if model added conversational prefixes/suffixes
      const match = text.match(/\{[\s\S]*\}/);
      if (match) {
        const repairedMatch = repairJsonString(match[0]);
        return JSON.parse(repairedMatch);
      }
      throw err1;
    }
  }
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

    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured in .env.local" },
        { status: 500 }
      );
    }

    // Clean base64 image data
    const cleanBase64 = imageBase64.replace(/^data:image\/[a-z]+;base64,/, "");
    const userPrompt =
      question && question.trim().length > 0
        ? question.trim()
        : "Please check my mathematical working, diagnose any mistakes, and guide me on the next step.";

    const systemPrompt = `You are an expert, supportive AI Math Tutor assisting a student on their digital tablet whiteboard.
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

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: systemPrompt },
                {
                  inlineData: {
                    mimeType: "image/png",
                    data: cleanBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini Vision API error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    const candidate = data.candidates?.[0];
    const text = candidate?.content?.parts?.[0]?.text;

    if (!text) {
      throw new Error("No response generated from Gemini Vision.");
    }

    const parsed = safeParseGeminiJson(text);

    return NextResponse.json({
      ...parsed,
      question: userPrompt,
      durationMs: Date.now() - startTime,
    });
  } catch (err: any) {
    console.error("Solve math error:", err);
    return NextResponse.json(
      {
        error: err.message || "Failed to process math problem",
        durationMs: Date.now() - startTime,
      },
      { status: 500 }
    );
  }
}
