import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MarkdownService } from "../src/app/core/services/markdown.service.js";

describe("MarkdownService AST parser", () => {
  const service = new MarkdownService();

  it("parses headings, lists, blockquotes, and paragraphs without emitting raw HTML", () => {
    const blocks = service.parseBlocks(`
## Morning Trail

Walk **slowly** past *cedar* shrines with \`compass\`.

- Take the 06:15 train
- Pack rain shell

> Fog clears by nine.
`);

    assert.equal(blocks.length, 4);
    assert.equal(blocks[0]?.type, "h2");
    assert.equal(blocks[1]?.type, "paragraph");
    assert.equal(blocks[2]?.type, "list");
    assert.equal(blocks[3]?.type, "blockquote");

    if (blocks[1]?.type === "paragraph") {
      assert.deepEqual(
        blocks[1].segments.map((s) => s.kind),
        ["text", "bold", "text", "italic", "text", "code", "text"]
      );
    }
  });

  it("treats script tags as plain literal text rather than executable markup", () => {
    const blocks = service.parseBlocks("<script>alert(1)</script>");
    assert.equal(blocks.length, 1);
    assert.equal(blocks[0]?.type, "paragraph");
    if (blocks[0]?.type === "paragraph") {
      assert.equal(blocks[0].segments[0]?.kind, "text");
      assert.equal(blocks[0].segments[0]?.value, "<script>alert(1)</script>");
    }
  });

  it("computes slug previews and reading times accurately", () => {
    assert.equal(
      service.slugPreview("Lisbon's Terracotta Rooftops!"),
      "lisbons-terracotta-rooftops"
    );
    assert.equal(service.estimateReadTime("one two three"), 1);
  });

  it("parses safe Markdown image blocks and rejects unsafe URL schemes", () => {
    const valid = service.parseBlocks(
      "![Morning view in Kyoto](/images/story_kyoto_morning_1797354191699.jpg)\n\n![Remote](https://example.com/photo.jpg)"
    );
    assert.equal(valid.length, 2);
    assert.deepEqual(valid[0], {
      type: "image",
      alt: "Morning view in Kyoto",
      url: "/images/story_kyoto_morning_1797354191699.jpg",
    });
    assert.deepEqual(valid[1], {
      type: "image",
      alt: "Remote",
      url: "https://example.com/photo.jpg",
    });

    const unsafe = service.parseBlocks(
      "![bad](javascript:alert(1))\n\n![proto](//evil.example.com/x.png)\n\n![data](data:image/svg+xml,<svg/>)"
    );
    assert.ok(unsafe.every((block) => block.type === "paragraph"));
  });
});
