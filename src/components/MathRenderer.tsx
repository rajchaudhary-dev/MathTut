"use client";

import React, { useMemo } from "react";
import katex from "katex";

interface MathRendererProps {
  content: string;
  className?: string;
  theme?: "light" | "dark";
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatPlainText(text: string): string {
  let res = escapeHtml(text);
  // Markdown bold **text**
  res = res.replace(
    /\*\*(.*?)\*\*/g,
    "<strong class=\"font-semibold\">$1</strong>"
  );
  // Markdown italic *text*
  res = res.replace(
    /\*([^\*]+?)\*/g,
    "<em class=\"italic opacity-90\">$1</em>"
  );
  // Line breaks
  res = res.replace(/\n/g, "<br />");
  return res;
}

function renderMathSnippet(rawMath: string, isBlock: boolean): string {
  let math = rawMath.trim();

  // Strip accidental outer or stray unescaped dollars
  math = math.replace(/(^|[^\\])\$/g, "$1");

  // Attempt 1: Direct strict parse
  try {
    return katex.renderToString(math, {
      displayMode: isBlock,
      throwOnError: true,
      strict: false,
    });
  } catch (err1) {
    // Attempt 2: Auto-repair common LLM LaTeX mistakes
    let repaired = math
      .replace(/\\begin\{align\*?\}/g, "\\begin{aligned}")
      .replace(/\\end\{align\*?\}/g, "\\end{aligned}")
      .replace(/\\text\{([^\}]*)\}/g, (_, txt) => {
        return (
          "\\text{" +
          txt
            .replace(/%/g, "\\%")
            .replace(/&/g, "\\&")
            .replace(/_/g, "\\_")
            .replace(/#/g, "\\#") +
          "}"
        );
      });

    // Balance unclosed braces
    const openBraces = (repaired.match(/\{/g) || []).length;
    const closeBraces = (repaired.match(/\}/g) || []).length;
    if (openBraces > closeBraces) {
      repaired += "}".repeat(openBraces - closeBraces);
    }

    try {
      return katex.renderToString(repaired, {
        displayMode: isBlock,
        throwOnError: true,
        strict: false,
      });
    } catch (err2) {
      // Graceful fallback: clean, styled monospace math pill without any red error traceback!
      return isBlock
        ? `<div class="my-2 p-2 rounded-xl bg-slate-950/60 border border-slate-800 text-center font-mono text-indigo-300 text-xs">${escapeHtml(
            math
          )}</div>`
        : `<code class="font-mono rounded bg-slate-800/80 px-1.5 py-0.5 text-indigo-300 text-xs">${escapeHtml(
            math
          )}</code>`;
    }
  }
}

export function MathRenderer({
  content,
  className = "",
  theme = "light",
}: MathRendererProps) {
  const renderedHtml = useMemo(() => {
    if (!content) return "";

    try {
      // Single-pass tokenizer: matches $$...$$, \[...\], \(...\), and $...$
      // We NEVER run secondary regex replacements on the generated HTML!
      const regex =
        /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\(.*?\\\)|\$(?!\s)[^\$\n]+?(?<!\s)\$)/g;

      let lastIndex = 0;
      const parts: string[] = [];
      let match: RegExpExecArray | null;

      while ((match = regex.exec(content)) !== null) {
        // Plain text before the math token
        if (match.index > lastIndex) {
          parts.push(formatPlainText(content.slice(lastIndex, match.index)));
        }

        const token = match[0];
        let isBlock = false;
        let math = "";

        if (token.startsWith("$$") && token.endsWith("$$")) {
          isBlock = true;
          math = token.slice(2, -2);
        } else if (token.startsWith("\\[") && token.endsWith("\\]")) {
          isBlock = true;
          math = token.slice(2, -2);
        } else if (token.startsWith("\\(") && token.endsWith("\\)")) {
          isBlock = false;
          math = token.slice(2, -2);
        } else if (token.startsWith("$") && token.endsWith("$")) {
          isBlock = false;
          math = token.slice(1, -1);
        }

        parts.push(renderMathSnippet(math, isBlock));
        lastIndex = regex.lastIndex;
      }

      // Plain text after the last match
      if (lastIndex < content.length) {
        parts.push(formatPlainText(content.slice(lastIndex)));
      }

      return parts.join("");
    } catch (err) {
      console.error("LaTeX rendering error:", err);
      return formatPlainText(content);
    }
  }, [content]);

  return (
    <div
      className={`math-content leading-relaxed overflow-x-auto ${
        theme === "dark" ? "text-[#e3e3e8]" : "text-[#1b1b1f]"
      } ${className}`}
      dangerouslySetInnerHTML={{ __html: renderedHtml }}
    />
  );
}
