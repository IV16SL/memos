import type { Element, ElementContent, Root } from "hast";
import { fromHtml } from "hast-util-from-html";
import katex, { type KatexOptions } from "katex";
import { SKIP, visit } from "unist-util-visit";
import { KATEX_BLOCK_CLASS_NAMES, KATEX_INLINE_CLASS_NAMES } from "./constants";

/** Render options forwarded to `katex.renderToString`; `displayMode` is decided per node below. */
export type RehypeKatexOptions = Pick<KatexOptions, "throwOnError" | "strict" | "errorColor">;

/** Rendered text of a node: element children contribute their text, everything else nothing. */
function getNodeText(node: Element): string {
  let text = "";
  for (const child of node.children) {
    if (child.type === "text") {
      text += child.value;
    } else if (child.type === "element") {
      text += getNodeText(child);
    }
  }
  return text;
}

function classNamesOf(node: Element): string[] {
  const className = node.properties?.className;
  return Array.isArray(className) ? className.filter((name): name is string => typeof name === "string") : [];
}

function renderMathToHast(value: string, displayMode: boolean, options: RehypeKatexOptions): ElementContent[] {
  try {
    const html = katex.renderToString(value, { ...options, displayMode });
    // Fragment parsing never produces a doctype; drop it from the type so the result fits hast.
    return fromHtml(html, { fragment: true }).children.filter((child): child is ElementContent => child.type !== "doctype");
  } catch (error) {
    // KaTeX with `throwOnError: false` renders parse errors inline instead of throwing, so this
    // only guards truly unexpected failures. Keep the fallback markup `rehype-katex` used.
    return [
      {
        type: "element",
        tagName: "span",
        properties: {
          className: ["katex-error"],
          style: `color:${options.errorColor ?? "#cc0000"}`,
          title: String(error),
        },
        children: [{ type: "text", value }],
      },
    ];
  }
}

/**
 * Local replacement for the unmaintained `rehype-katex` package (last release 7.0.1, 2024).
 * It does exactly what that package did — render remark-math nodes with the KaTeX copy this
 * repo already depends on — so math and the mhchem extension (`\ce`, `\pu`) always share one
 * KaTeX instance instead of the two copies a `rehype-katex` peer range would install next to
 * KaTeX 0.19.
 *
 * Matches the elements remark-math produces (`span.math-inline`, `div.math-display`) and fenced
 * ```math blocks (`pre > code.language-math`, rendered as one display formula). The class names
 * must stay in sync with the sanitize schema in `./constants`, which lets them through so this
 * plugin — running after sanitize — can still see them.
 */
export const rehypeKatex = (options: RehypeKatexOptions = {}) => {
  return (tree: Root) => {
    visit(tree, "element", (node, index, parent) => {
      if (index === undefined || !parent || !("children" in parent)) return;

      const classNames = classNamesOf(node);

      // Fenced ```math blocks: the whole <pre> renders as one display formula.
      if (node.tagName === "pre") {
        const code = node.children.find(
          (child): child is Element =>
            child.type === "element" && child.tagName === "code" && classNamesOf(child).includes("language-math"),
        );
        if (code) {
          parent.children.splice(index, 1, ...renderMathToHast(getNodeText(code), true, options));
          return SKIP;
        }
        return;
      }

      // A bare <code> keeps inline mode, as `rehype-katex` did; only the <pre> branch above
      // renders a fenced block as display math.
      if (node.tagName === "code") {
        if (!classNames.includes("language-math")) return;
        parent.children.splice(index, 1, ...renderMathToHast(getNodeText(node), false, options));
        return SKIP;
      }

      const isInline = KATEX_INLINE_CLASS_NAMES.some((name) => classNames.includes(name));
      const isDisplay = KATEX_BLOCK_CLASS_NAMES.some((name) => classNames.includes(name));
      if (!isInline && !isDisplay) return;

      parent.children.splice(index, 1, ...renderMathToHast(getNodeText(node), isDisplay, options));
      return SKIP;
    });
  };
};
