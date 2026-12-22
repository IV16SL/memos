import rehypeSanitize from "rehype-sanitize";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import { describe, expect, it } from "vitest";
import { SANITIZE_SCHEMA } from "@/components/MemoContent/constants";
import { buildRemarkPlugins } from "@/components/MemoContent/pipeline";

type HastNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

const render = (markdown: string): HastNode => {
  const processor = unified()
    .use(remarkParse)
    .use(buildRemarkPlugins())
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeSanitize, SANITIZE_SCHEMA);
  return processor.runSync(processor.parse(markdown)) as HastNode;
};

const findAll = (tree: HastNode, tagName: string): HastNode[] => {
  const found: HastNode[] = [];
  visit(tree as never, "element", (node: HastNode) => {
    if (node.tagName === tagName) found.push(node);
  });
  return found;
};

const textOf = (node: HastNode): string => (node.type === "text" ? (node.value ?? "") : (node.children ?? []).map(textOf).join(""));

describe("memo markdown extensions", () => {
  it("turns [!NOTE] blockquotes into callouts with a title", () => {
    const tree = render("> [!WARNING] 小心\n> 正文 **加粗**");
    const divs = findAll(tree, "div");
    expect(divs).toHaveLength(1);
    expect(divs[0].properties?.["data-callout"]).toBe("warning");
    const titles = findAll(tree, "p").filter((p) => p.properties?.["data-callout-title"] === "warning");
    expect(titles.map(textOf)).toEqual(["小心"]);
    expect(textOf(tree)).toContain("正文 加粗");
  });

  it("defaults the callout title to the type label", () => {
    const tree = render("> [!tip]\n> 提示内容");
    expect(findAll(tree, "div")[0].properties?.["data-callout"]).toBe("tip");
    expect(textOf(tree)).toContain("Tip");
    expect(textOf(tree)).toContain("提示内容");
  });

  it("leaves ordinary blockquotes alone", () => {
    const tree = render("> 普通引用");
    expect(findAll(tree, "div")).toHaveLength(0);
    expect(findAll(tree, "blockquote")).toHaveLength(1);
  });

  it("renders ==highlight== as mark, including nested bold", () => {
    const tree = render("这是==重点==和==**加粗重点**==。");
    expect(findAll(tree, "mark").map(textOf)).toEqual(["重点", "加粗重点"]);
  });

  it("renders ||spoiler|| as a spoiler span", () => {
    const tree = render("结局是||主角没死||。");
    const spans = findAll(tree, "span").filter((s) =>
      (Array.isArray(s.properties?.className) ? s.properties.className : []).includes("spoiler"),
    );
    expect(spans.map(textOf)).toEqual(["主角没死"]);
  });

  it("keeps unpaired delimiters literal", () => {
    const tree = render("a == b 和 c || d");
    expect(findAll(tree, "mark")).toHaveLength(0);
    expect(textOf(tree)).toContain("a == b 和 c || d");
  });

  it("adds a swatch to inline code holding a color", () => {
    const tree = render("主色 `#ff6600`，普通 `code` 不加。");
    const swatches = findAll(tree, "span").filter((s) =>
      (Array.isArray(s.properties?.className) ? s.properties.className : []).includes("color-swatch"),
    );
    expect(swatches).toHaveLength(1);
    expect(swatches[0].properties?.["data-color"]).toBe("#ff6600");
    expect(textOf(tree)).toContain("#ff6600");
  });

  it("does not touch delimiters inside code", () => {
    const tree = render("`==not highlight==` 和 `||not spoiler||`");
    expect(findAll(tree, "mark")).toHaveLength(0);
    expect(textOf(tree)).toContain("==not highlight==");
  });
});
