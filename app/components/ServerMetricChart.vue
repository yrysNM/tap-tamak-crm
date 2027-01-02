<script setup lang="ts">
type Series = { key: string; label: string; color: string };
type Point = { t: number } & Record<string, number | null>;

const props = withDefaults(
  defineProps<{
    title: string;
    hint?: string;
    series: Series[];
    points: Point[];
    /** Time range, unix seconds */
    from: number;
    to: number;
    bucketSeconds: number;
    format: (value: number) => string;
    /** Fixed top of the scale (100 for percents). Otherwise it follows the data. */
    max?: number;
    /** Smallest top of the scale, so tiny values do not look like a spike. */
    minTop?: number;
    kind?: "line" | "bar";
    /** Shown over the chart when every value is zero. */
    zeroText?: string;
    /** Field with the highest value inside each bucket, when the line shows averages. */
    peakKey?: string;
  }>(),
  { peakKey: "", hint: "", max: undefined, minTop: 1, kind: "line", zeroText: "" },
);

const HEIGHT = 200;
const PAD = { top: 10, right: 12, bottom: 24, left: 52 };

const box = ref<HTMLElement | null>(null);
const width = ref(600);
let observer: ResizeObserver | undefined;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => (width.value = Math.max(240, entry!.contentRect.width)));
  observer.observe(box.value!);
});
onBeforeUnmount(() => observer?.disconnect());

const plotW = computed(() => width.value - PAD.left - PAD.right);
const plotH = HEIGHT - PAD.top - PAD.bottom;
const bottom = PAD.top + plotH;

const values = computed(() =>
  props.points.flatMap((p) => props.series.map((s) => p[s.key])).filter((v): v is number => v != null),
);
const allZero = computed(() => values.value.every((v) => v === 0));

/** Four equal steps of 1, 2, 2.5 or 5 × 10ⁿ. */
const top = computed(() => {
  if (props.max != null) return props.max;
  const raw = Math.max(props.minTop, ...values.value) / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * pow >= raw)! * pow;
  return step * 4;
});
const yTicks = computed(() => [0, 1, 2, 3, 4].map((i) => (top.value * i) / 4));

/** Points sit in the middle of their bucket. */
const span = computed(() => Math.max(1, props.to - props.from));
const x = (t: number) =>
  PAD.left + Math.min(1, (t - props.from + props.bucketSeconds / 2) / span.value) * plotW.value;
const y = (v: number) => bottom - (Math.min(v, top.value) / top.value) * plotH;

/**
 * The line breaks where the server sent no data at all. A row without a value (no requests
 * in that minute) does not break it. A point with no neighbours is drawn as a dot.
 */
function linePaths(key: string): { line: string; dots: string } {
  const runs: string[][] = [];
  let prevT: number | null = null;
  for (const p of props.points) {
    if (prevT == null || p.t - prevT > props.bucketSeconds * 1.5) runs.push([]);
    prevT = p.t;
    const v = p[key];
    if (v != null) runs[runs.length - 1]!.push(`${x(p.t).toFixed(1)},${y(v).toFixed(1)}`);
  }
  return {
    line: runs.filter((r) => r.length > 1).map((r) => `M${r.join("L")}`).join(""),
    dots: runs.filter((r) => r.length === 1).map((r) => `M${r[0]}h0`).join(""),
  };
}
const lines = computed(() => props.series.map((s) => ({ ...s, ...linePaths(s.key) })));

const barWidth = computed(() =>
  Math.max(1.5, Math.min(24, (plotW.value * props.bucketSeconds) / span.value - 2)),
);
function barPath(p: Point): string {
  const v = p[props.series[0]!.key];
  if (!v) return "";
  const w = barWidth.value;
  const left = x(p.t) - w / 2;
  const t = Math.min(y(v), bottom - 2);
  const r = Math.min(4, w / 2, bottom - t);
  return `M${left},${bottom}V${t + r}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}V${bottom}Z`;
}

/* ---------- time axis (browser time zone) ---------- */

const pad2 = (n: number) => String(n).padStart(2, "0");
const isLong = computed(() => span.value > 2 * 86400);
const isDaily = computed(() => props.bucketSeconds >= 86400);

const xTicks = computed(() => {
  const hours = span.value > 7200;
  const minGap = isLong.value ? 48 : 44;
  const steps = isLong.value ? [24, 48, 120, 240, 480] : hours ? [3, 4, 6, 12] : [10, 15, 30];
  const fits = (s: number) =>
    (plotW.value * s * (hours ? 3600 : 60)) / span.value >= minGap;
  const step = steps.find(fits) ?? steps[steps.length - 1]!;
  const d = new Date(props.from * 1000);
  if (hours) d.setHours(0, 0, 0, 0);
  else d.setMinutes(0, 0, 0);
  const ticks: { x: number; label: string }[] = [];
  while (d.getTime() / 1000 < props.to) {
    const t = d.getTime() / 1000;
    if (t >= props.from) {
      ticks.push({
        // A day's name goes under its point, an hour under its start.
        x: isDaily.value ? x(t) : PAD.left + ((t - props.from) / span.value) * plotW.value,
        label: isLong.value
          ? `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}`
          : `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
      });
    }
    if (hours) d.setHours(d.getHours() + step);
    else d.setMinutes(d.getMinutes() + step);
  }
  return ticks;
});

function timeLabel(t: number): string {
  const d = new Date(t * 1000);
  const time = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const date = `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}`;
  if (isDaily.value) return date;
  return span.value > 7200 ? `${date} ${time}` : time;
}

/** Bars are counts, so their headline is the total; lines show the highest value. */
const summary = computed(() => {
  if (props.kind === "bar") {
    const total = values.value.reduce((sum, v) => sum + v, 0);
    return total ? `Всего ${props.format(total)}` : "";
  }
  const key = props.peakKey || props.series[0]!.key;
  let best: Point | null = null;
  for (const p of props.points) if (p[key] != null && (!best || p[key]! > best[key]!)) best = p;
  return best && best[key]! > 0 ? `Пик ${props.format(best[key]!)} · ${timeLabel(best.t)}` : "";
});

/* ---------- hover and keyboard ---------- */

const activeT = ref<number | null>(null);
const active = computed(() => props.points.find((p) => p.t === activeT.value) ?? null);

function onMove(e: PointerEvent) {
  const px = e.clientX - box.value!.getBoundingClientRect().left;
  let best: Point | null = null;
  for (const p of props.points) if (!best || Math.abs(x(p.t) - px) < Math.abs(x(best.t) - px)) best = p;
  activeT.value = best?.t ?? null;
}

function onKey(e: KeyboardEvent) {
  if (e.key === "Escape") return void (activeT.value = null);
  const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!move || !props.points.length) return;
  e.preventDefault();
  const i = props.points.findIndex((p) => p.t === activeT.value);
  const next = i < 0 ? props.points.length - 1 : i + move;
  activeT.value = props.points[Math.max(0, Math.min(props.points.length - 1, next))]!.t;
}

const tooltipStyle = computed(() => {
  if (!active.value) return {};
  const px = x(active.value.t);
  return px > width.value / 2 ? { right: `${width.value - px + 10}px` } : { left: `${px + 10}px` };
});
</script>

<template>
  <section class="min-w-0 rounded-2xl border border-[#ece6d8] bg-white p-4 shadow-sm">
    <div class="flex flex-wrap items-baseline justify-between gap-x-3">
      <h2 class="m-0 text-base font-semibold text-neutral-900">{{ title }}</h2>
      <span class="text-xs text-neutral-500">{{ summary }}</span>
    </div>
    <p v-if="hint" class="m-0 mt-0.5 text-xs text-neutral-500">{{ hint }}</p>
    <ul v-if="series.length > 1" class="m-0 mt-2 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-neutral-600">
      <li v-for="s in series" :key="s.key" class="flex items-center gap-1.5">
        <span class="h-0.5 w-4 rounded-full" :style="{ background: s.color }" />{{ s.label }}
      </li>
    </ul>

    <div ref="box" class="relative mt-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#0d6a99]/40"
      tabindex="0" role="group" :aria-label="`${title}. ${summary}. Стрелки влево и вправо показывают значения.`"
      @pointermove="onMove" @pointerdown="onMove" @pointerleave="activeT = null" @keydown="onKey"
      @blur="activeT = null">
      <svg class="block" :width="width" :height="HEIGHT" aria-hidden="true">
        <g v-for="v in yTicks" :key="v">
          <line :x1="PAD.left" :x2="width - PAD.right" :y1="y(v)" :y2="y(v)" :stroke="v ? '#ececec' : '#c2c2c2'" />
          <text :x="PAD.left - 8" :y="y(v) + 4" text-anchor="end" class="fill-neutral-500 text-[11px] tabular-nums">{{
            format(v) }}</text>
        </g>
        <text v-for="t in xTicks" :key="t.x" :x="t.x" :y="HEIGHT - 6" text-anchor="middle"
          class="fill-neutral-500 text-[11px] tabular-nums">{{ t.label }}</text>

        <line v-if="active" :x1="x(active.t)" :x2="x(active.t)" :y1="PAD.top" :y2="bottom" stroke="#a3a3a3" />

        <template v-if="kind === 'bar'">
          <path v-for="p in points" :key="p.t" :d="barPath(p)" :fill="series[0]!.color"
            :opacity="active && active.t !== p.t ? 0.5 : 1" />
        </template>
        <template v-else>
          <g v-for="s in lines" :key="s.key" fill="none" :stroke="s.color" stroke-linejoin="round" stroke-linecap="round">
            <path :d="s.line" stroke-width="2" />
            <path :d="s.dots" stroke-width="5" />
          </g>
          <template v-if="active">
            <template v-for="s in series" :key="s.key">
              <circle v-if="active[s.key] != null" :cx="x(active.t)" :cy="y(active[s.key]!)" r="4" :fill="s.color"
                stroke="#fff" stroke-width="2" />
            </template>
          </template>
        </template>
      </svg>

      <p v-if="!points.length || (zeroText && allZero)"
        class="pointer-events-none absolute inset-x-0 top-[72px] m-0 pl-10 text-center text-sm text-neutral-500">
        {{ points.length ? zeroText : "Данных пока нет" }}
      </p>

      <div v-if="active" aria-live="polite"
        class="pointer-events-none absolute top-2 z-10 whitespace-nowrap rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs shadow-md"
        :style="tooltipStyle">
        <p class="m-0 mb-1 text-neutral-500">{{ timeLabel(active.t) }}</p>
        <p v-for="s in series" :key="s.key" class="m-0 flex items-center gap-1.5">
          <span class="h-0.5 w-3 rounded-full" :style="{ background: s.color }" />
          <b class="text-neutral-900">{{ active[s.key] == null ? "—" : format(active[s.key]!) }}</b>
          <span class="text-neutral-500">{{ s.label }}</span>
        </p>
      </div>
    </div>
  </section>
</template>
