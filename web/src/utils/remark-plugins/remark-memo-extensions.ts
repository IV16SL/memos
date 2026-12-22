import type { Root } from "mdast";
import { visit } from "unist-util-visit";

/**
 * Writing extensions the base pipeline lacks, all as mdast transforms so no
 * parser dependency is needed:
 *
 * - Callouts: a blockquote whose first line is `[!NOTE]` (also TIP,
 *   IMPORTANT, WARNING, CAUTION, GitHub-style) becomes a callout box; text
 *   after the marker on the same line is the title.
 * - Highlight: `==text==` becomes <mark>.
 * - Spoiler: `||text||` becomes a click-to-reveal span.
 * - Color swatch: inline code holding a CSS color (`#ff6600`, `rgb(...)`,
 *   `hsl(...)`) gains a swatch dot, like GitHub.
 *
 * Highlight/spoiler delimiters pair across inline siblings, so
 * `==**bold**==` works. Escaped delimiters (`\==`) are not distinguished
 * from literal ones after parsing and will still pair; that matches the
 * tradeoff of doing this after the parse instead of in the tokenizer.
 */

type Node = {
  type: string;
  value?: string;
  children?: Node[];
  data?: Record<string, unknown>;
};

const CALLOUT_TYPES = ["note", "tip", "important", "warning", "caution"] as const;
type CalloutType = (typeof CALLOUT_TYPES)[number];

const CALLOUT_LABELS: Record<CalloutType, string> = {
  note: "Note",
  tip: "Tip",
  important: "Important",
  warning: "Warning",
  caution: "Caution",
};

const CALLOUT_MARKER = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*([^\n]*)\n?/i;

const COLOR_VALUE =
  /^(?:#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\([\d\s.,%/]+\)|hsla?\([\d\s.,%/]+\)|oklch\([\d\s.,%/]+\)|oklab\([\d\s.,%/]+\))$/i;

const text = (value: string): Node => ({ type: "text", value });

function transformCallout(node: Node): void {
  const first = node.children?.[0];
  if (!first || first.type !== "paragraph") return;
  const head = first.children?.[0];
  if (!head || head.type !== "text" || typeof head.value !== "string") return;

  const match = CALLOUT_MARKER.exec(head.value);
  if (!match) return;

  const kind = match[1].toLowerCase() as CalloutType;
  const title = match[2].trim() || CALLOUT_LABELS[kind];
  head.value = head.value.slice(match[0].length);
  if (head.value === "") first.children?.shift();
  if (first.children?.length === 0) node.children?.shift();

  node.type = "callout";
  node.data = {
    ...(node.data ?? {}),
    hName: "div",
    hProperties: { "data-callout": kind },
  };
  node.children = [
    {
      type: "paragraph",
      data: { hProperties: { "data-callout-title": kind } },
      children: [text(title)],
    },
    ...(node.children ?? []),
  ];
}

const DELIMITERS = [
  { marker: "==", wrap: (children: Node[]): Node => ({ type: "mark", data: { hName: "mark" }, children }) },
  {
    marker: "||",
    wrap: (children: Node[]): Node => ({
      type: "spoiler",
      data: { hName: "span", hProperties: { className: ["spoiler"] } },
      children,
    }),
  },
] as const;

/**
 * Pair `==`/`||` delimiters in one children array. A delimiter may sit in a
 * text node alongside other text, and the wrapped range may span siblings.
 * Unpaired delimiters stay literal.
 */
function pairDelimiters(children: Node[]): Node[] {
  let result = children;
  for (const { marker, wrap } of DELIMITERS) {
    const out: Node[] = [];
    let open: Node[] | null = null;

    const pushText = (value: string) => {
      if (value === "") return;
      (open ?? out).push(text(value));
    };

    for (const child of result) {
      if (child.type !== "text" || typeof child.value !== "string" || !child.value.includes(marker)) {
        (open ?? out).push(child);
        continue;
      }
      const parts = child.value.split(marker);
      parts.forEach((part, index) => {
        if (index > 0) {
          if (open === null) {
            open = [];
          } else if (open.length === 0) {
            // `====`: empty range, keep both markers literal.
            out.push(text(marker + marker));
            open = null;
          } else {
            out.push(wrap(open));
            open = null;
          }
        }
        pushText(part);
      });
    }
    if (open !== null) {
      // Never closed: restore the literal marker and its content.
      out.push(text(marker), ...open);
    }
    result = out;
  }
  return result;
}

function transformInline(node: Node): void {
  if (!node.children) return;
  for (const child of node.children) transformInline(child);
  if (node.type === "code" || node.type === "inlineCode") return;
  node.children = pairDelimiters(node.children);
}

export const remarkMemoExtensions = () => {
  return (tree: Root) => {
    visit(tree, "blockquote", (node) => transformCallout(node as Node));
    visit(tree, "inlineCode", (node) => {
      const code = node as Node;
      const value = (code.value ?? "").trim();
      if (!COLOR_VALUE.test(value)) return;
      code.type = "colorCode";
      code.data = { ...(code.data ?? {}), hName: "code" };
      code.children = [
        {
          type: "colorSwatch",
          data: {
            hName: "span",
            hProperties: { className: ["color-swatch"], "data-color": value },
          },
          children: [],
        },
        text(value),
      ];
      delete code.value;
    });
    transformInline(tree as Node);
  };
};
