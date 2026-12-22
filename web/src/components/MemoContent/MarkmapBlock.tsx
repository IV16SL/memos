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
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [error, setError] = useState("");
  const [height, setHeight] = useState(320);
  const [containerWidth, setContainerWidth] = useState(0);

  const codeContent = extractCodeContent(children);

  // Markmap has no vertical layout to flip to on narrow screens (unlike
  // Pele's autoDirection); instead the tree is compressed horizontally —
  // tighter level spacing, narrower labels that wrap sooner, and deep
  // branches start folded — so it fits a phone without shrinking to
  // illegibility. Re-measured on resize (e.g. phone rotation).
  useEffect(() => {
    const measure = () => {
      const w = containerRef.current?.clientWidth ?? 0;
      if (w > 0) setContainerWidth((prev) => (prev === w ? prev : w));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const narrow = containerWidth > 0 && containerWidth < 640;

  useEffect(() => {
    if (!codeContent || !svgRef.current || containerWidth === 0) return;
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
        const markmap = Markmap.create(
          svgRef.current,
          deriveOptions({
            colorFreezeLevel: 2,
            duration: 300,
            ...(narrow ? { spacingHorizontal: 36, maxWidth: 150, initialExpandLevel: 2 } : {}),
          }),
          root,
        );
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
  }, [codeContent, containerWidth, narrow]);

  if (error) {
    return (
      <div className={cn("my-2 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm", className)}>
        Markmap 渲染失败：{error}
      </div>
    );
  }

  return (
    <div ref={containerRef} className={cn("my-2 overflow-hidden rounded-md border border-border", className)}>
      <svg ref={svgRef} className="w-full" style={{ height }} role="img" aria-label="思维导图" />
    </div>
  );
};
