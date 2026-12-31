import { describe, expect, it } from "vitest";
import {
  boxStats,
  buildBarRaceFrameOption,
  buildPlotOption,
  calendarLayout,
  heatRamp,
  parsePlotConfig,
  sampleSeries,
  withAlpha,
} from "@/components/MemoContent/plot-utils";

const ABS_EXAMPLE =
  '{"data": [{"fn": "abs(x)", "color": "#2563eb"}, {"fn": "x", "color": "#9ca3af", "dashed": true}], "x": [-3, 3], "y": [-3, 3]}';

describe("parsePlotConfig", () => {
  it("parses the abs(x) example", () => {
    const config = parsePlotConfig(ABS_EXAMPLE);
    expect(config.data).toHaveLength(2);
    expect(config.data[0].fn).toBe("abs(x)");
    expect(config.data[1].dashed).toBe(true);
    expect(config.x).toEqual([-3, 3]);
    expect(config.y).toEqual([-3, 3]);
  });

  it("rejects invalid JSON", () => {
    expect(() => parsePlotConfig("{not json")).toThrow();
  });

  it("rejects a missing data array", () => {
    expect(() => parsePlotConfig('{"x": [-3, 3]}')).toThrow();
  });

  it("rejects an empty data array", () => {
    expect(() => parsePlotConfig('{"data": []}')).toThrow();
  });

  it("rejects a series with no function", () => {
    expect(() => parsePlotConfig('{"data": [{"color": "red"}]}')).toThrow();
  });

  it("rejects a parametric series missing y", () => {
    expect(() => parsePlotConfig('{"data": [{"x": "cos(t)"}]}')).toThrow();
  });

  it("rejects a reversed axis range", () => {
    expect(() => parsePlotConfig('{"data": [{"fn": "x"}], "x": [3, -3]}')).toThrow();
  });

  it("accepts a label config", () => {
    const config = parsePlotConfig('{"data": [{"fn": "abs(x)", "label": {"text": "y = |x|", "at": [0, 0], "position": "top"}}]}');
    expect(config.data[0].label).toEqual({ text: "y = |x|", at: [0, 0], position: "top" });
  });

  it("rejects a bad label position", () => {
    expect(() => parsePlotConfig('{"data": [{"fn": "x", "label": {"position": "middle"}}]}')).toThrow();
  });

  it("rejects a bad label anchor", () => {
    expect(() => parsePlotConfig('{"data": [{"fn": "x", "label": {"at": [0]}}]}')).toThrow();
  });
});

describe("sampleSeries", () => {
  it("samples abs(x) with the corner at the origin", () => {
    const pts = sampleSeries({ fn: "abs(x)" }, [-3, 3], [-3, 3]);
    expect(pts).not.toContain(null);
    expect(pts[0]).toEqual([-3, 3]);
    expect(pts[pts.length - 1]).toEqual([3, 3]);
    const origin = pts.find((p) => p !== null && p[0] === 0);
    expect(origin).toEqual([0, 0]);
  });

  it("samples x^2", () => {
    const pts = sampleSeries({ fn: "x^2", samples: 10 }, [-2, 2], [-10, 10]);
    expect(pts).toHaveLength(11);
    expect(pts[0]).toEqual([-2, 4]);
    expect(pts[5]).toEqual([0, 0]);
    expect(pts[10]).toEqual([2, 4]);
  });

  it("breaks the line at the 1/x asymptote", () => {
    const pts = sampleSeries({ fn: "1/x" }, [-3, 3], [-3, 3]);
    expect(pts).toContain(null);
    expect(pts.filter((p) => p !== null && p[0] < 0).length).toBeGreaterThan(0);
    expect(pts.filter((p) => p !== null && p[0] > 0).length).toBeGreaterThan(0);
  });

  it("samples a parametric circle", () => {
    const pts = sampleSeries({ x: "cos(t)", y: "sin(t)", samples: 100 }, [-10, 10], [-10, 10]);
    expect(pts).toHaveLength(101);
    expect(pts[0]).toEqual([1, 0]);
    expect(pts[25]?.[0]).toBeCloseTo(0);
    expect(pts[25]?.[1]).toBeCloseTo(1);
    expect(pts[50]?.[0]).toBeCloseTo(-1);
    expect(pts[50]?.[1]).toBeCloseTo(0);
    expect(pts[100]?.[0]).toBeCloseTo(1);
    expect(pts[100]?.[1]).toBeCloseTo(0);
  });

  it("samples a polar circle", () => {
    const pts = sampleSeries({ r: "1", samples: 100 }, [-10, 10], [-10, 10]);
    expect(pts).toHaveLength(101);
    expect(pts[0]).toEqual([1, 0]);
    expect(pts[25]?.[0]).toBeCloseTo(0);
    expect(pts[25]?.[1]).toBeCloseTo(1);
    expect(pts[50]?.[0]).toBeCloseTo(-1);
    expect(pts[50]?.[1]).toBeCloseTo(0);
  });

  it("passes points through unchanged", () => {
    const pts = sampleSeries(
      {
        points: [
          [1, 2],
          [3, 4],
        ],
      },
      [-10, 10],
      [-10, 10],
    );
    expect(pts).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });
});

describe("buildPlotOption", () => {
  it("builds two line series for the abs(x) example", () => {
    const option = buildPlotOption(parsePlotConfig(ABS_EXAMPLE), "#111111");
    expect(option.series).toHaveLength(2);
    expect(option.xAxis).toMatchObject({ min: -3, max: 3 });
    expect(option.yAxis).toMatchObject({ min: -3, max: 3 });
    expect(option.xAxis).toMatchObject({ axisLine: { lineStyle: { color: "#111111" } } });
  });

  it("renders the title in the theme ink color", () => {
    const option = buildPlotOption(parsePlotConfig('{"title": "y = |x|", "data": [{"fn": "x"}]}'), "#334155");
    expect(option.title).toMatchObject({ text: "y = |x|", textStyle: { color: "#334155" } });
  });

  it("uses the ECharts 6 axis layout with nominal side margins", () => {
    const titled = buildPlotOption(parsePlotConfig('{"title": "y = x", "data": [{"fn": "x"}]}'), "#111111");
    expect(titled.grid).toEqual({ left: 16, right: 16, top: 80, bottom: 16 });
    const untitled = buildPlotOption(parsePlotConfig('{"data": [{"fn": "x"}]}'), "#111111");
    expect(untitled.grid).toEqual({ left: 16, right: 16, top: 28, bottom: 16 });
  });

  it("themes the tooltip with the popover colors when provided", () => {
    const option = buildPlotOption(parsePlotConfig('{"data": [{"fn": "x"}]}'), "#eeeeee", {
      background: "oklch(0.2 0 0)",
      foreground: "oklch(0.95 0 0)",
      border: "oklch(0.3 0 0)",
    });
    expect(option.tooltip).toMatchObject({
      trigger: "axis",
      backgroundColor: "oklch(0.2 0 0)",
      borderColor: "oklch(0.3 0 0)",
      textStyle: { color: "oklch(0.95 0 0)" },
    });
  });

  it("defaults to a [-10, 10] range", () => {
    const option = buildPlotOption(parsePlotConfig('{"data": [{"fn": "x"}]}'), "#111111");
    expect(option.xAxis).toMatchObject({ min: -10, max: 10 });
    expect(option.yAxis).toMatchObject({ min: -10, max: 10 });
  });

  it("adds a line-side label defaulting to the formula at the last point", () => {
    const option = buildPlotOption(parsePlotConfig('{"data": [{"fn": "abs(x)", "label": {}}], "x": [-3, 3], "y": [-3, 3]}'), "#111111");
    expect(option.series).toMatchObject([
      {
        markPoint: {
          symbol: "circle",
          itemStyle: { color: "transparent" },
          label: { formatter: "abs(x)", position: "top" },
          data: [{ name: "abs(x)", coord: [3, 3] }],
        },
      },
    ]);
  });

  it("honors an explicit label text, anchor, and position", () => {
    const option = buildPlotOption(
      parsePlotConfig(
        '{"data": [{"fn": "abs(x)", "label": {"text": "y = |x|", "at": [0, 0], "position": "bottom"}}], "x": [-3, 3], "y": [-3, 3]}',
      ),
      "#111111",
    );
    expect(option.series).toMatchObject([
      {
        markPoint: {
          label: { formatter: "y = |x|", position: "bottom" },
          data: [{ name: "y = |x|", coord: [0, 0] }],
        },
      },
    ]);
  });

  it("adds no markPoint without a label", () => {
    const option = buildPlotOption(parsePlotConfig(ABS_EXAMPLE), "#111111");
    const series = option.series as unknown as { markPoint?: unknown }[];
    expect(series[0].markPoint).toBeUndefined();
    expect(series[1].markPoint).toBeUndefined();
  });
});

describe("chart types", () => {
  it("builds a bar chart from categories and values", () => {
    const option = buildPlotOption(
      parsePlotConfig('{"type": "bar", "categories": ["一月", "二月"], "data": [{"name": "外卖", "values": [10, 20]}]}'),
      "#111111",
    );
    expect(option.xAxis).toMatchObject({ type: "category", data: ["一月", "二月"] });
    expect(option.series).toMatchObject([{ type: "bar", name: "外卖", data: [10, 20] }]);
  });

  it("builds a scatter chart from points", () => {
    const option = buildPlotOption(
      parsePlotConfig('{"type": "scatter", "data": [{"name": "样本", "points": [[1, 2], [3, 4]]}]}'),
      "#111111",
    );
    expect(option.series).toMatchObject([
      {
        type: "scatter",
        name: "样本",
        data: [
          [1, 2],
          [3, 4],
        ],
      },
    ]);
  });

  it("builds an animated race chart with end labels", () => {
    const option = buildPlotOption(
      parsePlotConfig('{"type": "race", "duration": 5000, "data": [{"name": "甲", "points": [[2020, 1], [2021, 3]]}]}'),
      "#111111",
    );
    expect(option.animation).toBe(true);
    expect(option.animationDuration).toBe(5000);
    const series = option.series as unknown as { endLabel: { show: boolean; formatter: (p: unknown) => string } }[];
    expect(series[0].endLabel.show).toBe(true);
    expect(series[0].endLabel.formatter({ seriesName: "甲", value: 3 })).toBe("甲 3");
    expect(option.xAxis).toMatchObject({ type: "category", data: ["2020", "2021"] });
  });

  it("rejects mismatched series for the chart type", () => {
    expect(() => parsePlotConfig('{"type": "bar", "data": [{"points": [[1, 2]]}]}')).toThrow("values");
    expect(() => parsePlotConfig('{"type": "race", "data": [{"values": [1]}]}')).toThrow("points");
    expect(() => parsePlotConfig('{"type": "pie", "data": [{"values": [1]}]}')).toThrow("type");
  });
});

describe("line series switches", () => {
  it("passes smooth, area, step, and stack through", () => {
    const option = buildPlotOption(
      parsePlotConfig(
        '{"data": [{"points": [[0, 1], [1, 2]], "smooth": true, "area": true, "stack": "total"}, {"points": [[0, 1], [1, 1]], "step": "middle", "stack": "total"}]}',
      ),
      "#111111",
    );
    expect(option.series).toMatchObject([
      { smooth: true, areaStyle: { opacity: 0.25 }, stack: "total" },
      { step: "middle", stack: "total" },
    ]);
  });

  it("rejects invalid switch values", () => {
    expect(() => parsePlotConfig('{"data": [{"fn": "x", "step": "sideways"}]}')).toThrow("step");
    expect(() => parsePlotConfig('{"data": [{"fn": "x", "smooth": "yes"}]}')).toThrow("smooth");
  });
});

describe("more chart types", () => {
  it("builds a bar race from categories and frames", () => {
    const config = parsePlotConfig(
      '{"type": "bar-race", "categories": ["甲", "乙"], "frames": [{"label": "2020", "values": [1, 2]}, {"label": "2021", "values": [3, 2]}]}',
    );
    const option = buildPlotOption(config, "#111111");
    expect(option.series).toMatchObject([{ type: "bar", realtimeSort: true, data: [1, 2] }]);
    expect(buildBarRaceFrameOption(config, 1)).toMatchObject({ title: { subtext: "2021" }, series: [{ data: [3, 2] }] });
  });

  it("builds calendar bubbles and calendar heatmap from dates", () => {
    const bubble = buildPlotOption(
      parsePlotConfig('{"type": "calendar", "year": 2026, "data": [{"dates": [["2026-01-01", 3]]}]}'),
      "#111111",
    );
    expect(bubble.series).toMatchObject([{ type: "effectScatter", coordinateSystem: "calendar" }]);
    const heat = buildPlotOption(
      parsePlotConfig('{"type": "calendar-heatmap", "year": 2026, "data": [{"dates": [["2026-01-01", 3]]}]}'),
      "#111111",
    );
    expect(heat.series).toMatchObject([{ type: "heatmap", coordinateSystem: "calendar" }]);
  });

  it("keeps calendar cells square with a height that follows the width", () => {
    const month = parsePlotConfig(
      '{"type": "calendar-heatmap", "year": 2026, "month": 1, "title": "AQI", "data": [{"dates": [["2026-01-01", 80]]}]}',
    );
    // Jan 2026 spans 5 week columns; the cell caps at 48 on wide screens
    // and the height is exactly top + 7 rows + bottom, so ECharts has
    // no slack to stretch cells into tall rectangles.
    expect(calendarLayout(month, 340)).toEqual({ cell: 48, height: 80 + 7 * 48 + 56, top: 80, bottom: 56 });
    expect(calendarLayout(month, 800)).toEqual({ cell: 48, height: 80 + 7 * 48 + 56, top: 80, bottom: 56 });
    const narrow = calendarLayout(month, 260);
    expect(narrow?.cell).toBe(42);
    expect(narrow?.height).toBe(80 + 7 * 42 + 56);
    const option = buildPlotOption(month, "#111111", undefined, undefined, false, 340);
    expect(option.calendar).toMatchObject({ cellSize: [48, 48], top: 80, bottom: 56 });
    // Year view: GitHub-style small squares, shrinking on narrow screens.
    const year = parsePlotConfig('{"type": "calendar", "year": 2026, "data": [{"dates": [["2026-01-01", 3]]}]}');
    expect(calendarLayout(year, 800)?.cell).toBe(14);
    expect(calendarLayout(year, 340)?.cell).toBe(5);
    expect(calendarLayout(year, 340)?.height).toBe(44 + 7 * 5 + 16);
    expect(calendarLayout(parsePlotConfig('{"data": [{"fn": "x"}]}'), 340)).toBeUndefined();
  });

  it("lays calendar weekdays across the top with orient horizontal", () => {
    const month = parsePlotConfig(
      '{"type": "calendar-heatmap", "year": 2026, "month": 1, "title": "AQI", "orient": "horizontal", "data": [{"dates": [["2026-01-01", 80]]}]}',
    );
    // Jan 2026 is 5 week rows of 7 weekday columns; the cell caps at
    // 48 and the height follows the rows, keeping cells square.
    expect(calendarLayout(month, 390)).toEqual({ cell: 48, height: 80 + 5 * 48 + 56, top: 80, bottom: 56 });
    expect(calendarLayout(month, 340)).toEqual({ cell: 41, height: 80 + 5 * 41 + 56, top: 80, bottom: 56 });
    const option = buildPlotOption(month, "#111111", undefined, undefined, false, 390);
    // Config orient names the weekday axis; ECharts names the long
    // axis, so horizontal weekdays map to ECharts vertical.
    expect(option.calendar).toMatchObject({ orient: "vertical", cellSize: [48, 48], left: 45, top: 80, bottom: 56 });
    // Default stays GitHub-style: weekdays down the left.
    const plain = parsePlotConfig('{"type": "calendar", "year": 2026, "data": [{"dates": [["2026-01-01", 3]]}]}');
    expect(buildPlotOption(plain, "#111111").calendar).toMatchObject({ orient: "horizontal" });
    // Year horizontal is a tall wall calendar: 53 week rows, cell
    // capped at 16 so the height stays scrollable.
    const year = parsePlotConfig('{"type": "calendar", "year": 2026, "orient": "horizontal", "data": [{"dates": [["2026-01-01", 3]]}]}');
    expect(calendarLayout(year, 800)).toEqual({ cell: 16, height: 44 + 53 * 16 + 16, top: 44, bottom: 16 });
    expect(() => parsePlotConfig('{"type": "calendar", "orient": "diagonal", "data": [{"dates": [["2026-01-01", 3]]}]}')).toThrow("orient");
    expect(() => parsePlotConfig('{"type": "bar", "orient": "horizontal", "data": [{"values": [1]}]}')).toThrow("orient");
  });

  it("builds a heatmap from cells and a funnel from values", () => {
    const heat = buildPlotOption(
      parsePlotConfig('{"type": "heatmap", "categories": ["一"], "yCategories": ["甲"], "data": [{"cells": [[0, 0, 5]]}]}'),
      "#111111",
    );
    expect(heat.series).toMatchObject([{ type: "heatmap", data: [[0, 0, 5]] }]);
    const funnel = buildPlotOption(
      parsePlotConfig('{"type": "funnel", "categories": ["访问", "下单"], "data": [{"values": [100, 20]}]}'),
      "#111111",
    );
    expect(funnel.series).toMatchObject([
      {
        type: "funnel",
        data: [
          { value: 100, name: "访问" },
          { value: 20, name: "下单" },
        ],
      },
    ]);
  });

  it("rejects missing pieces for the new types", () => {
    expect(() => parsePlotConfig('{"type": "bar-race", "categories": ["甲"]}')).toThrow("frames");
    expect(() => parsePlotConfig('{"type": "calendar", "data": [{"values": [1]}]}')).toThrow("dates");
    expect(() => parsePlotConfig('{"type": "heatmap", "data": [{"values": [1]}]}')).toThrow("cells");
  });
});

describe("boxplot, error bars, and zoom", () => {
  it("computes the five-number summary and outliers", () => {
    const stats = boxStats([1, 2, 3, 4, 5, 6, 7, 8, 9, 100]);
    expect(stats.five).toEqual([1, 3.25, 5.5, 7.75, 9]);
    expect(stats.outliers).toEqual([100]);
    expect(boxStats([5]).five).toEqual([5, 5, 5, 5, 5]);
  });

  it("builds a boxplot with an outlier scatter series", () => {
    const option = buildPlotOption(
      parsePlotConfig(
        '{"type": "boxplot", "categories": ["对照", "实验"], "data": [{"name": "结果", "groups": [[1, 2, 3, 4, 5, 100], [2, 3, 4, 5, 6]]}]}',
      ),
      "#111111",
    );
    const series = option.series as unknown as { type: string; data: unknown[]; tooltip: { formatter: (p: unknown) => string } }[];
    expect(series[0].type).toBe("boxplot");
    expect(series[0].data[1]).toEqual([2, 3, 4, 5, 6]);
    expect(series[1].type).toBe("scatter");
    expect(series[1].data).toEqual([[0, 100]]);
    expect(series[0].tooltip.formatter({ name: "对照", value: [0, 1, 2, 3, 4, 5] })).toContain("median: 3");
  });

  it("rejects boxplot series without groups and bad groups", () => {
    expect(() => parsePlotConfig('{"type": "boxplot", "data": [{"values": [1]}]}')).toThrow("groups");
    expect(() => parsePlotConfig('{"type": "boxplot", "data": [{"groups": [[]]}]}')).toThrow("groups");
    expect(() => parsePlotConfig('{"type": "boxplot", "data": [{"groups": [["a"]]}]}')).toThrow("groups");
  });

  it("draws symmetric and asymmetric error bars on scatter and bar", () => {
    const scatter = buildPlotOption(
      parsePlotConfig('{"type": "scatter", "data": [{"points": [[1, 10], [2, 20]], "error": [2, [3, 5]]}]}'),
      "#111111",
    );
    const scatterSeries = scatter.series as unknown as { markLine: { silent: boolean; data: { coord: unknown[] }[][] } }[];
    expect(scatterSeries[0].markLine.silent).toBe(true);
    expect(scatterSeries[0].markLine.data).toEqual([
      [
        { coord: [1, 12], symbol: "rect", symbolSize: [12, 2] },
        { coord: [1, 8], symbol: "rect", symbolSize: [12, 2] },
      ],
      [
        { coord: [2, 25], symbol: "rect", symbolSize: [12, 2] },
        { coord: [2, 17], symbol: "rect", symbolSize: [12, 2] },
      ],
    ]);
    const bar = buildPlotOption(
      parsePlotConfig('{"type": "bar", "categories": ["甲"], "data": [{"values": [10], "error": [1.5]}]}'),
      "#111111",
    );
    const barSeries = bar.series as unknown as { markLine: { data: { coord: unknown[] }[][] } }[];
    expect(barSeries[0].markLine.data).toEqual([
      [
        { coord: ["甲", 11.5], symbol: "rect", symbolSize: [12, 2] },
        { coord: ["甲", 8.5], symbol: "rect", symbolSize: [12, 2] },
      ],
    ]);
  });

  it("rounds the error-bar y extent outward to nice tick values", () => {
    // Caps reach 12..343; the axis must land on round numbers, not the
    // raw padded 11.95..343.05.
    const scatter = buildPlotOption(
      parsePlotConfig('{"type": "scatter", "data": [{"points": [[1, 40], [2, 320]], "error": [28, 23]}]}'),
      "#111111",
    );
    expect(scatter.yAxis).toMatchObject({ min: 0, max: 350 });
    const bar = buildPlotOption(
      parsePlotConfig('{"type": "bar", "categories": ["甲", "乙"], "data": [{"values": [42, 320], "error": [5, 14]}]}'),
      "#111111",
    );
    expect(bar.yAxis).toMatchObject({ min: 0, max: 350 });
    // Small magnitudes keep their decimals instead of collapsing to 0/1.
    const small = buildPlotOption(
      parsePlotConfig('{"type": "scatter", "data": [{"points": [[1, 0.12], [2, 0.3]], "error": [0.03, 0.04]}]}'),
      "#111111",
    );
    expect(small.yAxis).toMatchObject({ min: 0.05, max: 0.35 });
  });

  it("rejects mismatched or negative error entries", () => {
    expect(() => parsePlotConfig('{"type": "scatter", "data": [{"points": [[1, 2]], "error": [1, 2]}]}')).toThrow("error");
    expect(() => parsePlotConfig('{"type": "scatter", "data": [{"points": [[1, 2]], "error": [-1]}]}')).toThrow("error");
    expect(() => parsePlotConfig('{"data": [{"fn": "x", "error": [1]}]}')).toThrow("error");
  });

  it("adds inside and slider dataZoom only when zoom is true", () => {
    const zoomed = buildPlotOption(parsePlotConfig('{"type": "scatter", "zoom": true, "data": [{"points": [[1, 2]]}]}'), "#111111");
    expect(zoomed.dataZoom).toMatchObject([{ type: "inside" }, { type: "slider" }]);
    expect(zoomed.grid).toMatchObject({ bottom: 64 });
    const plain = buildPlotOption(parsePlotConfig('{"type": "scatter", "data": [{"points": [[1, 2]]}]}'), "#111111");
    expect(plain.dataZoom).toBeUndefined();
    const line = buildPlotOption(parsePlotConfig('{"zoom": true, "data": [{"fn": "x"}]}'), "#111111");
    expect(line.dataZoom).toHaveLength(3);
    const funnel = buildPlotOption(
      parsePlotConfig('{"type": "funnel", "zoom": true, "categories": ["甲"], "data": [{"values": [1]}]}'),
      "#111111",
    );
    expect(funnel.dataZoom).toBeUndefined();
    expect(() => parsePlotConfig('{"zoom": "yes", "data": [{"fn": "x"}]}')).toThrow("zoom");
  });
});

describe("dark mode colors", () => {
  it("adds alpha to hex and rgb colors", () => {
    expect(withAlpha("#5070dd", 0.18)).toBe("rgba(80, 112, 221, 0.18)");
    expect(withAlpha("#abc", 0.5)).toBe("rgba(170, 187, 204, 0.5)");
    expect(withAlpha("rgb(232, 232, 232)", 0.35)).toBe("rgba(232, 232, 232, 0.35)");
    expect(withAlpha("red", 0.5)).toBe("red");
  });

  it("uses a dark heat ramp only in dark mode", () => {
    expect(heatRamp(false)[0]).toBe("#ebedf0");
    expect(heatRamp(true)[0]).toBe("#161b22");
    const config = parsePlotConfig('{"type": "heatmap", "categories": ["a"], "yCategories": ["x"], "data": [{"cells": [[0, 0, 1]]}]}');
    const dark = buildPlotOption(config, "#e8e8e8", undefined, undefined, true);
    expect(dark.visualMap).toMatchObject({ inRange: { color: heatRamp(true) } });
    const light = buildPlotOption(config, "#111111");
    expect(light.visualMap).toMatchObject({ inRange: { color: heatRamp(false) } });
  });

  it("fills boxes with a translucent tint instead of ECharts white", () => {
    const option = buildPlotOption(
      parsePlotConfig('{"type": "boxplot", "data": [{"groups": [[1, 2, 3]]}, {"color": "#ff0000", "groups": [[2, 3, 4]]}]}'),
      "#e8e8e8",
      undefined,
      undefined,
      true,
    );
    expect(option.series).toMatchObject([
      { type: "boxplot", itemStyle: { color: "rgba(80, 112, 221, 0.18)", borderColor: "#5070dd" } },
      { type: "scatter", itemStyle: { color: "#5070dd" } },
      { type: "boxplot", itemStyle: { color: "rgba(255, 0, 0, 0.18)", borderColor: "#ff0000" } },
      { type: "scatter", itemStyle: { color: "#ff0000" } },
    ]);
  });

  it("themes the zoom slider from the accent, falling back to fixed blue", () => {
    // PlotBlock passes the accent normalized to rgb(), so the slider veil
    // derives from it at low alpha (deep navy at fixed-blue alphas
    // compounded into a near-solid bar). A raw oklch accent, which
    // withAlpha cannot make translucent and ECharts cannot parse, must
    // not leak in: it falls back to the fixed translucent blue.
    const themed = buildPlotOption(
      parsePlotConfig('{"type": "scatter", "zoom": true, "data": [{"points": [[1, 2]]}]}'),
      "#222222",
      undefined,
      "rgb(48, 84, 128)",
    );
    expect(themed.dataZoom).toMatchObject([
      { type: "inside" },
      {
        type: "slider",
        backgroundColor: "transparent",
        borderColor: "rgba(48, 84, 128, 0.3)",
        fillerColor: "rgba(48, 84, 128, 0.14)",
        handleStyle: { color: "rgba(48, 84, 128, 0.35)", borderColor: "rgba(48, 84, 128, 0.65)" },
        selectedDataBackground: { areaStyle: { color: "rgba(48, 84, 128, 0.08)" } },
      },
    ]);
    const option = buildPlotOption(
      parsePlotConfig('{"type": "scatter", "zoom": true, "data": [{"points": [[1, 2]]}]}'),
      "#222222",
      undefined,
      "oklch(0.45 0.08 250)",
    );
    expect(option.dataZoom).toMatchObject([
      { type: "inside" },
      {
        type: "slider",
        backgroundColor: "transparent",
        borderColor: "rgba(100, 150, 220, 0.35)",
        fillerColor: "rgba(120, 170, 240, 0.18)",
        handleStyle: { color: "rgba(160, 195, 245, 0.55)", borderColor: "rgba(90, 140, 215, 0.75)" },
        selectedDataBackground: { areaStyle: { color: "rgba(120, 170, 240, 0.1)" } },
      },
    ]);
    expect(JSON.stringify(option.dataZoom)).not.toContain("oklch");
  });
});

describe("pieces segment colors", () => {
  const AQI_PIECES =
    '"pieces": [{"max": 50, "color": "#00e400", "label": "优"}, {"min": 50, "max": 100, "color": "#ffff00", "label": "良"}, {"min": 100, "color": "#ff7e00", "label": "轻度污染"}]';

  it("colors scatter points by y segment with a piecewise legend", () => {
    const option = buildPlotOption(
      parsePlotConfig('{"type": "scatter", "title": "AQI", ' + AQI_PIECES + ', "data": [{"points": [[1, 30], [2, 80], [3, 120]]}]}'),
      "#e8e8e8",
    );
    expect(option.visualMap).toMatchObject({
      type: "piecewise",
      dimension: 1,
      textStyle: { color: "#e8e8e8" },
      pieces: [
        { max: 50, color: "#00e400", label: "优" },
        { min: 50, max: 100, color: "#ffff00", label: "良" },
        { min: 100, color: "#ff7e00", label: "轻度污染" },
      ],
    });
    // Pieces legend row sits below the axis labels.
    expect(option.grid).toMatchObject({ bottom: 64 });
  });

  it("stacks pieces legend above legend and zoom rows without overlap", () => {
    const option = buildPlotOption(
      parsePlotConfig(
        '{"type": "scatter", "zoom": true, ' +
          AQI_PIECES +
          ', "data": [{"name": "甲", "points": [[1, 30]]}, {"name": "乙", "points": [[2, 80]]}]}',
      ),
      "#111111",
    );
    expect(option.visualMap).toMatchObject({ bottom: 56 });
    expect(option.grid).toMatchObject({ bottom: 120 });
    expect(option.dataZoom).toMatchObject([{ type: "inside" }, { type: "slider", bottom: 28 }]);
    expect(option.legend).toMatchObject({ bottom: 0 });
  });

  it("colors bar values and line points by segment", () => {
    const bar = buildPlotOption(
      parsePlotConfig('{"type": "bar", "categories": ["甲", "乙"], ' + AQI_PIECES + ', "data": [{"values": [30, 120]}]}'),
      "#111111",
    );
    expect(bar.visualMap).toMatchObject({ type: "piecewise", dimension: 1 });
    const line = buildPlotOption(parsePlotConfig("{" + AQI_PIECES + ', "data": [{"points": [[0, 30], [1, 120]]}]}'), "#111111");
    expect(line.visualMap).toMatchObject({ type: "piecewise", dimension: 1, bottom: 0 });
    expect(line.grid).toMatchObject({ bottom: 44 });
  });

  it("replaces the continuous scale on calendar-heatmap and heatmap", () => {
    const calendar = buildPlotOption(
      parsePlotConfig('{"type": "calendar-heatmap", "year": 2026, ' + AQI_PIECES + ', "data": [{"dates": [["2026-01-01", 80]]}]}'),
      "#111111",
    );
    expect(calendar.visualMap).toMatchObject({ type: "piecewise", dimension: 1 });
    const heat = buildPlotOption(
      parsePlotConfig(
        '{"type": "heatmap", "categories": ["a"], "yCategories": ["x"], ' + AQI_PIECES + ', "data": [{"cells": [[0, 0, 80]]}]}',
      ),
      "#111111",
    );
    expect(heat.visualMap).toMatchObject({ type: "piecewise", dimension: 2 });
  });

  it("colors error caps by the point segment", () => {
    const option = buildPlotOption(
      parsePlotConfig('{"type": "scatter", ' + AQI_PIECES + ', "data": [{"points": [[1, 30], [2, 120]], "error": [5, 10]}]}'),
      "#111111",
    );
    const series = option.series as unknown as { markLine: { data: { lineStyle?: { color: string } }[][] } }[];
    expect(series[0].markLine.data[0][0].lineStyle).toEqual({ color: "#00e400" });
    expect(series[0].markLine.data[1][0].lineStyle).toEqual({ color: "#ff7e00" });
  });

  it("rejects invalid pieces and unsupported combinations", () => {
    expect(() => parsePlotConfig('{"type": "scatter", "pieces": [], "data": [{"points": [[1, 2]]}]}')).toThrow("pieces");
    expect(() => parsePlotConfig('{"type": "scatter", "pieces": [{"max": 50}], "data": [{"points": [[1, 2]]}]}')).toThrow("pieces");
    expect(() =>
      parsePlotConfig('{"type": "scatter", "pieces": [{"min": 100, "max": 50, "color": "red"}], "data": [{"points": [[1, 2]]}]}'),
    ).toThrow("pieces");
    expect(() => parsePlotConfig('{"type": "scatter", "pieces": [{"color": "red", "label": 3}], "data": [{"points": [[1, 2]]}]}')).toThrow(
      "pieces",
    );
    expect(() =>
      parsePlotConfig('{"type": "heatmap", "pieces": [{"color": "red"}], "colors": ["red"], "data": [{"cells": [[0, 0, 1]]}]}'),
    ).toThrow("colors");
    expect(() => parsePlotConfig('{"type": "funnel", "pieces": [{"color": "red"}], "data": [{"values": [1]}]}')).toThrow("pieces");
  });
});

describe("average line", () => {
  const averageOf = (option: ReturnType<typeof buildPlotOption>, index = 0) => {
    const series = option.series as unknown as {
      markLine?: {
        data: {
          type?: string;
          valueDim?: string;
          symbol?: string;
          label?: { show: boolean; position: string; color: string; formatter: (p: { value: number }) => string };
          lineStyle?: { color: string; type: string };
        }[];
      };
    }[];
    return series[index].markLine?.data.find((item) => !Array.isArray(item) && item.type === "average");
  };

  it("adds a dashed labeled average to a category line from the top-level switch", () => {
    const option = buildPlotOption(
      parsePlotConfig(
        '{"type": "line", "average": true, "categories": ["2026-12-01", "2026-12-02"], "data": [{"name": "AQI", "values": [40, 80]}]}',
      ),
      "#e8e8e8",
    );
    const average = averageOf(option);
    expect(average).toMatchObject({ type: "average", valueDim: "y" });
    expect(average?.lineStyle).toMatchObject({ color: "#e8e8e8", type: "dashed" });
    expect(average?.label).toMatchObject({ show: true, position: "insideEndTop", color: "#e8e8e8" });
    expect(average?.label?.formatter({ value: 60.456 })).toBe("avg 60.46");
    expect(average?.label?.formatter({ value: 60 })).toBe("avg 60");
  });

  it("lets a series switch win over the top level, both ways", () => {
    const option = buildPlotOption(
      parsePlotConfig(
        '{"type": "bar", "average": true, "categories": ["甲"], "data": [{"values": [10], "average": false}, {"values": [20]}]}',
      ),
      "#111111",
    );
    expect(averageOf(option, 0)).toBeUndefined();
    expect(averageOf(option, 1)).toBeDefined();
    const seriesOnly = buildPlotOption(
      parsePlotConfig('{"type": "scatter", "data": [{"points": [[1, 2]], "average": true, "color": "#ff0000"}]}'),
      "#111111",
    );
    expect(averageOf(seriesOnly)?.lineStyle).toMatchObject({ color: "#ff0000", type: "dashed" });
  });

  it("merges the average into the error-bar markLine without dropping caps", () => {
    const option = buildPlotOption(
      parsePlotConfig('{"type": "line", "categories": ["甲", "乙"], "data": [{"values": [10, 20], "error": [1, 2], "average": true}]}'),
      "#111111",
    );
    const series = option.series as unknown as { markLine: { symbol: string[]; label: { show: boolean }; data: unknown[] } }[];
    expect(series[0].markLine.symbol).toEqual(["none", "none"]);
    expect(series[0].markLine.label.show).toBe(false);
    expect(series[0].markLine.data).toHaveLength(3);
    expect(series[0].markLine.data[0]).toEqual([
      { coord: ["甲", 11], symbol: "rect", symbolSize: [12, 2] },
      { coord: ["甲", 9], symbol: "rect", symbolSize: [12, 2] },
    ]);
    expect(averageOf(option)).toBeDefined();
  });

  it("keeps the average in ink when pieces color the data", () => {
    const option = buildPlotOption(
      parsePlotConfig(
        '{"type": "line", "average": true, "pieces": [{"max": 50, "color": "#00e400"}], "categories": ["甲"], "data": [{"values": [30], "color": "#ff0000"}]}',
      ),
      "#e8e8e8",
    );
    expect(averageOf(option)?.lineStyle?.color).toBe("#e8e8e8");
  });

  it("rejects average on unsupported types and non-boolean switches", () => {
    expect(() => parsePlotConfig('{"type": "funnel", "average": true, "categories": ["甲"], "data": [{"values": [1]}]}')).toThrow(
      "average",
    );
    expect(() => parsePlotConfig('{"type": "race", "data": [{"points": [[1, 2]], "average": true}]}')).toThrow("average");
    expect(() => parsePlotConfig('{"average": "yes", "data": [{"fn": "x"}]}')).toThrow("average");
    expect(() => parsePlotConfig('{"data": [{"fn": "x", "average": 1}]}')).toThrow("average");
  });
});

describe("category line", () => {
  it("builds a category axis with thinned labels from categories and values", () => {
    const option = buildPlotOption(
      parsePlotConfig(
        '{"type": "line", "title": "AQI", "categories": ["2026-12-01", "2026-12-02", "2026-12-03"], "data": [{"name": "AQI", "values": [40, 80, 120], "smooth": true}]}',
      ),
      "#111111",
    );
    expect(option.xAxis).toMatchObject({
      type: "category",
      data: ["2026-12-01", "2026-12-02", "2026-12-03"],
      boundaryGap: false,
      axisLabel: { color: "#111111", hideOverlap: true, interval: "auto" },
    });
    expect(option.series).toMatchObject([{ type: "line", name: "AQI", data: [40, 80, 120], smooth: true, showSymbol: false }]);
    expect(option.yAxis).toMatchObject({ type: "value", scale: true });
  });

  it("works without an explicit type or categories", () => {
    const option = buildPlotOption(parsePlotConfig('{"data": [{"values": [3, 1, 4]}]}'), "#111111");
    expect(option.xAxis).toMatchObject({ type: "category", data: ["1", "2", "3"] });
    expect(option.series).toMatchObject([{ type: "line", data: [3, 1, 4] }]);
  });

  it("combines pieces, zoom, average, and the line switches", () => {
    const option = buildPlotOption(
      parsePlotConfig(
        '{"type": "line", "zoom": true, "average": true, "pieces": [{"max": 50, "color": "#00e400", "label": "优"}, {"min": 50, "color": "#ffff00", "label": "良"}], "categories": ["2026-12-01", "2026-12-02"], "data": [{"name": "AQI", "values": [40, 80], "area": true, "stack": "total"}, {"name": "对照", "values": [10, 20], "step": "middle", "stack": "total"}]}',
      ),
      "#111111",
    );
    expect(option.visualMap).toMatchObject({ type: "piecewise", dimension: 1, bottom: 56 });
    expect(option.dataZoom).toMatchObject([{ type: "inside" }, { type: "slider", bottom: 28 }]);
    expect(option.legend).toMatchObject({ bottom: 0 });
    expect(option.grid).toMatchObject({ bottom: 120 });
    expect(option.series).toMatchObject([
      { areaStyle: { opacity: 0.25 }, stack: "total" },
      { step: "middle", stack: "total" },
    ]);
  });

  it("anchors a series label on a category", () => {
    const option = buildPlotOption(
      parsePlotConfig('{"categories": ["甲", "乙"], "data": [{"values": [10, 20], "label": {"text": "峰值", "at": [1, 20]}}]}'),
      "#111111",
    );
    expect(option.series).toMatchObject([{ markPoint: { data: [{ name: "峰值", coord: ["乙", 20] }] } }]);
    expect(() => parsePlotConfig('{"categories": ["甲"], "data": [{"values": [10], "label": {"at": [5, 10]}}]}')).toThrow("label");
  });

  it("rejects mixing values with numeric series and other mismatches", () => {
    expect(() => parsePlotConfig('{"categories": ["甲"], "data": [{"values": [1]}, {"fn": "x"}]}')).toThrow("mix");
    expect(() => parsePlotConfig('{"categories": ["甲"], "data": [{"points": [[0, 1]]}]}')).toThrow("categories need values");
    expect(() => parsePlotConfig('{"categories": ["甲", "乙"], "data": [{"values": [1]}]}')).toThrow("one entry per category");
    expect(() => parsePlotConfig('{"categories": [], "data": [{"values": [1]}]}')).toThrow("empty");
    expect(() => parsePlotConfig('{"categories": ["甲"], "x": [0, 1], "data": [{"values": [1]}]}')).toThrow("x range");
  });

  it("keeps numeric fn and points lines on value axes", () => {
    const fn = buildPlotOption(parsePlotConfig('{"data": [{"fn": "x", "average": true}], "x": [-3, 3], "y": [-3, 3]}'), "#111111");
    expect(fn.xAxis).toMatchObject({ type: "value", min: -3, max: 3 });
    const points = buildPlotOption(parsePlotConfig('{"data": [{"points": [[0, 1], [1, 2]]}]}'), "#111111");
    expect(points.xAxis).toMatchObject({ type: "value" });
  });
});
