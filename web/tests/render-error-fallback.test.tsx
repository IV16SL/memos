import { render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MarkmapBlock } from "@/components/MemoContent/MarkmapBlock";
import { MermaidBlock } from "@/components/MemoContent/MermaidBlock";
import { PlotBlock } from "@/components/MemoContent/PlotBlock";

vi.mock("pele/lazy", () => ({
  renderAsync: vi.fn(async () => {
    throw new Error("bad diagram");
  }),
}));

vi.mock("markmap-lib", () => ({
  Transformer: class {
    transform() {
      throw new Error("bad outline");
    }
  },
}));

vi.mock("markmap-view", () => ({
  Markmap: { create: vi.fn() },
  deriveOptions: vi.fn(() => ({})),
}));

const longLine = `{"type":"boxplot","data":"${"x".repeat(400)}"}`;
const codeElement = (language: string, content: string) => <code className={`language-${language}`}>{content}</code>;

// Render-error fallbacks show the source; it must sit inside a horizontal
// scroll container so a long line cannot stretch the memo card.
const expectScrollableFallback = async (container: HTMLElement, language: string) => {
  await waitFor(() => expect(container.querySelector(`code.language-${language}`)).not.toBeNull());
  const code = container.querySelector(`code.language-${language}`);
  expect(code?.textContent).toContain("x".repeat(400));
  expect(code?.closest(".overflow-x-auto")).not.toBeNull();
};

describe("render error fallbacks", () => {
  it("keeps plot source inside a scroll container", async () => {
    const { container } = render(<PlotBlock>{codeElement("plot", longLine)}</PlotBlock>);
    await expectScrollableFallback(container, "plot");
  });

  it("keeps mermaid source inside a scroll container", async () => {
    const { container } = render(<MermaidBlock>{codeElement("mermaid", longLine)}</MermaidBlock>);
    await expectScrollableFallback(container, "mermaid");
  });

  it("keeps markmap source inside a scroll container", async () => {
    const { container } = render(<MarkmapBlock>{codeElement("markmap", longLine)}</MarkmapBlock>);
    await expectScrollableFallback(container, "markmap");
  });
});
