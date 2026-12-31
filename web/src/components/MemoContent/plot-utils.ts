import type { EChartsOption } from "echarts";
import { Parser } from "expr-eval";

/**
 * Config format for ```plot code blocks, rendered with ECharts.
 *
 * {
 *   "data": [
 *     { "fn": "abs(x)", "color": "#2563eb" },
 *     { "fn": "x", "color": "#9ca3af", "dashed": true }
 *   ],
 *   "x": [-3, 3],
 *   "y": [-3, 3]
 * }
 *
 * Each series draws exactly one of:
 * - fn: y = f(x), sampled over the x-axis range (or the series range)
 * - x + y: parametric curve (x(t), y(t)), t over the series range (default [0, 2*pi])
 * - r: polar curve r(theta), theta over the series range (default [0, 2*pi])
 * - points: an explicit list of [x, y] pairs
 *
 * Expressions are evaluated with expr-eval (no eval()), with x / t / theta in
 * scope plus pi and e. A series that hits a non-finite value or jumps by more
 * than the full y-axis range in one step is split there, so asymptotes such
 * as 1/x do not draw a line across the gap.
 *
 * The top-level `type` selects the chart kind (default "line"):
 * - "line": function/points series on numeric axes, or — when the config
 *   carries `categories` (or a series carries `values`) — a category line
 *   like the official line-aqi example: `categories` are the x labels
 *   (dates, months, ...), each series carries `values` of the same
 *   length. The two input forms cannot be mixed in one plot.
 * - "bar": category bars; config carries `categories`, each series `values`
 * - "scatter": each series carries `points`
 * - "race": animated line race; each series carries `points` and `name`,
 *   end labels follow the line tips, `duration` sets the animation in ms
 * - "bar-race": animated ranking bars; config carries `categories` (names)
 *   and `frames` ([{ "label": "2020", "values": [...] }, ...]), `duration`
 *   is the total animation time in ms
 * - "calendar": GitHub-style check-in bubbles on a year calendar; config
 *   carries `year` (and optional `month` for a single month), each series
 *   `dates` ([["2026-01-01", 3], ...])
 * - "calendar-heatmap": same data as "calendar", drawn as heat cells;
 *   top-level `colors` overrides the color scale, series `color` the bubbles
 *   Both calendar types take `orient`: "horizontal" puts the weekday
 *   labels across the top with weeks as rows (wall-calendar style, the
 *   natural single-month look); the default "vertical" puts them down
 *   the left with weeks as columns (GitHub style).
 * - "heatmap": config carries `categories` (x) and `yCategories` (y), each
 *   series `cells` ([[xIndex, yIndex, value], ...])
 * - "funnel": config carries `categories`, each series `values`
 * - "boxplot": config carries `categories`, each series `groups` (one raw
 *   data array per category); the five-number summary and outliers are
 *   computed here, outliers drawn as scatter points
 *
 * Experimental-data extras:
 * - series `error`: per-point error bars for scatter, bar, and line
 *   (points) series; each entry is a symmetric +/- value or a
 *   [lower, upper] deviation pair, drawn as markLines with caps
 * - top-level `zoom: true`: inside + slider dataZoom on cartesian plots
 *   (line, scatter, bar, boxplot); ignored on calendar, heatmap, funnel,
 *   and the animated race types
 * - `average: true`: dashed average line (markLine) with its value
 *   labeled, on line, bar, and scatter series. Set it on a series for
 *   just that series, or at the top level for every series; a series
 *   `average: false` opts back out of the top-level switch. Combines
 *   with `error` bars on the same series.
 *
 * Top-level `pieces` colors values by range (the official AQI scatter
 * look): [{ "max": 50, "color": "#00e400", "label": "优" },
 * { "min": 50, "max": 100, "color": "#ffff00", "label": "良" }, ...].
 * min/max are optional, color is required, label optional. Applies to
 * scatter, bar, and line (by y/value), calendar-heatmap (by value), and
 * heatmap (by cell value), replacing the continuous `colors` scale.
 *
 * Line series switches: `smooth`, `area` (fill under the line), `step`
 * (true or "start"/"middle"/"end"), and `stack` (group name for stacking).
 *
 * A series can also carry a `label` to show its formula beside the line
 * (an ECharts markPoint): { "text": "y = |x|", "at": [0, 0], "position": "top" }.
 * text defaults to the series name, at defaults to the last sampled point,
 * position defaults to "top". Omit label (or set it to false) for no label.
 */

export interface PlotSeriesLabelConfig {
  text?: string;
  at?: [number, number];
  position?: "top" | "bottom" | "left" | "right";
}

export interface PlotSeriesConfig {
  fn?: string;
  x?: string;
  y?: string;
  r?: string;
  points?: [number, number][];
  values?: number[];
  dates?: [string, number][];
  cells?: [number, number, number][];
  groups?: number[][];
  error?: (number | [number, number])[];
  average?: boolean;
  name?: string;
  color?: string;
  dashed?: boolean;
  smooth?: boolean;
  area?: boolean;
  step?: boolean | "start" | "middle" | "end";
  stack?: string;
  width?: number;
  range?: [number, number];
  samples?: number;
  label?: PlotSeriesLabelConfig | false;
}

export type PlotChartType =
  "line" | "bar" | "scatter" | "race" | "bar-race" | "calendar" | "calendar-heatmap" | "heatmap" | "funnel" | "boxplot";

export interface PlotPiece {
  min?: number;
  max?: number;
  color: string;
  label?: string;
}

export interface PlotFrame {
  label: string;
  values: number[];
}

export interface PlotConfig {
  type?: PlotChartType;
  categories?: string[];
  yCategories?: string[];
  frames?: PlotFrame[];
  year?: number;
  month?: number;
  colors?: string[];
  pieces?: PlotPiece[];
  duration?: number;
  data: PlotSeriesConfig[];
  x?: [number, number];
  y?: [number, number];
  title?: string;
  height?: number;
  zoom?: boolean;
  average?: boolean;
  // Calendar only: "horizontal" puts the weekday labels across the top
  // with weeks as rows (wall-calendar style); "vertical" (default) puts
  // them down the left with weeks as columns (GitHub style). Note this
  // names the weekday axis, so it maps to the opposite ECharts
  // calendar orient value.
  orient?: "horizontal" | "vertical";
}

export type SampledPoint = [number, number] | null;

export const DEFAULT_PLOT_HEIGHT = 400;
const DEFAULT_SAMPLES = 200;
const MIN_SAMPLES = 10;
const MAX_SAMPLES = 2000;
const DEFAULT_X_RANGE: [number, number] = [-10, 10];
const DEFAULT_Y_RANGE: [number, number] = [-10, 10];
const DEFAULT_PARAM_RANGE: [number, number] = [0, 2 * Math.PI];

const parser = new Parser();

const isRange = (value: unknown): value is [number, number] =>
  Array.isArray(value) &&
  value.length === 2 &&
  typeof value[0] === "number" &&
  typeof value[1] === "number" &&
  Number.isFinite(value[0]) &&
  Number.isFinite(value[1]) &&
  value[0] < value[1];

const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

const isPoint = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length === 2 && isFiniteNumber(value[0]) && isFiniteNumber(value[1]);

const parseSeries = (item: unknown, index: number): PlotSeriesConfig => {
  const label = "plot series " + (index + 1);
  if (typeof item !== "object" || item === null || Array.isArray(item)) {
    throw new Error(label + " must be an object");
  }
  const obj = item as Record<string, unknown>;
  const hasFn = typeof obj.fn === "string";
  const hasParam = typeof obj.x === "string" || typeof obj.y === "string";
  const hasPolar = typeof obj.r === "string";
  const hasPoints = obj.points !== undefined;
  const hasValues = obj.values !== undefined;
  const hasDates = obj.dates !== undefined;
  const hasCells = obj.cells !== undefined;
  const hasGroups = obj.groups !== undefined;
  const kindCount = [hasFn, hasParam, hasPolar, hasPoints, hasValues, hasDates, hasCells, hasGroups].filter(Boolean).length;
  if (kindCount !== 1) {
    throw new Error(label + " needs exactly one of fn, x + y, r, points, values, dates, cells, or groups");
  }
  if (
    hasGroups &&
    (!Array.isArray(obj.groups) ||
      obj.groups.length === 0 ||
      obj.groups.some((g) => !Array.isArray(g) || g.length === 0 || g.some((v) => !isFiniteNumber(v))))
  ) {
    throw new Error(label + " groups must be a non-empty array of non-empty number arrays");
  }
  if (
    obj.error !== undefined &&
    (!Array.isArray(obj.error) ||
      obj.error.length === 0 ||
      obj.error.some(
        (e) => !(isFiniteNumber(e) && e >= 0) && !(Array.isArray(e) && e.length === 2 && e.every((v) => isFiniteNumber(v) && v >= 0)),
      ))
  ) {
    throw new Error(label + " error must be non-negative numbers or [lower, upper] pairs");
  }
  if (hasValues && (!Array.isArray(obj.values) || obj.values.length === 0 || obj.values.some((v) => !isFiniteNumber(v)))) {
    throw new Error(label + " values must be a non-empty array of finite numbers");
  }
  if (
    hasDates &&
    (!Array.isArray(obj.dates) ||
      obj.dates.some((d) => !Array.isArray(d) || d.length !== 2 || typeof d[0] !== "string" || !isFiniteNumber(d[1])))
  ) {
    throw new Error(label + " dates must be [date, value] pairs");
  }
  if (
    hasCells &&
    (!Array.isArray(obj.cells) || obj.cells.some((c) => !Array.isArray(c) || c.length !== 3 || c.some((v) => !isFiniteNumber(v))))
  ) {
    throw new Error(label + " cells must be [xIndex, yIndex, value] triples");
  }
  if (hasFn && (typeof obj.fn !== "string" || obj.fn.trim().length === 0)) {
    throw new Error(label + " fn must be a non-empty expression");
  }
  if (hasParam && (typeof obj.x !== "string" || typeof obj.y !== "string")) {
    throw new Error(label + " parametric series needs both x and y");
  }
  if (hasPolar && (typeof obj.r !== "string" || obj.r.trim().length === 0)) {
    throw new Error(label + " r must be a non-empty expression");
  }
  if (hasPoints) {
    if (
      !Array.isArray(obj.points) ||
      obj.points.some((p) => !Array.isArray(p) || p.length !== 2 || !isFiniteNumber(p[0]) || !isFiniteNumber(p[1]))
    ) {
      throw new Error(label + " points must be [x, y] pairs of finite numbers");
    }
  }
  if (obj.average !== undefined && typeof obj.average !== "boolean") {
    throw new Error(label + " average must be a boolean");
  }
  if (obj.name !== undefined && typeof obj.name !== "string") {
    throw new Error(label + " name must be a string");
  }
  if (obj.color !== undefined && typeof obj.color !== "string") {
    throw new Error(label + " color must be a string");
  }
  if (obj.dashed !== undefined && typeof obj.dashed !== "boolean") {
    throw new Error(label + " dashed must be a boolean");
  }
  if (obj.smooth !== undefined && typeof obj.smooth !== "boolean") {
    throw new Error(label + " smooth must be a boolean");
  }
  if (obj.area !== undefined && typeof obj.area !== "boolean") {
    throw new Error(label + " area must be a boolean");
  }
  if (obj.step !== undefined && typeof obj.step !== "boolean" && !["start", "middle", "end"].includes(obj.step as string)) {
    throw new Error(label + " step must be a boolean or start, middle, or end");
  }
  if (obj.stack !== undefined && typeof obj.stack !== "string") {
    throw new Error(label + " stack must be a string");
  }
  if (obj.width !== undefined && (!isFiniteNumber(obj.width) || obj.width <= 0)) {
    throw new Error(label + " width must be a positive number");
  }
  if (obj.range !== undefined && !isRange(obj.range)) {
    throw new Error(label + " range must be [min, max] with min < max");
  }
  if (obj.samples !== undefined && !isFiniteNumber(obj.samples)) {
    throw new Error(label + " samples must be a number");
  }
  if (obj.label !== undefined && obj.label !== false) {
    if (typeof obj.label !== "object" || obj.label === null || Array.isArray(obj.label)) {
      throw new Error(label + " label must be an object");
    }
    const lab = obj.label as Record<string, unknown>;
    if (lab.text !== undefined && (typeof lab.text !== "string" || lab.text.trim().length === 0)) {
      throw new Error(label + " label text must be a non-empty string");
    }
    if (lab.at !== undefined && !isPoint(lab.at)) {
      throw new Error(label + " label at must be [x, y]");
    }
    if (lab.position !== undefined && (typeof lab.position !== "string" || !["top", "bottom", "left", "right"].includes(lab.position))) {
      throw new Error(label + " label position must be top, bottom, left, or right");
    }
  }
  return obj as unknown as PlotSeriesConfig;
};

export const parsePlotConfig = (code: string): PlotConfig => {
  let raw: unknown;
  try {
    raw = JSON.parse(code);
  } catch {
    throw new Error("plot block is not valid JSON");
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error("plot config must be a JSON object");
  }
  const obj = raw as Record<string, unknown>;
  if (obj.data !== undefined && !Array.isArray(obj.data)) {
    throw new Error("plot data must be an array");
  }
  if ((obj.data === undefined || obj.data.length === 0) && obj.type !== "bar-race") {
    throw new Error("plot config needs a non-empty data array");
  }
  const config: PlotConfig = { data: (obj.data ?? []).map((item, index) => parseSeries(item, index)) };
  if (obj.type !== undefined) {
    if (
      typeof obj.type !== "string" ||
      !["line", "bar", "scatter", "race", "bar-race", "calendar", "calendar-heatmap", "heatmap", "funnel", "boxplot"].includes(obj.type)
    ) {
      throw new Error("plot type must be line, bar, scatter, race, bar-race, calendar, calendar-heatmap, heatmap, funnel, or boxplot");
    }
    config.type = obj.type as PlotChartType;
  }
  if (obj.categories !== undefined) {
    if (!Array.isArray(obj.categories) || obj.categories.some((c) => typeof c !== "string")) {
      throw new Error("plot categories must be an array of strings");
    }
    config.categories = obj.categories;
  }
  if (obj.duration !== undefined) {
    if (!isFiniteNumber(obj.duration) || obj.duration <= 0) {
      throw new Error("plot duration must be a positive number");
    }
    config.duration = obj.duration;
  }
  if (obj.yCategories !== undefined) {
    if (!Array.isArray(obj.yCategories) || obj.yCategories.some((c) => typeof c !== "string")) {
      throw new Error("plot yCategories must be an array of strings");
    }
    config.yCategories = obj.yCategories;
  }
  if (obj.frames !== undefined) {
    if (
      !Array.isArray(obj.frames) ||
      obj.frames.length === 0 ||
      obj.frames.some(
        (f) =>
          typeof f !== "object" ||
          f === null ||
          typeof (f as PlotFrame).label !== "string" ||
          !Array.isArray((f as PlotFrame).values) ||
          (f as PlotFrame).values.some((v) => !isFiniteNumber(v)),
      )
    ) {
      throw new Error("plot frames must be [{label, values}] with finite numbers");
    }
    config.frames = obj.frames as PlotFrame[];
  }
  if (obj.year !== undefined) {
    if (!isFiniteNumber(obj.year)) {
      throw new Error("plot year must be a number");
    }
    config.year = obj.year;
  }
  if (obj.colors !== undefined) {
    if (!Array.isArray(obj.colors) || obj.colors.length === 0 || obj.colors.some((c) => typeof c !== "string")) {
      throw new Error("plot colors must be a non-empty array of strings");
    }
    config.colors = obj.colors;
  }
  if (obj.pieces !== undefined) {
    if (
      !Array.isArray(obj.pieces) ||
      obj.pieces.length === 0 ||
      obj.pieces.some((piece) => {
        if (typeof piece !== "object" || piece === null || Array.isArray(piece)) {
          return true;
        }
        const item = piece as Record<string, unknown>;
        return (
          typeof item.color !== "string" ||
          item.color.trim().length === 0 ||
          (item.label !== undefined && typeof item.label !== "string") ||
          (item.min !== undefined && !isFiniteNumber(item.min)) ||
          (item.max !== undefined && !isFiniteNumber(item.max)) ||
          (isFiniteNumber(item.min) && isFiniteNumber(item.max) && item.min >= item.max)
        );
      })
    ) {
      throw new Error("plot pieces must be [{min?, max?, color, label?}] with min < max");
    }
    if (obj.colors !== undefined) {
      throw new Error("plot pieces and colors cannot be combined");
    }
    config.pieces = obj.pieces as PlotPiece[];
  }
  if (obj.month !== undefined) {
    if (!isFiniteNumber(obj.month) || obj.month < 1 || obj.month > 12) {
      throw new Error("plot month must be between 1 and 12");
    }
    config.month = obj.month;
  }
  if ((config.type === "bar" || config.type === "funnel") && config.data.some((series) => series.values === undefined)) {
    throw new Error(config.type + " plot series need values");
  }
  if (config.type === "bar-race" && (config.frames === undefined || config.categories === undefined)) {
    throw new Error("bar-race plot needs categories and frames");
  }
  if ((config.type === "calendar" || config.type === "calendar-heatmap") && config.data.some((series) => series.dates === undefined)) {
    throw new Error(config.type + " plot series need dates");
  }
  if (config.type === "heatmap" && config.data.some((series) => series.cells === undefined)) {
    throw new Error("heatmap plot series need cells");
  }
  if ((config.type === "scatter" || config.type === "race") && config.data.some((series) => series.points === undefined)) {
    throw new Error(config.type + " plot series need points");
  }
  if (config.type === "boxplot" && config.data.some((series) => series.groups === undefined)) {
    throw new Error("boxplot plot series need groups");
  }
  if (
    config.pieces !== undefined &&
    config.type !== undefined &&
    !["line", "bar", "scatter", "calendar-heatmap", "heatmap"].includes(config.type)
  ) {
    throw new Error("plot pieces need a scatter, bar, line, calendar-heatmap, or heatmap plot");
  }
  for (const series of config.data) {
    if (series.error === undefined) {
      continue;
    }
    const expected = series.points?.length ?? series.values?.length;
    if (expected === undefined || (config.type !== undefined && !["line", "scatter", "bar"].includes(config.type))) {
      throw new Error("plot error bars need a scatter, bar, or line points series");
    }
    if (series.error.length !== expected) {
      throw new Error("plot error must have one entry per point or value");
    }
  }
  if (obj.zoom !== undefined) {
    if (typeof obj.zoom !== "boolean") {
      throw new Error("plot zoom must be a boolean");
    }
    config.zoom = obj.zoom;
  }
  if (obj.average !== undefined) {
    if (typeof obj.average !== "boolean") {
      throw new Error("plot average must be a boolean");
    }
    config.average = obj.average;
  }
  if (obj.orient !== undefined) {
    if (obj.orient !== "horizontal" && obj.orient !== "vertical") {
      throw new Error('plot orient must be "horizontal" or "vertical"');
    }
    if (config.type !== "calendar" && config.type !== "calendar-heatmap") {
      throw new Error("plot orient needs a calendar or calendar-heatmap plot");
    }
    config.orient = obj.orient;
  }
  if (obj.x !== undefined) {
    if (!isRange(obj.x)) {
      throw new Error("plot x must be [min, max] with min < max");
    }
    config.x = obj.x;
  }
  if (obj.y !== undefined) {
    if (!isRange(obj.y)) {
      throw new Error("plot y must be [min, max] with min < max");
    }
    config.y = obj.y;
  }
  if (obj.title !== undefined) {
    if (typeof obj.title !== "string") {
      throw new Error("plot title must be a string");
    }
    config.title = obj.title;
  }
  if (obj.height !== undefined) {
    if (!isFiniteNumber(obj.height) || obj.height < 100 || obj.height > 1200) {
      throw new Error("plot height must be a number between 100 and 1200");
    }
    config.height = obj.height;
  }
  const isLine = config.type === undefined || config.type === "line";
  if (isLine) {
    const hasValues = config.data.some((series) => series.values !== undefined);
    if (hasValues && config.data.some((series) => series.values === undefined)) {
      throw new Error("line plot cannot mix values series with fn, points, or other series kinds");
    }
    if (config.categories !== undefined && !hasValues) {
      throw new Error("line plot categories need values series; use points or fn without categories for a numeric x-axis");
    }
    if (hasValues) {
      if (config.categories !== undefined && config.categories.length === 0) {
        throw new Error("line plot categories must not be empty");
      }
      if (config.x !== undefined) {
        throw new Error("line plot categories cannot be combined with a numeric x range");
      }
      if (config.categories !== undefined && config.data.some((series) => (series.values ?? []).length !== config.categories?.length)) {
        throw new Error("line plot values must have one entry per category");
      }
      for (const series of config.data) {
        if (series.label && series.label.at !== undefined) {
          const [index] = series.label.at;
          if (!Number.isInteger(index) || index < 0 || index >= (series.values ?? []).length) {
            throw new Error("line plot label at x must be a category index within the values");
          }
        }
      }
    }
  }
  if (
    (config.average || config.data.some((series) => series.average)) &&
    config.type !== undefined &&
    !["line", "bar", "scatter"].includes(config.type)
  ) {
    throw new Error("plot average needs a line, bar, or scatter plot");
  }
  return config;
};

const sampleCount = (series: PlotSeriesConfig): number => {
  const n = series.samples ?? DEFAULT_SAMPLES;
  if (!Number.isFinite(n)) {
    return DEFAULT_SAMPLES;
  }
  return Math.min(MAX_SAMPLES, Math.max(MIN_SAMPLES, Math.round(n)));
};

const evaluate = (expr: ReturnType<Parser["parse"]>, scope: Record<string, number>): number => {
  try {
    const value = expr.evaluate(scope);
    return typeof value === "number" ? value : Number.NaN;
  } catch {
    return Number.NaN;
  }
};

/** Sample one series into chart points; null breaks the line (asymptotes, gaps). */
export const sampleSeries = (series: PlotSeriesConfig, xRange: [number, number], yRange: [number, number]): SampledPoint[] => {
  if (series.points !== undefined) {
    return series.points.map(([px, py]): SampledPoint => [px, py]);
  }
  const n = sampleCount(series);
  const ySpan = yRange[1] - yRange[0];
  if (series.fn !== undefined) {
    const expr = parser.parse(series.fn);
    const [x0, x1] = series.range ?? xRange;
    const points: SampledPoint[] = [];
    let prevY: number | null = null;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const y = evaluate(expr, { x, pi: Math.PI, e: Math.E });
      if (!Number.isFinite(y) || (prevY !== null && Math.abs(y - prevY) > ySpan)) {
        points.push(null);
        prevY = null;
      } else {
        points.push([x, y]);
        prevY = y;
      }
    }
    return points;
  }
  if (series.x !== undefined && series.y !== undefined) {
    const exprX = parser.parse(series.x);
    const exprY = parser.parse(series.y);
    const [t0, t1] = series.range ?? DEFAULT_PARAM_RANGE;
    const points: SampledPoint[] = [];
    for (let i = 0; i <= n; i++) {
      const t = t0 + ((t1 - t0) * i) / n;
      const x = evaluate(exprX, { t, pi: Math.PI, e: Math.E });
      const y = evaluate(exprY, { t, pi: Math.PI, e: Math.E });
      points.push(Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null);
    }
    return points;
  }
  if (series.r !== undefined) {
    const expr = parser.parse(series.r);
    const [t0, t1] = series.range ?? DEFAULT_PARAM_RANGE;
    const points: SampledPoint[] = [];
    for (let i = 0; i <= n; i++) {
      const theta = t0 + ((t1 - t0) * i) / n;
      const r = evaluate(expr, { theta, pi: Math.PI, e: Math.E });
      points.push(Number.isFinite(r) ? [r * Math.cos(theta), r * Math.sin(theta)] : null);
    }
    return points;
  }
  throw new Error("plot series needs exactly one of fn, x + y, r, or points");
};

const lastFinitePoint = (points: SampledPoint[]): [number, number] | null => {
  for (let i = points.length - 1; i >= 0; i--) {
    const point = points[i];
    if (point !== null) {
      return point;
    }
  }
  return null;
};

/** Line-side label for one series, rendered as an ECharts markPoint. */
const buildSeriesLabel = (
  series: PlotSeriesConfig,
  data: SampledPoint[],
  seriesName: string,
  ink: string,
  anchorOverride?: [number | string, number],
) => {
  if (series.label === undefined || series.label === false) {
    return null;
  }
  const anchor = anchorOverride ?? series.label.at ?? lastFinitePoint(data);
  if (anchor === null) {
    return null;
  }
  const text = series.label.text ?? seriesName;
  // Note: symbol "none" hides the whole markPoint including its label in
  // ECharts 5.5.1, so use a transparent circle instead: the dot is invisible
  // but the element (and its label) still renders.
  return {
    symbol: "circle",
    symbolSize: 10,
    itemStyle: { color: "transparent" },
    silent: true,
    label: {
      show: true,
      formatter: text,
      // Without a series color the label would keep ECharts' dark default
      // text color and vanish on a dark background.
      color: series.color ?? ink,
      fontStyle: "italic" as const,
      fontSize: 14,
      position: series.label.position ?? "top",
    },
    data: [{ name: text, coord: anchor }],
  };
};

/** Optional line-series switches shared by line and race plots. */
const lineSeriesExtras = (series: PlotSeriesConfig) => ({
  ...(series.smooth ? { smooth: true } : {}),
  ...(series.area ? { areaStyle: series.color ? { color: series.color, opacity: 0.25 } : { opacity: 0.25 } } : {}),
  ...(series.step ? { step: series.step === true ? ("start" as const) : series.step } : {}),
  ...(series.stack ? { stack: series.stack } : {}),
});

export interface PlotTooltipColors {
  background: string;
  foreground: string;
  border: string;
}

/**
 * Same color at a given opacity, for fills/borders that must stay subtle
 * in both themes. Handles the forms colors arrive in here: hex (config),
 * rgb()/rgba() (computed style), anything else passes through unchanged.
 */
export const withAlpha = (color: string, alpha: number): string => {
  const hex = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16));
    return "rgba(" + r + ", " + g + ", " + b + ", " + alpha + ")";
  }
  const rgb = color.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
  if (rgb) {
    return "rgba(" + rgb[1] + ", " + rgb[2] + ", " + rgb[3] + ", " + alpha + ")";
  }
  return color;
};

/**
 * Heat color scales. The light ramp's near-white low end glares on a dark
 * background, so dark mode gets its own ramp anchored near the dark
 * surface color (GitHub's dark contribution scale).
 */
export const heatRamp = (dark: boolean): string[] =>
  dark ? ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"] : ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"];

/** ECharts 6 default series palette, for series ECharts colors itself. */
const SERIES_PALETTE = ["#5070dd", "#b6d634", "#505372", "#ff994d", "#0ca8df", "#ffd10a", "#fb628b", "#785db0"];

/** Linear-interpolation quantile of a sorted array, q in [0, 1]. */
const quantile = (sorted: number[], q: number): number => {
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return sorted[base + 1] !== undefined ? sorted[base] + rest * (sorted[base + 1] - sorted[base]) : sorted[base];
};

export interface BoxStats {
  /** [whiskerLow, Q1, median, Q3, whiskerHigh] in ECharts boxplot order. */
  five: [number, number, number, number, number];
  outliers: number[];
}

/** Five-number summary with 1.5*IQR fences; points outside are outliers. */
export const boxStats = (values: number[]): BoxStats => {
  const sorted = [...values].sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25);
  const median = quantile(sorted, 0.5);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  const lowFence = q1 - 1.5 * iqr;
  const highFence = q3 + 1.5 * iqr;
  const inside = sorted.filter((v) => v >= lowFence && v <= highFence);
  return {
    five: [inside[0], q1, median, q3, inside[inside.length - 1]],
    outliers: sorted.filter((v) => v < lowFence || v > highFence),
  };
};

/** Segment color for a value: first piece whose [min, max] contains it. */
const pieceColor = (pieces: PlotPiece[], value: number): string | undefined =>
  pieces.find((piece) => (piece.min === undefined || value >= piece.min) && (piece.max === undefined || value <= piece.max))?.color;

/**
 * Piecewise visualMap for top-level `pieces`: colors by value range and
 * shows the segment legend. `dimension` is the data index holding the
 * value (scatter/line/calendar/bar: 1, heatmap: 2; bar values sit in
 * dimension 1 behind the category dimension).
 */
const piecesVisualMap = (config: PlotConfig, ink: string, dimension: number, bottom: number) =>
  config.pieces
    ? {
        visualMap: {
          type: "piecewise" as const,
          pieces: config.pieces,
          dimension,
          orient: "horizontal" as const,
          left: "center" as const,
          bottom,
          // Compact items so a six-segment legend (AQI levels) fits a
          // phone-width card without clipping the last label.
          itemWidth: 12,
          itemHeight: 12,
          itemGap: 4,
          textStyle: { color: ink, fontSize: 11 },
          outOfRange: { color: withAlpha(ink, 0.25) },
        },
      }
    : {};

/** Whether a series draws its average line: series switch wins over top-level. */
const averageEnabled = (config: PlotConfig, series: PlotSeriesConfig): boolean => series.average ?? config.average ?? false;

/** Average label value: at most two decimals, no trailing zeros. */
const formatAverage = (value: unknown): string => {
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? String(Math.round(num * 100) / 100) : "";
};

/**
 * Error bars and the average line share one markLine per series (ECharts
 * allows only one): error bars are vertical segments whose end symbols
 * are flat rects reading as caps, the average is a dashed horizontal
 * line with its value labeled inside the top-right of the grid, clear
 * of the title and the bottom legend rows. Silent, so tooltips keep
 * reporting the data point itself.
 */
const seriesMarkLine = (config: PlotConfig, series: PlotSeriesConfig, coords: [number | string, number][], ink: string) => {
  const average = averageEnabled(config, series);
  if (!series.error && !average) {
    return undefined;
  }
  const errorData = (series.error ? coords : []).map(([x, y], i) => {
    const entry = series.error?.[i] ?? 0;
    const [lower, upper] = Array.isArray(entry) ? entry : [entry, entry];
    // With pieces the caps follow the point's segment color, like the
    // point itself; the markLine as a whole is not visual-mapped.
    const color = config.pieces ? pieceColor(config.pieces, y) : undefined;
    // Caps live on the endpoints, not the top level: a top-level symbol
    // also stamps rect ticks on the average line's ends, and a per-item
    // symbol on the average entry does not override it (real-browser
    // check).
    const cap = { symbol: "rect" as const, symbolSize: [12, 2] as [number, number] };
    return [
      { coord: [x, y + upper], ...cap, ...(color ? { lineStyle: { color } } : {}) },
      { coord: [x, y - lower], ...cap },
    ] as [
      { coord: [string | number, number]; symbol: "rect"; symbolSize: [number, number]; lineStyle?: { color: string } },
      { coord: [string | number, number]; symbol: "rect"; symbolSize: [number, number] },
    ];
  });
  // With pieces the data itself is segment-colored, so the average line
  // takes the ink color to stay distinct from every segment; otherwise
  // it follows the series color.
  const averageColor = config.pieces ? ink : (series.color ?? ink);
  const averageData = average
    ? [
        {
          type: "average" as const,
          name: "avg",
          valueDim: "y",
          label: {
            show: true,
            position: "insideEndTop" as const,
            formatter: (params: { value?: unknown }) => "avg " + formatAverage(params.value),
            color: ink,
            fontSize: 11,
            fontWeight: "bold" as const,
          },
          lineStyle: { color: averageColor, width: 1.5, type: "dashed" as const, opacity: 0.9 },
        },
      ]
    : [];
  return {
    silent: true,
    symbol: ["none", "none"] as ["none", "none"],
    label: { show: false },
    lineStyle: { color: series.color ?? ink, width: 1.5, type: "solid" as const },
    data: [...errorData, ...averageData],
  };
};

/**
 * Round an extent outward to a "nice" tick step (1/2/5 x 10^n, d3-style)
 * so axis labels land on round numbers instead of the raw padded values
 * (343.05, 11.95). The step scales with the data magnitude, so small
 * values keep their decimals instead of collapsing to 0/1.
 */
const niceExtent = (low: number, high: number): { min: number; max: number } => {
  const span = high - low || Math.max(Math.abs(high), 1);
  const rawStep = span / 5;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const error = rawStep / magnitude;
  const factor = error >= Math.sqrt(50) ? 10 : error >= Math.sqrt(10) ? 5 : error >= Math.sqrt(2) ? 2 : 1;
  const step = factor * magnitude;
  const clean = (value: number) => Number(value.toFixed(10));
  let min = clean(Math.floor(low / step) * step);
  let max = clean(Math.ceil(high / step) * step);
  // Positive data should not grow a negative axis floor (or vice versa)
  // just because the nice step overshoots past zero.
  if (low >= 0 && min < 0) {
    min = 0;
  }
  if (high <= 0 && max > 0) {
    max = 0;
  }
  if (min === max) {
    max = clean(min + step);
  }
  return { min, max };
};

/**
 * Y-axis extent covering error-bar endpoints. ECharts drops a markLine
 * segment whose endpoint lies outside the axis extent instead of clipping
 * it, so the extent has to include the caps explicitly. The raw extent is
 * padded slightly, then rounded outward to nice tick values.
 */
const errorYExtent = (config: PlotConfig, includeZero: boolean): { min: number; max: number } | undefined => {
  if (config.y || !config.data.some((series) => series.error)) {
    return undefined;
  }
  let low = includeZero ? 0 : Number.POSITIVE_INFINITY;
  let high = includeZero ? 0 : Number.NEGATIVE_INFINITY;
  for (const series of config.data) {
    const ys = series.points ? series.points.map(([, y]) => y) : (series.values ?? []);
    ys.forEach((y, i) => {
      const entry = series.error?.[i] ?? 0;
      const [lower, upper] = Array.isArray(entry) ? entry : [entry, entry];
      low = Math.min(low, y - lower);
      high = Math.max(high, y + upper);
    });
  }
  const pad = Math.max((high - low) * 0.02, Number.EPSILON);
  const extent = niceExtent(low - pad, high + pad);
  return { min: includeZero && low >= 0 ? 0 : extent.min, max: includeZero && high <= 0 ? 0 : extent.max };
};

/**
 * Zoom slider as a translucent veil over the data thumbnail, like the
 * official examples: a see-through selection window instead of a solid
 * block. Colors derive from the theme accent, which PlotBlock passes in
 * already normalized to rgb() (the raw token is oklch(), which ECharts
 * cannot parse and withAlpha cannot add alpha to). The accent is a deep
 * navy, so concentrations stay low: filler and the selected thumbnail
 * area stack, and at the fixed-blue version's alphas they compounded
 * into a near-solid bar. A missing or non-hex/rgb accent falls back to
 * that fixed translucent blue.
 */
const zoomSlider = (ink: string, bottom: number, accent?: string) => {
  const themed = accent !== undefined && /^(#[0-9a-f]{3,6}|rgba?\()/i.test(accent);
  const veil = (alpha: number, fallback: string) => (themed ? withAlpha(accent, alpha) : fallback);
  return {
    type: "slider" as const,
    xAxisIndex: 0,
    height: 18,
    bottom,
    textStyle: { color: ink },
    borderColor: veil(0.3, "rgba(100, 150, 220, 0.35)"),
    backgroundColor: "transparent",
    fillerColor: veil(0.14, "rgba(120, 170, 240, 0.18)"),
    handleStyle: { color: veil(0.35, "rgba(160, 195, 245, 0.55)"), borderColor: veil(0.65, "rgba(90, 140, 215, 0.75)") },
    moveHandleStyle: { color: veil(0.25, "rgba(120, 170, 240, 0.35)") },
    dataBackground: {
      lineStyle: { color: veil(0.3, "rgba(120, 160, 220, 0.35)") },
      areaStyle: { color: veil(0.06, "rgba(120, 160, 220, 0.08)") },
    },
    selectedDataBackground: {
      lineStyle: { color: veil(0.65, "rgba(90, 145, 225, 0.75)") },
      areaStyle: { color: veil(0.08, "rgba(120, 170, 240, 0.1)") },
    },
    emphasis: {
      handleStyle: { color: veil(0.5, "rgba(140, 185, 245, 0.75)"), borderColor: veil(0.8, "rgba(80, 135, 215, 0.9)") },
      moveHandleStyle: { color: veil(0.4, "rgba(120, 170, 240, 0.55)") },
    },
  };
};

/** dataZoom pair for cartesian plots when top-level `zoom: true`. */
const zoomOption = (config: PlotConfig, ink: string, hasLegend: boolean, accent?: string) =>
  config.zoom
    ? {
        // Bottom 10, not 4: the slider handles extend below the track
        // and get clipped by the container edge at 4 (real-browser check).
        dataZoom: [{ type: "inside" as const, xAxisIndex: 0 }, zoomSlider(ink, hasLegend ? 28 : 10, accent)],
      }
    : {};

/**
 * Bottom rows under a cartesian plot, stacked legend, zoom slider, then
 * the pieces legend, so none of them overlap the axis labels or each
 * other on a narrow card.
 */
const cartesianLayout = (config: PlotConfig, hasLegend: boolean) => {
  let row = 0;
  if (hasLegend) {
    row += 28;
  }
  if (config.zoom) {
    row += 28;
  }
  const piecesBottom = row;
  if (config.pieces) {
    row += 28;
  }
  // Without pieces keep the historical bottoms exactly; the pieces row
  // is the only new space consumer.
  const gridBottom = config.pieces ? 36 + row : config.zoom ? (hasLegend ? 88 : 64) : 36;
  return { gridBottom, piecesBottom };
};

/**
 * Build the ECharts option for a parsed config. `ink` is the axis/label
 * color, `accent` the theme primary, `dark` whether the surface behind
 * the chart is dark (picks the heat ramp; everything else themes from
 * ink/accent so it works on either).
 */
/**
 * Square-cell layout for calendar plots. ECharts stretches the cell
 * height to fill the calendar's top/bottom span, so a fixed container
 * height (or a user-set one) turns month cells into tall rectangles.
 * Instead the cell edge derives from the container width and the
 * container height follows the 7 weekday rows exactly: height is always
 * top + 7 * cell + bottom, leaving nothing to stretch. Month cells cap
 * at 48px so wide screens center a readable grid instead of giant
 * squares; year cells cap at 16px (GitHub-style) and shrink on narrow
 * screens. Returns undefined for non-calendar plots.
 */
export const calendarLayout = (
  config: PlotConfig,
  width: number,
): { cell: number; height: number; top: number; bottom: number } | undefined => {
  if (config.type !== "calendar" && config.type !== "calendar-heatmap") {
    return undefined;
  }
  const year = config.year ?? new Date().getFullYear();
  const top = config.title ? 80 : 44;
  const bottom = config.type === "calendar-heatmap" ? 56 : 16;
  if (config.orient === "horizontal") {
    // Weekdays across the top, weeks as rows: 7 columns, so the cell
    // edge comes from the width over 7 and the height follows the week
    // rows. A month caps at 48px like the vertical layout; a year is a
    // tall wall calendar, capped at 16px so it stays scrollable.
    const firstWeekday = new Date(Date.UTC(year, config.month ? config.month - 1 : 0, 1)).getUTCDay();
    const days = config.month
      ? new Date(Date.UTC(year, config.month, 0)).getUTCDate()
      : (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
        ? 366
        : 365;
    const weeks = Math.ceil((firstWeekday + days) / 7);
    // Reserve room for the month label left of the grid.
    const cell = config.month
      ? Math.max(20, Math.min(48, Math.floor((width - 48) / 7)))
      : Math.max(4, Math.min(16, Math.floor((width - 48) / 7)));
    return { cell, height: top + weeks * cell + bottom, top, bottom };
  }
  let cell: number;
  if (config.month) {
    const firstWeekday = new Date(Date.UTC(year, config.month - 1, 1)).getUTCDay();
    const days = new Date(Date.UTC(year, config.month, 0)).getUTCDate();
    const weeks = Math.ceil((firstWeekday + days) / 7);
    // Reserve room for the weekday labels left of the grid.
    cell = Math.max(20, Math.min(48, Math.floor((width - 48) / weeks)));
  } else {
    const firstWeekday = new Date(Date.UTC(year, 0, 1)).getUTCDay();
    const days = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
    const weeks = Math.ceil((firstWeekday + days) / 7);
    cell = Math.max(4, Math.min(16, Math.floor((width - 52) / weeks)));
  }
  return { cell, height: top + 7 * cell + bottom, top, bottom };
};

export const buildPlotOption = (
  config: PlotConfig,
  ink: string,
  tooltip?: PlotTooltipColors,
  accent?: string,
  dark = false,
  width = 640,
): EChartsOption => {
  const xRange = config.x ?? DEFAULT_X_RANGE;
  const yRange = config.y ?? DEFAULT_Y_RANGE;
  const tooltipOption = {
    trigger: "axis" as const,
    ...(tooltip
      ? {
          backgroundColor: tooltip.background,
          borderColor: tooltip.border,
          textStyle: { color: tooltip.foreground },
        }
      : {}),
  };
  const titleOption = config.title
    ? { title: { text: config.title, left: "center" as const, textStyle: { color: ink }, subtextStyle: { color: withAlpha(ink, 0.65) } } }
    : {};

  if (config.type === "bar") {
    const categories = config.categories ?? (config.data[0].values ?? []).map((_, i) => String(i + 1));
    const hasLegend = config.data.length > 1;
    const layout = cartesianLayout(config, hasLegend);
    return {
      animation: false,
      ...titleOption,
      grid: { left: 48, right: 24, top: config.title ? 48 : 36, bottom: layout.gridBottom },
      tooltip: tooltipOption,
      ...piecesVisualMap(config, ink, 1, layout.piecesBottom),
      ...zoomOption(config, ink, hasLegend, accent),
      ...(config.data.length > 1 ? { legend: { bottom: 0, textStyle: { color: ink } } } : {}),
      xAxis: { type: "category", data: categories, axisLabel: { color: ink }, axisLine: { lineStyle: { color: ink } } },
      yAxis: {
        type: "value",
        ...(config.y ? { min: config.y[0], max: config.y[1] } : (errorYExtent(config, true) ?? {})),
        axisLabel: { color: ink },
        splitLine: { lineStyle: { color: ink, opacity: 0.15 } },
      },
      series: config.data.map((series) => {
        // Error caps center on the category; with grouped bars that is the
        // group center, exact for the common single-series case.
        const markLine = seriesMarkLine(
          config,
          series,
          (series.values ?? []).map((value, i): [string, number] => [categories[i] ?? String(i + 1), value]),
          ink,
        );
        return {
          type: "bar" as const,
          name: series.name ?? "series",
          data: series.values ?? [],
          ...(series.color ? { itemStyle: { color: series.color } } : {}),
          ...(markLine ? { markLine } : {}),
        };
      }),
    };
  }

  if (config.type === "scatter") {
    const hasLegend = config.data.length > 1;
    const layout = cartesianLayout(config, hasLegend);
    return {
      animation: false,
      ...titleOption,
      grid: { left: 48, right: 24, top: config.title ? 48 : 36, bottom: layout.gridBottom },
      tooltip: { ...tooltipOption, trigger: "item" as const },
      ...piecesVisualMap(config, ink, 1, layout.piecesBottom),
      ...zoomOption(config, ink, hasLegend, accent),
      ...(config.data.length > 1 ? { legend: { bottom: 0, textStyle: { color: ink } } } : {}),
      xAxis: {
        type: "value",
        ...(config.x ? { min: config.x[0], max: config.x[1] } : {}),
        axisLabel: { color: ink },
        splitLine: { lineStyle: { color: ink, opacity: 0.15 } },
      },
      yAxis: {
        type: "value",
        ...(config.y ? { min: config.y[0], max: config.y[1] } : (errorYExtent(config, false) ?? {})),
        axisLabel: { color: ink },
        splitLine: { lineStyle: { color: ink, opacity: 0.15 } },
      },
      series: config.data.map((series) => {
        const markLine = seriesMarkLine(config, series, series.points ?? [], ink);
        return {
          type: "scatter" as const,
          name: series.name ?? "series",
          data: series.points ?? [],
          symbolSize: 8,
          ...(series.color ? { itemStyle: { color: series.color } } : {}),
          ...(markLine ? { markLine } : {}),
        };
      }),
    };
  }

  if (config.type === "boxplot") {
    const groupCount = Math.max(...config.data.map((series) => (series.groups ?? []).length));
    const categories = config.categories ?? Array.from({ length: groupCount }, (_, i) => String(i + 1));
    const hasLegend = config.data.length > 1;
    const fmt = (value: number) => String(Math.round(value * 1000) / 1000);
    return {
      animation: false,
      ...titleOption,
      grid: { left: 48, right: 24, top: config.title ? 48 : 36, bottom: cartesianLayout(config, hasLegend).gridBottom },
      tooltip: { ...tooltipOption, trigger: "item" as const },
      ...zoomOption(config, ink, hasLegend, accent),
      ...(hasLegend
        ? { legend: { bottom: 0, data: config.data.map((series) => series.name ?? "series"), textStyle: { color: ink } } }
        : {}),
      xAxis: { type: "category" as const, data: categories, axisLabel: { color: ink }, axisLine: { lineStyle: { color: ink } } },
      yAxis: {
        type: "value" as const,
        ...(config.y ? { min: config.y[0], max: config.y[1] } : {}),
        axisLabel: { color: ink },
        splitLine: { lineStyle: { color: ink, opacity: 0.15 } },
      },
      series: config.data.flatMap((series, seriesIndex) => {
        const stats = (series.groups ?? []).map((group) => boxStats(group));
        const name = series.name ?? "series";
        // ECharts' boxplot default fill is white, which glares on dark
        // backgrounds; use a translucent tint of the series color instead.
        const color = series.color ?? SERIES_PALETTE[seriesIndex % SERIES_PALETTE.length];
        return [
          {
            type: "boxplot" as const,
            name,
            data: stats.map((stat) => stat.five),
            itemStyle: { color: withAlpha(color, 0.18), borderColor: color, borderWidth: 1.5 },
            tooltip: {
              formatter: (params: { name?: string; value?: unknown }) => {
                const value = (params.value ?? []) as number[];
                // On a category axis ECharts prepends the category index.
                const five = value.length === 6 ? value.slice(1) : value;
                return (
                  (params.name ?? name) +
                  "<br/>max: " +
                  fmt(five[4]) +
                  "<br/>Q3: " +
                  fmt(five[3]) +
                  "<br/>median: " +
                  fmt(five[2]) +
                  "<br/>Q1: " +
                  fmt(five[1]) +
                  "<br/>min: " +
                  fmt(five[0])
                );
              },
            },
          },
          {
            type: "scatter" as const,
            name: name + " outliers",
            data: stats.flatMap((stat, i) => stat.outliers.map((value) => [i, value])),
            symbolSize: 6,
            itemStyle: { color },
            tooltip: {
              formatter: (params: { value?: unknown }) => {
                const value = (params.value ?? []) as [number, number];
                return (categories[value[0] ?? 0] ?? "") + "<br/>outlier: " + fmt(value[1] ?? 0);
              },
            },
          },
        ];
      }),
    };
  }

  if (config.type === "bar-race") {
    const frames = config.frames ?? [];
    const frame = frames[0];
    return {
      animationDuration: 0,
      animationDurationUpdate: Math.max(300, Math.round((config.duration ?? 10000) / Math.max(1, frames.length))),
      animationEasing: "linear" as const,
      animationEasingUpdate: "linear" as const,
      ...titleOption,
      grid: { left: 90, right: 70, top: config.title ? 56 : 36, bottom: 36 },
      tooltip: tooltipOption,
      xAxis: {
        type: "value" as const,
        axisLabel: { color: ink, formatter: (value: number) => (Math.abs(value) >= 1000 ? value / 1000 + "k" : String(value)) },
        splitLine: { lineStyle: { color: ink, opacity: 0.15 } },
      },
      yAxis: {
        type: "category" as const,
        data: config.categories ?? [],
        inverse: true,
        animationDuration: 300,
        animationDurationUpdate: 300,
        axisLabel: { color: ink },
      },
      series: [
        {
          type: "bar" as const,
          realtimeSort: true,
          data: frame ? frame.values : [],
          label: { show: true, position: "right" as const, valueAnimation: true, color: ink },
        },
      ],
    };
  }

  if (config.type === "calendar" || config.type === "calendar-heatmap") {
    const year = config.year ?? new Date().getFullYear();
    const allValues = config.data.flatMap((series) => (series.dates ?? []).map(([, v]) => v));
    const max = Math.max(1, ...allValues);
    const layout = calendarLayout(config, width) ?? { cell: 36, height: DEFAULT_PLOT_HEIGHT, top: 44, bottom: 16 };
    return {
      animation: false,
      ...titleOption,
      tooltip: { ...tooltipOption, trigger: "item" as const },
      // Bubbles encode value in size and take the theme color, so the
      // color scale only shows for calendar heat cells; pieces replace
      // the continuous scale with segment colors.
      ...(config.type === "calendar-heatmap"
        ? config.pieces
          ? piecesVisualMap(config, ink, 1, 0)
          : {
              visualMap: {
                min: 0,
                max,
                calculable: false,
                orient: "horizontal" as const,
                left: "center" as const,
                bottom: 0,
                textStyle: { color: ink },
                inRange: { color: config.colors ?? heatRamp(dark) },
              },
            }
        : {}),
      calendar: {
        range: config.month ? year + "-" + String(config.month).padStart(2, "0") : String(year),
        // Config orient names the weekday axis; ECharts names the
        // calendar's long axis, so the values swap.
        orient: config.orient === "horizontal" ? ("vertical" as const) : ("horizontal" as const),
        // Square cells sized from the container width; PlotBlock sets
        // the container height from the same layout so ECharts has no
        // slack to stretch the cells vertically.
        cellSize: [layout.cell, layout.cell],
        // Horizontal weekdays put the month label on the left, so the
        // grid centers as label + 7 columns instead of ECharts' own
        // centering (which ignores the label).
        left: config.orient === "horizontal" ? Math.max(36, Math.floor((width - 7 * layout.cell + 36) / 2)) : config.month ? "center" : 36,
        right: config.month || config.orient === "horizontal" ? undefined : 16,
        bottom: layout.bottom,
        top: layout.top,
        itemStyle: { color: "transparent", borderWidth: 1, borderColor: withAlpha(ink, 0.3) },
        yearLabel: { show: false },
        monthLabel: { color: ink },
        dayLabel: { color: ink },
        splitLine: { show: false },
      },
      series: config.data.map((series) =>
        config.type === "calendar"
          ? {
              type: "effectScatter" as const,
              coordinateSystem: "calendar" as const,
              name: series.name ?? "series",
              data: series.dates ?? [],
              // Bubbles scale with the cell so year-view cells on a
              // narrow screen do not overflow into their neighbours.
              symbolSize: (value: [string, number]) => Math.max(2, Math.min(10, layout.cell * 0.8, 3 + (value[1] / max) * 7)),
              itemStyle: { color: series.color ?? accent ?? "#40c463" },
            }
          : {
              type: "heatmap" as const,
              coordinateSystem: "calendar" as const,
              name: series.name ?? "series",
              data: series.dates ?? [],
            },
      ),
    };
  }

  if (config.type === "heatmap") {
    const allValues = config.data.flatMap((series) => (series.cells ?? []).map(([, , v]) => v));
    return {
      animation: false,
      ...titleOption,
      grid: { left: 64, right: 24, top: config.title ? 56 : 36, bottom: 64 },
      tooltip: { ...tooltipOption, trigger: "item" as const },
      ...(config.pieces
        ? piecesVisualMap(config, ink, 2, 0)
        : {
            visualMap: {
              min: Math.min(0, ...allValues),
              max: Math.max(1, ...allValues),
              calculable: false,
              orient: "horizontal" as const,
              left: "center" as const,
              bottom: 0,
              textStyle: { color: ink },
              inRange: { color: config.colors ?? heatRamp(dark) },
            },
          }),
      xAxis: {
        type: "category" as const,
        data: config.categories ?? [],
        axisLabel: { color: ink },
        axisLine: { lineStyle: { color: ink } },
        splitArea: { show: false },
      },
      yAxis: {
        type: "category" as const,
        data: config.yCategories ?? [],
        axisLabel: { color: ink },
        axisLine: { lineStyle: { color: ink } },
        splitArea: { show: false },
      },
      series: config.data.map((series) => ({
        type: "heatmap" as const,
        name: series.name ?? "series",
        data: series.cells ?? [],
        // Cell labels sit on the heat colors, not the page background:
        // white with a dark outline reads on every ramp step, both themes.
        label: { show: true, color: "#fff", textBorderColor: "rgba(0, 0, 0, 0.45)", textBorderWidth: 2 },
        itemStyle: { borderWidth: 1, borderColor: withAlpha(ink, 0.25) },
      })),
    };
  }

  if (config.type === "funnel") {
    const categories = config.categories ?? [];
    return {
      animation: false,
      ...titleOption,
      tooltip: { ...tooltipOption, trigger: "item" as const },
      legend: { bottom: 0, textStyle: { color: ink } },
      series: config.data.map((series) => ({
        type: "funnel" as const,
        name: series.name ?? "series",
        left: "10%",
        right: "10%",
        top: config.title ? 56 : 36,
        bottom: 36,
        sort: "descending" as const,
        // Inside labels sit on palette colors; ink (near-white in dark
        // mode) washes out on the lighter segments.
        label: { show: true, position: "inside" as const, color: "#fff", textBorderColor: "rgba(0, 0, 0, 0.45)", textBorderWidth: 2 },
        itemStyle: { borderColor: withAlpha(ink, 0.25), borderWidth: 1 },
        data: (series.values ?? []).map((value, i) => ({ value, name: categories[i] ?? String(i + 1) })),
      })),
    };
  }

  if (config.type === "race") {
    // Mirror the official line-race example: a category x-axis (the point
    // x values become category labels) with plain y values per series.
    // On a value axis the draw-on animation does not play the same way.
    const categories = [...new Set(config.data.flatMap((series) => (series.points ?? []).map(([x]) => x)))].sort((a, b) => a - b);
    return {
      animation: true,
      animationDuration: config.duration ?? 10000,
      animationEasing: "linear" as const,
      ...titleOption,
      // Fixed right margin for the end labels, like the official example.
      grid: { left: 48, right: 140, top: config.title ? 48 : 36, bottom: 36 },
      tooltip: tooltipOption,
      xAxis: {
        type: "category" as const,
        data: categories.map(String),
        boundaryGap: false,
        axisLabel: { color: ink },
        splitLine: { show: true, lineStyle: { color: ink, opacity: 0.15 } },
      },
      yAxis: {
        type: "value" as const,
        ...(config.y ? { min: config.y[0], max: config.y[1] } : {}),
        axisLabel: { color: ink },
        splitLine: { lineStyle: { color: ink, opacity: 0.15 } },
      },
      series: config.data.map((series) => {
        const byX = new Map(series.points ?? []);
        return {
          type: "line" as const,
          name: series.name ?? "series",
          showSymbol: false,
          data: categories.map((x) => byX.get(x) ?? null),
          lineStyle: { width: series.width ?? 2, color: series.color, type: series.dashed ? ("dashed" as const) : ("solid" as const) },
          ...lineSeriesExtras(series),
          endLabel: {
            show: true,
            color: ink,
            valueAnimation: true,
            formatter: (params: { seriesName?: string; value?: unknown }) => params.seriesName + " " + params.value,
          },
          labelLayout: { moveOverlap: "shiftY" as const },
          emphasis: { focus: "series" as const },
        };
      }),
    };
  }

  if (config.data.some((series) => series.values !== undefined)) {
    // Category line (the line-aqi shape): categories on the x-axis,
    // plain values per series. Layout follows bar/scatter so the
    // legend, zoom slider, and pieces legend stack the same way.
    const categories = config.categories ?? (config.data[0].values ?? []).map((_, i) => String(i + 1));
    const hasLegend = config.data.length > 1;
    const layout = cartesianLayout(config, hasLegend);
    return {
      animation: false,
      ...titleOption,
      grid: { left: 48, right: 24, top: config.title ? 48 : 36, bottom: layout.gridBottom },
      tooltip: tooltipOption,
      ...piecesVisualMap(config, ink, 1, layout.piecesBottom),
      ...zoomOption(config, ink, hasLegend, accent),
      ...(hasLegend ? { legend: { bottom: 0, textStyle: { color: ink } } } : {}),
      xAxis: {
        type: "category" as const,
        data: categories,
        boundaryGap: false,
        // Date labels are long and numerous; let ECharts thin them to
        // what fits instead of overlapping on a phone-width card.
        axisLabel: { color: ink, hideOverlap: true, interval: "auto" as const },
        axisLine: { lineStyle: { color: ink } },
      },
      yAxis: {
        type: "value" as const,
        ...(config.y ? { min: config.y[0], max: config.y[1] } : (errorYExtent(config, false) ?? { scale: true })),
        axisLabel: { color: ink },
        splitLine: { lineStyle: { color: ink, opacity: 0.15 } },
      },
      series: config.data.map((series) => {
        const values = series.values ?? [];
        const seriesName = series.name ?? "series";
        const labelIndex = series.label && series.label.at !== undefined ? series.label.at[0] : values.length - 1;
        const markPoint = buildSeriesLabel(
          series,
          values.map((value, i): SampledPoint => [i, value]),
          seriesName,
          ink,
          [
            categories[labelIndex] ?? String(labelIndex + 1),
            series.label && series.label.at !== undefined ? series.label.at[1] : values[labelIndex],
          ],
        );
        const markLine = seriesMarkLine(
          config,
          series,
          values.map((value, i): [string, number] => [categories[i] ?? String(i + 1), value]),
          ink,
        );
        return {
          type: "line" as const,
          name: seriesName,
          showSymbol: false,
          data: values,
          lineStyle: { width: series.width ?? 2, color: series.color, type: series.dashed ? ("dashed" as const) : ("solid" as const) },
          ...lineSeriesExtras(series),
          ...(markPoint ? { markPoint } : {}),
          ...(markLine ? { markLine } : {}),
        };
      }),
    };
  }

  return {
    animation: false,
    ...(config.title ? { title: { text: config.title, left: "center", textStyle: { color: ink } } } : {}),
    // ECharts 6 layout keeps axis labels/names inside the canvas, so the
    // side margins only need to be nominal; it expands them as labels
    // require. The top margin still has to clear both the title and the
    // y-axis name above the axis arrow, which the axis layout does not
    // account for: verified in a real browser (SSR text metrics differ),
    // 80 keeps the name clear of the title and 28 keeps it off the edge
    // when there is no title.
    grid: {
      left: 16,
      right: 16,
      top: config.title ? 80 : 28,
      bottom: (config.zoom ? 56 : 16) + (config.pieces ? 28 : 0),
    },
    ...piecesVisualMap(config, ink, 1, config.zoom ? 28 : 0),
    // Without explicit colors the tooltip keeps ECharts' light default even
    // in dark mode; the caller passes the theme popover colors.
    tooltip: {
      trigger: "axis",
      ...(tooltip
        ? {
            backgroundColor: tooltip.background,
            borderColor: tooltip.border,
            textStyle: { color: tooltip.foreground },
          }
        : {}),
    },
    xAxis: {
      type: "value",
      min: xRange[0],
      max: xRange[1],
      name: "x",
      nameLocation: "end",
      nameTextStyle: { fontStyle: "italic", color: ink },
      axisLine: { onZero: true, symbol: ["none", "arrow"], lineStyle: { color: ink } },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: { color: ink },
    },
    yAxis: {
      type: "value",
      min: Math.min(yRange[0], errorYExtent(config, false)?.min ?? yRange[0]),
      max: Math.max(yRange[1], errorYExtent(config, false)?.max ?? yRange[1]),
      name: "y",
      nameLocation: "end",
      nameTextStyle: { fontStyle: "italic", color: ink },
      axisLine: { onZero: true, symbol: ["none", "arrow"], lineStyle: { color: ink } },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: { color: ink },
    },
    dataZoom: [
      { type: "inside" as const, xAxisIndex: 0 },
      { type: "inside" as const, yAxisIndex: 0 },
      // Inside zoom is always on for function plots; `zoom: true` adds the
      // visible slider under the x-axis.
      ...(config.zoom ? [zoomSlider(ink, 4, accent)] : []),
    ],
    series: config.data.map((s) => {
      const data = sampleSeries(s, xRange, yRange);
      const seriesName = s.name ?? s.fn ?? s.r ?? "series";
      const markPoint = buildSeriesLabel(s, data, seriesName, ink);
      const markLine = seriesMarkLine(config, s, s.points ?? [], ink);
      return {
        type: "line" as const,
        name: seriesName,
        showSymbol: false,
        data,
        lineStyle: { width: s.width ?? 2, color: s.color, type: s.dashed ? ("dashed" as const) : ("solid" as const) },
        ...lineSeriesExtras(s),
        ...(markPoint ? { markPoint } : {}),
        ...(markLine ? { markLine } : {}),
      };
    }),
  };
};

/** Option patch for one bar-race frame; PlotBlock steps through frames. */
export const buildBarRaceFrameOption = (config: PlotConfig, frameIndex: number): EChartsOption => {
  const frame = (config.frames ?? [])[frameIndex];
  return {
    title: { subtext: frame ? frame.label : "" },
    series: [{ type: "bar", data: frame ? frame.values : [] }],
  };
};
