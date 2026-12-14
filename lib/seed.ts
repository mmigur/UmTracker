import { DEFAULT_START } from "./program";
import type { DayId, ExerciseLog, SessionLog, TrackerState, WeekLog } from "./types";

function entry(weight: number, reps: number): ExerciseLog {
  return { weight, reps, sets: [] };
}

function session(exercises: Record<string, ExerciseLog>, completedAt: string): SessionLog {
  return { exercises, note: "", completedAt };
}

function weekOne(): WeekLog {
  const pushB: SessionLog = session(
    {
      "pb-incline": entry(20, 13),
      "pb-press": entry(45, 13),
      "pb-fly": entry(41, 13),
      "pb-shoulder": entry(10, 13),
      "pb-lateral": entry(10, 13),
      "pb-pushdown": entry(20, 12),
    },
    "2026-12-18",
  );
  const pullB: SessionLog = session(
    {
      "lb-pulldown": entry(47, 12),
      "lb-row": entry(47, 13),
      "lb-db-row": entry(30, 13),
      "lb-pullover": entry(22, 16),
      "lb-reverse-fly": entry(22, 12),
      "lb-curl": entry(12, 12),
    },
    "2026-12-19",
  );
  return {
    sessions: { "push-b": pushB, "pull-b": pullB } satisfies Partial<Record<DayId, SessionLog>>,
    body: { weight: 68, chest: 95, biceps: 31, quads: 58 },
  };
}

export function createInitialState(now = Date.now()): TrackerState {
  return {
    version: 1,
    startDate: DEFAULT_START,
    updatedAt: now,
    weeks: { "1": weekOne() },
  };
}
