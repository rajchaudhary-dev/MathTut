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
      continue;
    }

    if (char === "\\") {
      const next = str[i + 1];
      if (next === '"') {
        result += '\\"';
        i++;
      } else if (next === "\\") {
        result += "\\\\";
        i++;
      } else if (
        next === "n" &&
        (str[i + 2] === " " ||
          str[i + 2] === '"' ||
          str[i + 2] === "\\" ||
          str[i + 2] === undefined)
      ) {
        result += "\\n";
        i++;
      } else if (
        next === "t" &&
        (str[i + 2] === " " || str[i + 2] === '"' || str[i + 2] === "\\")
      ) {
        result += "\\t";
        i++;
      } else if (
        next === "u" &&
        /^[0-9a-fA-F]{4}/.test(str.slice(i + 2, i + 6))
      ) {
        result += "\\u";
        i++;
      } else {
        // Double-escape LaTeX backslashes (e.g. \int, \frac, \theta)
        result += "\\\\";
      }
    } else if (char === '"') {
      inString = false;
      result += char;
    } else if (char === "\n") {
      result += "\\n";
    } else if (char === "\r") {
      // Skip raw carriage return
    } else if (char === "\t") {
      result += "\\t";
    } else {
      result += char;
    }
  }

  // Remove trailing commas before closing braces/brackets
  return result.replace(/,\s*([\}\]])/g, "$1");
}

export function safeParseGeminiJson<T = Record<string, unknown>>(rawText: string): T {
  let text = rawText.trim();
  if (text.startsWith("```")) {
    text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }

  try {
    return JSON.parse(text) as T;
  } catch (err1) {
    try {
      return JSON.parse(repairJsonString(text)) as T;
    } catch {
      const match = text.match(/\{[\s\S]*\}/);
      if (match) {
        return JSON.parse(repairJsonString(match[0])) as T;
      }
      throw err1;
    }
  }
}
