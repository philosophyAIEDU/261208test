"use client";

import React, { useMemo } from "react";
import katex from "katex";

interface MathTextProps {
  text: string;
  className?: string;
}

interface TextSegment {
  type: "text" | "inline-math" | "block-math";
  content: string;
}

function tokenizeMath(input: string): TextSegment[] {
  const segments: TextSegment[] = [];
  // Match $$...$$ (display math) or $...$ (inline math, non-empty, no leading/trailing space-only)
  const regex = /(\$\$[\s\S]+?\$\$|\$(?!\s)(?:\\.|[^$\n])+?(?<!\s)\$)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: "text",
        content: input.slice(lastIndex, match.index),
      });
    }

    const token = match[0];
    if (token.startsWith("$$") && token.endsWith("$$")) {
      segments.push({
        type: "block-math",
        content: token.slice(2, -2).trim(),
      });
    } else {
      segments.push({
        type: "inline-math",
        content: token.slice(1, -1).trim(),
      });
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({
      type: "text",
      content: input.slice(lastIndex),
    });
  }

  return segments;
}

function renderKatexSafe(expression: string, displayMode: boolean): string | null {
  try {
    return katex.renderToString(expression, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    return null;
  }
}

export default function MathText({ text, className = "" }: MathTextProps) {
  const segments = useMemo(() => tokenizeMath(text), [text]);

  return (
    <span className={`whitespace-pre-line ${className}`}>
      {segments.map((segment, index) => {
        if (segment.type === "text") {
          return <React.Fragment key={index}>{segment.content}</React.Fragment>;
        }

        const isBlock = segment.type === "block-math";
        const html = renderKatexSafe(segment.content, isBlock);

        if (!html) {
          return (
            <code
              key={index}
              className="rounded bg-slate-100 px-1 py-0.5 text-sm text-slate-800"
            >
              {isBlock ? `$$${segment.content}$$` : `$${segment.content}$`}
            </code>
          );
        }

        if (isBlock) {
          return (
            <span
              key={index}
              className="my-2 block overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        return (
          <span
            key={index}
            className="inline-block align-baseline"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </span>
  );
}
