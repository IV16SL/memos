import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MemoMarkdownRenderer } from "@/components/MemoContent/MemoMarkdownRenderer";

describe("extensions render", () => {
  it("renders callout box and color swatch", () => {
    const html = renderToStaticMarkup(
      <MemoMarkdownRenderer
        content={"> [!WARNING] 小心\n> 正文\n\n主色 `#ff6600`"}
        attachments={[]}
        resolvedMentionUsernames={new Set()}
      />,
    );
    expect(html).toContain("border-amber-500/40");
    expect(html).toContain("小心");
    expect(html).toContain("background-color:#ff6600");
  });
});
