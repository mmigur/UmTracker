import { createInitialState } from "./seed";
import { WEEKS } from "./program";
import type { BodyMetrics, DayId, ExerciseLog, SessionLog, TrackerState, WeekLog } from "./types";

const LOCAL_KEY = "umtracker-v1";
const DAY_IDS: DayId[] = ["push-a", "pull-a", "legs", "push-b", "pull-b"];

type CloudStorage = {
  setItem: (key: string, value: string, cb?: (err: string | null) => void) => void;
  getItem: (key: string, cb: (err: string | null, value?: string) => void) => void;
  getItems?: (keys: string[], cb: (err: string | null, values?: Record<string, string>) => void) => void;
};

function cloud(): CloudStorage | undefined {
  if (typeof window === "undefined") return undefined;
  const tg = window.Telegram?.WebApp;
  if (!tg?.isVersionAtLeast?.("6.9")) return undefined;
  return tg.CloudStorage;
}

function num(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function numOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function normalizeExercise(raw: unknown): ExerciseLog {
  const src = raw && typeof raw === "object" ? (raw as Partial<ExerciseLog>) : {};
  const sets = Array.isArray(src.sets)
    ? src.sets
        .map((set) => {
          if (!set || typeof set !== "object") return null;
          const weight = numOrNull((set as { weight?: unknown }).weight);
          const reps = numOrNull((set as { reps?: unknown }).reps);
          if (weight == null || reps == null) return null;
          return { weight, reps };
        })
        .filter((set): set is { weight: number; reps: number } => set != null)
    : [];
  return { weight: numOrNull(src.weight), reps: numOrNull(src.reps), sets };
}

function normalizeSession(raw: unknown): SessionLog | null {
  if (!raw || typeof raw !== "object") return null;
  const src = raw as Partial<SessionLog> & { exercises?: unknown; timer?: unknown };
  const exercises: Record<string, ExerciseLog> = {};
  if (src.exercises && typeof src.exercises === "object") {
    for (const [id, value] of Object.entries(src.exercises)) exercises[id] = normalizeExercise(value);
  }
  let timer: SessionLog["timer"];
  if (src.timer && typeof src.timer === "object") {
    const t = src.timer as { base?: unknown; runningSince?: unknown };
    timer = {
      base: num(t.base) ?? 0,
      runningSince: num(t.runningSince) ?? null,
    };
  }
  return {
    exercises,
    note: typeof src.note === "string" ? src.note : "",
    completedAt: typeof src.completedAt === "string" ? src.completedAt : undefined,
    timer,
  };
}

function normalizeBody(raw: unknown): BodyMetrics | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const src = raw as Record<string, unknown>;
  const body: BodyMetrics = {};
  for (const key of ["weight", "chest", "biceps", "quads", "shoulders"] as const) {
    const value = num(src[key]);
    if (value != null) body[key] = value;
  }
  return Object.keys(body).length ? body : undefined;
}

function normalizeWeek(raw: unknown): WeekLog {
  const src = raw && typeof raw === "object" ? (raw as { sessions?: unknown; body?: unknown }) : {};
  const sessions: WeekLog["sessions"] = {};
  if (src.sessions && typeof src.sessions === "object") {
    for (const id of DAY_IDS) {
      const session = normalizeSession((src.sessions as Record<string, unknown>)[id]);
      if (session) sessions[id] = session;
    }
  }
  return { sessions, body: normalizeBody(src.body) };
}

export function normalizeState(raw: unknown): TrackerState | null {
  if (!raw || typeof raw !== "object") return null;
  const src = raw as Partial<TrackerState>;
  if (src.version !== 1 || typeof src.startDate !== "string") return null;
  const weeks: Record<string, WeekLog> = {};
  if (src.weeks && typeof src.weeks === "object") {
    for (const [key, value] of Object.entries(src.weeks)) weeks[key] = normalizeWeek(value);
  }
  return {
    version: 1,
    startDate: src.startDate,
    updatedAt: num(src.updatedAt) ?? 0,
    weeks,
  };
}

function readLocal(): TrackerState | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return null;
    return normalizeState(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeLocal(state: TrackerState) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(state));
}

function cloudGet(keys: string[]): Promise<Record<string, string>> {
  const cs = cloud();
  if (!cs) return Promise.resolve({});
  if (cs.getItems) {
    return new Promise((resolve) => {
      cs.getItems!(keys, (err, values) => resolve(err ? {} : values ?? {}));
    });
  }
  return Promise.all(
    keys.map(
      (key) =>
        new Promise<[string, string]>((resolve) => {
          cs.getItem(key, (err, value) => resolve([key, err ? "" : value ?? ""]));
        }),
    ),
  ).then((pairs) => Object.fromEntries(pairs.filter(([, value]) => value)));
}

function cloudSet(key: string, value: string): Promise<void> {
  const cs = cloud();
  if (!cs || value.length > 4096) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      cs.setItem(key, value, () => resolve());
    } catch {
      resolve();
    }
  });
}

async function readCloud(): Promise<TrackerState | null> {
  const keys = ["meta", ...Array.from({ length: WEEKS }, (_, i) => `w${i + 1}`)];
  const values = await cloudGet(keys);
  if (!values.meta) return null;
  let meta: { startDate?: string; updatedAt?: number };
  try {
    meta = JSON.parse(values.meta) as { startDate?: string; updatedAt?: number };
  } catch {
    return null;
  }
  const weeks: Record<string, WeekLog> = {};
  for (let week = 1; week <= WEEKS; week += 1) {
    const raw = values[`w${week}`];
    if (!raw) continue;
    try {
      weeks[String(week)] = normalizeWeek(JSON.parse(raw));
    } catch {
      /* skip broken week */
    }
  }
  return normalizeState({ version: 1, startDate: meta.startDate, updatedAt: meta.updatedAt, weeks });
}

async function writeCloud(state: TrackerState) {
  const jobs = [
    cloudSet("meta", JSON.stringify({ startDate: state.startDate, updatedAt: state.updatedAt })),
  ];
  for (let week = 1; week <= WEEKS; week += 1) {
    const data = state.weeks[String(week)];
    if (!data) continue;
    jobs.push(cloudSet(`w${week}`, JSON.stringify(data)));
  }
  await Promise.all(jobs);
}

export async function loadState(): Promise<TrackerState> {
  const local = readLocal();
  let remote: TrackerState | null = null;
  try {
    remote = await readCloud();
  } catch {
    remote = null;
  }
  if (local && remote) return local.updatedAt >= remote.updatedAt ? local : remote;
  return local ?? remote ?? createInitialState();
}

export function saveState(state: TrackerState) {
  try {
    writeLocal(state);
  } catch {
    /* private mode */
  }
  void writeCloud(state);
}
