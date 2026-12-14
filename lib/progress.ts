import { DAY_BY_ID, DAY_ORDER, WEEKS, stepFor, type DayDef, type ExerciseDef } from "./program";
import type { BodyMetrics, DayId, ExerciseLog, ResultPoint, SessionLog, TrackerState } from "./types";

export function parseDate(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return new Date(NaN);
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function todayISO(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

export function diffDays(a: Date, b: Date): number {
  const ms =
    Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) -
    Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round(ms / 86400000);
}

export function programWeek(startDate: string, today = new Date()): { week: number; over: boolean } {
  const delta = diffDays(parseDate(todayISO(today)), parseDate(startDate));
  if (Number.isNaN(delta) || delta < 0) return { week: 1, over: false };
  const week = Math.floor(delta / 7) + 1;
  if (week > WEEKS) return { week: WEEKS, over: true };
  return { week, over: false };
}

export function weekStart(startDate: string, week: number): Date {
  return addDays(parseDate(startDate), (week - 1) * 7);
}

export function formatRange(start: Date, end: Date): string {
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "—";
  const fmt = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" });
  return `${fmt.format(start)} – ${fmt.format(end)}`;
}

export function formatDay(date: Date): string {
  if (Number.isNaN(date.getTime())) return "—";
  const text = new Intl.DateTimeFormat("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatNum(value: number): string {
  return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(value);
}

export function formatDelta(value: number): string {
  if (value === 0) return "0";
  return `${value > 0 ? "+" : "−"}${formatNum(Math.abs(value))}`;
}

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (h > 0) return `${h}:${pad(m)}:${pad(sec)}`;
  return `${pad(m)}:${pad(sec)}`;
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function parseNum(raw: string): number | null {
  const v = raw.trim().replace(",", ".");
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function exerciseTonnage(ex: ExerciseDef, log?: ExerciseLog): number {
  if (!log) return 0;
  if (log.sets.length > 0) return log.sets.reduce((sum, set) => sum + set.weight * set.reps, 0);
  if (log.weight == null || log.reps == null) return 0;
  return ex.sets * log.weight * log.reps;
}

export function sessionTonnage(state: TrackerState, week: number, dayId: DayId): number {
  const day = DAY_BY_ID[dayId];
  const session = state.weeks[String(week)]?.sessions[dayId];
  if (!session) return 0;
  return day.exercises.reduce((sum, ex) => sum + exerciseTonnage(ex, session.exercises[ex.id]), 0);
}

export function weekTonnage(state: TrackerState, week: number): number {
  return DAY_ORDER.reduce((sum, id) => sum + sessionTonnage(state, week, id), 0);
}

export function exerciseLogged(log?: ExerciseLog): boolean {
  return !!log && log.weight != null && log.reps != null;
}

export function sessionLogged(day: DayDef, session?: SessionLog): boolean {
  if (!session) return false;
  return day.exercises.some((ex) => exerciseLogged(session.exercises[ex.id]));
}

export function workoutsDone(state: TrackerState, week: number): number {
  return DAY_ORDER.filter((id) =>
    sessionLogged(DAY_BY_ID[id], state.weeks[String(week)]?.sessions[id]),
  ).length;
}

export function goalMet(reps: number | null | undefined, minReps: number): boolean | null {
  if (reps == null) return null;
  return reps >= minReps;
}

export function resultAt(
  state: TrackerState,
  week: number,
  dayId: DayId,
  exerciseId: string,
): ResultPoint | null {
  const log = state.weeks[String(week)]?.sessions[dayId]?.exercises[exerciseId];
  if (!log || log.weight == null || log.reps == null) return null;
  return { week, weight: log.weight, reps: log.reps };
}

export function latestResult(state: TrackerState, dayId: DayId, exerciseId: string): ResultPoint | null {
  for (let week = WEEKS; week >= 1; week -= 1) {
    const point = resultAt(state, week, dayId, exerciseId);
    if (point) return point;
  }
  return null;
}

export function firstResult(state: TrackerState, dayId: DayId, exerciseId: string): ResultPoint | null {
  for (let week = 1; week <= WEEKS; week += 1) {
    const point = resultAt(state, week, dayId, exerciseId);
    if (point) return point;
  }
  return null;
}

export function previousResult(
  state: TrackerState,
  week: number,
  dayId: DayId,
  exerciseId: string,
): ResultPoint | null {
  for (let w = week - 1; w >= 1; w -= 1) {
    const point = resultAt(state, w, dayId, exerciseId);
    if (point) return point;
  }
  return null;
}

export function weightDelta(state: TrackerState, dayId: DayId, exerciseId: string): number | null {
  const latest = latestResult(state, dayId, exerciseId);
  const first = firstResult(state, dayId, exerciseId);
  if (!latest || !first) return null;
  return round1(latest.weight - first.weight);
}

export function suggestWeight(ex: ExerciseDef, prev: { weight: number; reps: number }): number {
  if (prev.reps < ex.minReps) return prev.weight;
  return round1(prev.weight + stepFor(ex));
}

export function estimateMinutes(day: DayDef): number {
  const sec = day.exercises.reduce((sum, ex) => sum + ex.sets * (40 + ex.restSec), 0);
  return Math.max(20, Math.round(sec / 60));
}

export function elapsedSec(timer: { base: number; runningSince: number | null } | undefined, now: number): number {
  if (!timer) return 0;
  if (!timer.runningSince) return timer.base;
  return timer.base + Math.max(0, Math.floor((now - timer.runningSince) / 1000));
}

export function metricDelta(
  state: TrackerState,
  field: keyof BodyMetrics,
  week: number,
): number | null {
  const current = state.weeks[String(week)]?.body?.[field];
  if (current == null) return null;
  for (let w = 1; w <= WEEKS; w += 1) {
    const value = state.weeks[String(w)]?.body?.[field];
    if (value != null) return round1(current - value);
  }
  return null;
}

export function emptySession(): SessionLog {
  return { exercises: {}, note: "" };
}
