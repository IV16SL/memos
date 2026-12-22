import remarkParse from "remark-parse";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import { describe, expect, it } from "vitest";
import { buildRemarkPlugins } from "@/components/MemoContent/pipeline";

const strongTexts = (markdown: string): string[] => {
  const processor = unified().use(remarkParse).use(buildRemarkPlugins());
  const tree = processor.runSync(processor.parse(markdown));
  const texts: string[] = [];
  visit(tree, "strong", (node) => {
    texts.push(node.children.map((child) => ("value" in child ? child.value : "")).join(""));
  });
  return texts;
};

describe("CJK-friendly emphasis", () => {
  it("closes bold after a full-width parenthesis before CJK text", () => {
    expect(strongTexts("**前沿（frontier）**这种渲染不出来")).toEqual(["前沿（frontier）"]);
    expect(strongTexts("这是**前沿（frontier）**模型")).toEqual(["前沿（frontier）"]);
  });

  it("closes bold after sentence punctuation before CJK text", () => {
    expect(strongTexts("**前沿。**这种")).toEqual(["前沿。"]);
  });

  it("keeps ordinary emphasis and non-emphasis asterisks intact", () => {
    expect(strongTexts("普通 **bold** text")).toEqual(["bold"]);
    expect(strongTexts("2 * 3 * 4 不是斜体")).toEqual([]);
  });
});
