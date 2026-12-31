import type { ECharts } from "echarts/core";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { buildBarRaceFrameOption, buildPlotOption, calendarLayout, DEFAULT_PLOT_HEIGHT, parsePlotConfig } from "./plot-utils";
import { extractCodeContent } from "./utils";

// ECharts modules register once for the whole page, not once per plot
// block: with many charts on a page the repeated use() calls and dynamic
// imports add up.
let echartsPromise: Promise<typeof import("echarts/core")> | null = null;
const loadEcharts = () => {
  echartsPromise ??= (async () => {
    const echarts = await import("echarts/core");
    const { LineChart, BarChart, ScatterChart, HeatmapChart, FunnelChart, EffectScatterChart, BoxplotChart } = await import(
      "echarts/charts"
    );
    const {
      GridComponent,
      TooltipComponent,
      DataZoomComponent,
      TitleComponent,
      MarkPointComponent,
      MarkLineComponent,
      LegendComponent,
      CalendarComponent,
      VisualMapComponent,
    } = await import("echarts/components");
    const { CanvasRenderer } = await import("echarts/renderers");
    // TitleComponent and MarkPointComponent are required: without them
    // ECharts silently ignores the `title` option and markPoint labels.
    echarts.use([
      LineChart,
      BarChart,
      ScatterChart,
      HeatmapChart,
      FunnelChart,
      EffectScatterChart,
      BoxplotChart,
      GridComponent,
      TooltipComponent,
      DataZoomComponent,
      TitleComponent,
      MarkPointComponent,
      MarkLineComponent,
      LegendComponent,
      CalendarComponent,
      VisualMapComponent,
      CanvasRenderer,
    ]);
    return echarts;
  })();
  return echartsPromise;
};

interface PlotBlockProps {
  children?: React.ReactNode;
  className?: string;
}

// ```plot blocks are drawn with ECharts, not stored as images: the chart is
// rebuilt from the JSON config on every view, exactly like ```mermaid blocks
// are rebuilt by Pele. ECharts itself is loaded lazily (dynamic import), so
// pages without a plot block never download it.
export const PlotBlock = ({ children, className }: PlotBlockProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string>("");

  const codeContent = extractCodeContent(children);

  useEffect(() => {
    if (!codeContent) {
      setError("");
      return;
    }

    let cancelled = false;
    let chart: ECharts | null = null;
    let observer: ResizeObserver | null = null;
    let raceTimer: ReturnType<typeof setInterval> | null = null;

    const renderPlot = async () => {
      try {
        const config = parsePlotConfig(codeContent);
        const echarts = await loadEcharts();
        await document.fonts?.ready;
        if (cancelled) return;

        const container = containerRef.current;
        if (!container) return;
        // Inherit the theme foreground so axis lines and labels stay readable
        // in both light and dark mode; series colors come from the config.
        // The tooltip is a DOM popover, so theme it from the popover tokens.
        const styles = getComputedStyle(container);
        // Theme tokens are oklch(), which ECharts' color parser cannot
        // read; normalize to rgb() first. Computed style returns oklch()
        // verbatim in modern Chrome, so resolve through a 1x1 canvas:
        // filling it converts to sRGB and the pixel reads back as rgb.
        const normalizeColor = (value: string) => {
          if (!value) return undefined;
          if (/^(#[0-9a-f]{3,8}|rgba?\()/i.test(value)) return value;
          const canvas = document.createElement("canvas");
          canvas.width = 1;
          canvas.height = 1;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (!ctx) return value;
          // Sentinel: an invalid color leaves fillStyle untouched.
          ctx.fillStyle = "rgb(1, 2, 3)";
          ctx.fillStyle = value;
          if (ctx.fillStyle === "rgb(1, 2, 3)") return value;
          ctx.fillRect(0, 0, 1, 1);
          const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
          return a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${a / 255})`;
        };
        const ink = normalizeColor(styles.color) || "#111111";
        const cssVar = (name: string) => styles.getPropertyValue(name).trim();
        const tooltip =
          cssVar("--popover") && cssVar("--popover-foreground")
            ? { background: cssVar("--popover"), foreground: cssVar("--popover-foreground"), border: cssVar("--border") }
            : undefined;
        // Heatmap cells should stay square: size the container from its
        // width and the category counts instead of the fixed height.
        if (config.type === "heatmap" && config.categories?.length && config.yCategories?.length) {
          const plotWidth = container.clientWidth - 88;
          const cell = plotWidth / config.categories.length;
          container.style.height = Math.round(cell * config.yCategories.length + 120) + "px";
        }
        // Calendar cells stay square: the height follows the cell size
        // derived from the width, overriding any configured height,
        // which would otherwise stretch the cells vertically.
        const calendar = calendarLayout(config, container.clientWidth);
        if (calendar) {
          container.style.height = calendar.height + "px";
        }
        chart = echarts.init(container);
        // Dark surface? Judge by the background token's luminance so any
        // theme (default-dark, paper, custom) classifies correctly.
        const background = normalizeColor(cssVar("--background")) ?? "";
        const rgb = background.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
        const dark = rgb ? (0.2126 * Number(rgb[1]) + 0.7152 * Number(rgb[2]) + 0.0722 * Number(rgb[3])) / 255 < 0.5 : false;
        const accent = normalizeColor(cssVar("--primary"));
        chart.setOption(buildPlotOption(config, ink, tooltip, accent, dark, container.clientWidth));
        if (config.type === "bar-race" && config.frames && config.frames.length > 1) {
          // Step through frames; each setOption animates the bars and
          // realtimeSort re-ranks them.
          let frameIndex = 0;
          const frameMs = Math.max(300, Math.round((config.duration ?? 10000) / config.frames.length));
          raceTimer = setInterval(() => {
            frameIndex += 1;
            if (frameIndex >= (config.frames?.length ?? 0)) {
              if (raceTimer) clearInterval(raceTimer);
              raceTimer = null;
              return;
            }
            chart?.setOption(buildBarRaceFrameOption(config, frameIndex));
          }, frameMs);
        }
        if (cancelled) {
          chart.dispose();
          chart = null;
          return;
        }
        // ResizeObserver fires once immediately on observe; calling
        // resize() then cancels the initial animation (race plots jump
        // straight to the final state). Only resize on real size changes.
        let lastWidth = container.clientWidth;
        let lastHeight = container.clientHeight;
        observer = new ResizeObserver(() => {
          if (container.clientWidth === lastWidth && container.clientHeight === lastHeight) {
            return;
          }
          const widthChanged = container.clientWidth !== lastWidth;
          lastWidth = container.clientWidth;
          lastHeight = container.clientHeight;
          // A width change re-derives the square calendar cells and the
          // container height; the height change alone must not retrigger
          // this, hence the width check.
          const resizedCalendar = widthChanged ? calendarLayout(config, container.clientWidth) : undefined;
          if (resizedCalendar) {
            container.style.height = resizedCalendar.height + "px";
            lastHeight = container.clientHeight;
            chart?.setOption(buildPlotOption(config, ink, tooltip, accent, dark, container.clientWidth));
          }
          chart?.resize();
        });
        observer.observe(container);
        setError("");
      } catch (err) {
        if (cancelled) return;
        console.error("Failed to render plot:", err);
        setError(err instanceof Error ? err.message : "Failed to render plot");
      }
    };

    // Only initialize when the block nears the viewport: a timeline page
    // can hold many plots, and initializing every chart up front makes
    // scrolling stutter.
    const container = containerRef.current;
    let intersection: IntersectionObserver | null = null;
    if (container && typeof IntersectionObserver !== "undefined") {
      intersection = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            intersection?.disconnect();
            intersection = null;
            renderPlot();
          }
        },
        { rootMargin: "200px" },
      );
      intersection.observe(container);
    } else {
      renderPlot();
    }

    return () => {
      cancelled = true;
      intersection?.disconnect();
      if (raceTimer) clearInterval(raceTimer);
      observer?.disconnect();
      chart?.dispose();
      chart = null;
    };
  }, [codeContent]);

  if (error) {
    return (
      <div className="w-full">
        <div className="text-sm text-destructive mb-2 whitespace-normal break-words">Plot Error: {error}</div>
        <pre className="relative my-0 mb-2 overflow-hidden rounded-lg border border-border bg-muted/20">
          <div className="overflow-x-auto">
            <code className="block language-plot whitespace-pre px-3 py-2 text-sm leading-relaxed">{codeContent}</code>
          </div>
        </pre>
      </div>
    );
  }

  // Height comes from the parsed config when valid; fall back to the default
  // so the container has a size before the chart initializes.
  let height = DEFAULT_PLOT_HEIGHT;
  try {
    height = parsePlotConfig(codeContent).height ?? DEFAULT_PLOT_HEIGHT;
  } catch {
    height = DEFAULT_PLOT_HEIGHT;
  }

  return <div ref={containerRef} className={cn("w-full my-0", className)} style={{ height }} />;
};
