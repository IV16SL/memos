import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { extractCodeContent } from "./utils";

interface MarkmapBlockProps {
  children?: React.ReactNode;
  className?: string;
}

/**
 * ```markmap fences render the markdown outline inside as an interactive
 * mind map (markmap). The libraries load lazily, only when a memo actually
 * contains a markmap block.
 */
export const MarkmapBlock = ({ children, className }: MarkmapBlockProps) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [error, setError] = useState("");
  const [height, setHeight] = useState(320);

  const codeContent = extractCodeContent(children);

  useEffect(() => {
    if (!codeContent || !svgRef.current) return;
    let cancelled = false;
    let destroy: (() => void) | undefined;

    const render = async () => {
      try {
        const [{ Transformer }, { Markmap, deriveOptions }] = await Promise.all([import("markmap-lib"), import("markmap-view")]);
        if (cancelled || !svgRef.current) return;
        const { root } = new Transformer().transform(codeContent);
        // Roughly one row per leaf, clamped so small maps stay compact and
        // large ones do not swallow the page (the map pans/zooms anyway).
        let leaves = 0;
        const count = (node: { children?: unknown[] }) => {
          if (!node.children?.length) leaves += 1;
          else node.children.forEach((child) => count(child as { children?: unknown[] }));
        };
        count(root);
        setHeight(Math.min(560, Math.max(200, leaves * 28 + 60)));
        const markmap = Markmap.create(svgRef.current, deriveOptions({ colorFreezeLevel: 2, duration: 300 }), root);
        destroy = () => markmap.destroy();
        await markmap.fit();
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to render mind map");
      }
    };
    void render();
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [codeContent]);

  if (error) {
    return (
      <div className={cn("w-full", className)}>
        <div className="mb-2 text-sm whitespace-normal text-destructive break-words">Markmap 渲染失败：{error}</div>
        <pre className="relative my-0 mb-2 overflow-hidden rounded-lg border border-border bg-muted/20">
          <div className="overflow-x-auto">
            <code className="block language-markmap whitespace-pre px-3 py-2 text-sm leading-relaxed">{codeContent}</code>
          </div>
        </pre>
      </div>
    );
  }

  return (
    <div className={cn("my-2 overflow-hidden rounded-md border border-border", className)}>
      <svg ref={svgRef} className="w-full" style={{ height }} role="img" aria-label="思维导图" />
    </div>
  );
};
