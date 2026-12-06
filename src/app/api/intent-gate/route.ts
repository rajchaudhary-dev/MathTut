import { NextRequest, NextResponse } from "next/server";

const SYSTEM_PROMPT = `You are a high-speed intent detection filter for an AI Math Tutor notes app.
Your job is to determine whether the user's spoken words are an actual math question or request directed at the tutor, or if it is just thinking aloud, muttering, or ambient talking to someone else.

Categories of Valid Questions (isQuestion: true):
- Asking for a hint ("Give me a hint for this integral", "What should I try next?")
- Asking for verification/checking ("Did I make a mistake here?", "Is this line right?")
- Asking for theory/explanation ("Why do we divide by n-1?", "What is the formula for integration by parts?")
- Asking for full solution ("How do I solve this?", "Find the roots of this polynomial")

Categories of Ambient Chatter/Muttering (isQuestion: false):
- Thinking aloud ("Hmm, let's see, 2 plus 3 is 5...", "Wait, let me write this down...")
- Casual speech ("Where did I put my water bottle?", "Hey can you pass me the charger?")
- Unfinished sentence fragments or unintelligible mutterings ("Uh, so maybe, okay...")

Respond with STRICT JSON only in this exact format:
{
  "isQuestion": boolean,
  "intent": "HINT" | "STEP_CHECK" | "THEORY" | "FULL_SOLUTION" | "NONE",
  "reason": "Brief 1-sentence reason"
}`;

export async function POST(req: NextRequest) {
  const startTime = Date.now();

  try {
    const { transcript } = await req.json();

    if (!transcript || typeof transcript !== "string" || transcript.trim().length === 0) {
      return NextResponse.json({
        isQuestion: false,
        intent: "NONE",
        reason: "Empty transcript",
        durationMs: 0,
      });
    }

    const cleanText = transcript.trim();

    // Check if Groq API key is present for sub-200ms Llama-3.1-8B inference
    const groqKey = process.env.GROQ_API_KEY;
    if (groqKey) {
      try {
        const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${groqKey}`,
          },
          body: JSON.stringify({
            model: "llama-3.1-8b-instant",
            messages: [
              { role: "system", content: SYSTEM_PROMPT },
              { role: "user", content: `User said: "${cleanText}"` },
            ],
            response_format: { type: "json_object" },
            temperature: 0.1,
            max_tokens: 150,
          }),
        });

        if (groqRes.ok) {
          const data = await groqRes.json();
          const parsed = JSON.parse(data.choices[0].message.content);
          return NextResponse.json({
            isQuestion: Boolean(parsed.isQuestion),
            intent: parsed.intent || "NONE",
            reason: parsed.reason || "",
            engine: "groq-llama-3.1-8b",
            durationMs: Date.now() - startTime,
          });
        }
      } catch (groqErr) {
        console.warn("Groq decision gate failed, falling back to Gemini:", groqErr);
      }
    }

    // High-speed Gemini 3.5 Flash Lite
    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
      const questionWords = ["how", "what", "why", "where", "is", "can", "check", "explain", "help", "solve", "hint"];
      const lower = cleanText.toLowerCase();
      const hasQuestionWord = questionWords.some((w) => lower.includes(w));
      const hasQuestionMark = cleanText.includes("?");

      return NextResponse.json({
        isQuestion: hasQuestionWord || hasQuestionMark,
        intent: hasQuestionWord ? "STEP_CHECK" : "NONE",
        reason: "Heuristic classification (no API key configured)",
        engine: "heuristic",
        durationMs: Date.now() - startTime,
      });
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `${SYSTEM_PROMPT}\n\nUser said: "${cleanText}"\nRespond ONLY with JSON:`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Gemini API returned ${res.status}: ${errBody}`);
    }

    const data = await res.json();
    const candidate = data.candidates?.[0];
    const text = candidate?.content?.parts?.[0]?.text;

    if (!text) {
      throw new Error("No response from Gemini Flash Lite");
    }

    const parsed = JSON.parse(text);

    return NextResponse.json({
      isQuestion: Boolean(parsed.isQuestion),
      intent: parsed.intent || "NONE",
      reason: parsed.reason || "",
      engine: "gemini-3.5-flash-lite",
      durationMs: Date.now() - startTime,
    });
  } catch (error: any) {
    console.error("Intent gate error:", error);
    return NextResponse.json(
      {
        isQuestion: false,
        intent: "NONE",
        error: error.message || "Failed to classify query",
        durationMs: Date.now() - startTime,
      },
      { status: 500 }
    );
  }
}
