import { NextRequest, NextResponse } from "next/server";
import { callGeminiFlashLite } from "@/lib/gemini";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const audioFile = formData.get("audio") as Blob | null;

    if (!audioFile) {
      return NextResponse.json({ error: "No audio provided" }, { status: 400 });
    }

    const arrayBuffer = await audioFile.arrayBuffer();
    const base64Audio = Buffer.from(arrayBuffer).toString("base64");
    const rawMime = audioFile.type || "audio/webm";
    const mimeType = rawMime.split(";")[0].trim() || "audio/webm";

    const text = await callGeminiFlashLite({
      parts: [
        {
          text: "You are a speech-to-text transcriber. Transcribe the following audio accurately. Output ONLY the transcribed words with no commentary or punctuation artifacts.",
        },
        {
          inlineData: {
            mimeType,
            data: base64Audio,
          },
        },
      ],
      temperature: 0.1,
    });

    return NextResponse.json({ transcript: text.trim() });
  } catch (err: unknown) {
    console.error("Transcribe error:", err);
    const message =
      err instanceof Error ? err.message : "Failed to transcribe audio";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
