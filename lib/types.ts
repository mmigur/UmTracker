export type DayId = "push-a" | "pull-a" | "legs" | "push-b" | "pull-b";

export type SetLog = {
  weight: number;
  reps: number;
};

export type ExerciseLog = {
  weight: number | null;
  reps: number | null;
  sets: SetLog[];
};

export type SessionTimer = {
  base: number;
  runningSince: number | null;
};

export type SessionLog = {
  exercises: Record<string, ExerciseLog>;
  note: string;
  completedAt?: string;
  timer?: SessionTimer;
};

export type BodyMetrics = {
  weight?: number;
  chest?: number;
  biceps?: number;
  quads?: number;
  shoulders?: number;
};

export type WeekLog = {
  sessions: Partial<Record<DayId, SessionLog>>;
  body?: BodyMetrics;
};

export type TrackerState = {
  version: 1;
  startDate: string;
  updatedAt: number;
  weeks: Record<string, WeekLog>;
};

export type ResultPoint = {
  week: number;
  weight: number;
  reps: number;
};
