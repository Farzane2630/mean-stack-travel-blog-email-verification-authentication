import { Injectable } from "@angular/core";

export interface InlineSegment {
  kind: "text" | "bold" | "italic" | "code";
  value: string;
}

export type MarkdownBlock =
  | { type: "h2"; segments: InlineSegment[] }
  | { type: "h3"; segments: InlineSegment[] }
  | { type: "paragraph"; segments: InlineSegment[] }
  | { type: "list"; items: InlineSegment[][] }
  | { type: "blockquote"; segments: InlineSegment[] }
  | { type: "image"; alt: string; url: string };

const IMAGE_LINE_PATTERN = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//");
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

@Injectable({
  providedIn: "root",
})
export class MarkdownService {
  parseInline(text: string): InlineSegment[] {
    const segments: InlineSegment[] = [];
    const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null = pattern.exec(text);

    while (match !== null) {
      if (match.index > lastIndex) {
        segments.push({
          kind: "text",
          value: text.slice(lastIndex, match.index),
        });
      }
      const token = match[0];
      if (token.startsWith("**") && token.endsWith("**")) {
        segments.push({ kind: "bold", value: token.slice(2, -2) });
      } else if (token.startsWith("*") && token.endsWith("*")) {
        segments.push({ kind: "italic", value: token.slice(1, -1) });
      } else if (token.startsWith("`") && token.endsWith("`")) {
        segments.push({ kind: "code", value: token.slice(1, -1) });
      }
      lastIndex = match.index + token.length;
      match = pattern.exec(text);
    }

    if (lastIndex < text.length) {
      segments.push({ kind: "text", value: text.slice(lastIndex) });
    }
    return segments;
  }

  parseBlocks(markdown: string): MarkdownBlock[] {
    const lines = markdown.replace(/\r\n/g, "\n").split("\n");
    const blocks: MarkdownBlock[] = [];
    let paragraphBuffer: string[] = [];
    let listBuffer: InlineSegment[][] = [];

    const flushParagraph = () => {
      if (paragraphBuffer.length > 0) {
        blocks.push({
          type: "paragraph",
          segments: this.parseInline(paragraphBuffer.join(" ").trim()),
        });
        paragraphBuffer = [];
      }
    };

    const flushList = () => {
      if (listBuffer.length > 0) {
        blocks.push({ type: "list", items: listBuffer });
        listBuffer = [];
      }
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        flushParagraph();
        flushList();
        continue;
      }

      if (line.startsWith("### ")) {
        flushParagraph();
        flushList();
        blocks.push({ type: "h3", segments: this.parseInline(line.slice(4)) });
      } else if (line.startsWith("## ")) {
        flushParagraph();
        flushList();
        blocks.push({ type: "h2", segments: this.parseInline(line.slice(3)) });
      } else if (line.startsWith("# ")) {
        flushParagraph();
        flushList();
        blocks.push({ type: "h2", segments: this.parseInline(line.slice(2)) });
      } else if (line.startsWith("> ")) {
        flushParagraph();
        flushList();
        blocks.push({
          type: "blockquote",
          segments: this.parseInline(line.slice(2)),
        });
      } else if (line.startsWith("- ") || line.startsWith("* ")) {
        flushParagraph();
        listBuffer.push(this.parseInline(line.slice(2)));
      } else {
        const imageMatch = IMAGE_LINE_PATTERN.exec(line);
        if (imageMatch && isSafeImageUrl(imageMatch[2])) {
          flushParagraph();
          flushList();
          blocks.push({
            type: "image",
            alt: imageMatch[1].trim() || "Story photograph",
            url: imageMatch[2].trim(),
          });
        } else {
          flushList();
          paragraphBuffer.push(line);
        }
      }
    }

    flushParagraph();
    flushList();
    return blocks;
  }

  estimateReadTime(markdown: string): number {
    const words = markdown
      .replace(/[#>*_`\-\[\]()!]/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    return Math.max(1, Math.ceil(words / 200));
  }

  slugPreview(title: string): string {
    return (
      title
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "") || "travel-story"
    );
  }
}
