import type { DayId } from "./types";

export type ExerciseDef = {
  id: string;
  name: string;
  sets: number;
  repsLabel: string;
  minReps: number;
  programWeight: string;
  programKg: number | null;
  restSec: number;
};

export type DayDef = {
  id: DayId;
  weekday: number;
  short: string;
  weekdayName: string;
  title: string;
  focus: string;
  exercises: ExerciseDef[];
};

export const WEEKS = 12;
export const DEFAULT_START = "2026-12-14";
export const DAY_ORDER: DayId[] = ["push-a", "pull-a", "legs", "push-b", "pull-b"];

const compound = 120;
const heavy = 150;
const accessory = 75;

function ex(
  id: string,
  name: string,
  sets: number,
  repsLabel: string,
  minReps: number,
  programWeight: string,
  programKg: number | null,
  restSec: number,
): ExerciseDef {
  return { id, name, sets, repsLabel, minReps, programWeight, programKg, restSec };
}

export const DAYS: DayDef[] = [
  {
    id: "push-a",
    weekday: 1,
    short: "Пн",
    weekdayName: "Понедельник",
    title: "Push A",
    focus: "Грудь + плечи",
    exercises: [
      ex("pa-incline", "Наклонный жим гантелей 30°", 3, "12", 12, "20", 20, compound),
      ex("pa-press", "Жим от себя в тренажёре", 3, "12", 12, "45", 45, compound),
      ex("pa-crossover", "Сведение верхних блоков к животу", 3, "12", 12, "9–11", null, accessory),
      ex("pa-lateral", "Махи гантелями в стороны", 5, "12", 12, "10", 10, accessory),
      ex("pa-pushdown", "Разгибание рук на верхнем блоке", 3, "12", 12, "18", 18, accessory),
    ],
  },
  {
    id: "pull-a",
    weekday: 2,
    short: "Вт",
    weekdayName: "Вторник",
    title: "Pull A",
    focus: "Спина + бицепс",
    exercises: [
      ex("la-pulldown", "Тяга верхнего блока к груди", 3, "12", 12, "45", 45, compound),
      ex("la-row", "Горизонтальная тяга нижнего блока", 3, "12", 12, "47", 47, compound),
      ex("la-chest-row", "Тяга с упором грудью в тренажёре", 2, "12", 12, "30", 30, compound),
      ex("la-pullover", "Пуловер на верхнем блоке", 2, "15", 15, "22", 22, accessory),
      ex("la-reverse-fly", "Обратная бабочка", 3, "12–15", 12, "20", 20, accessory),
      ex("la-curl", "Сгибание рук с гантелями", 3, "12", 12, "10", 10, accessory),
    ],
  },
  {
    id: "legs",
    weekday: 4,
    short: "Чт",
    weekdayName: "Четверг",
    title: "Legs",
    focus: "Ноги + пресс",
    exercises: [
      ex("lg-squat", "Приседания со штангой", 3, "12", 12, "40", 40, heavy),
      ex("lg-legpress", "Жим ногами", 3, "12", 12, "40 + платформа", 40, compound),
      ex("lg-legcurl", "Сгибание ног лёжа", 3, "12", 12, "41", 41, accessory),
      ex("lg-legext", "Разгибание ног", 2, "12", 12, "27", 27, accessory),
      ex("lg-crunch", "Abdominal Crunch", 3, "12", 12, "41", 41, 60),
    ],
  },
  {
    id: "push-b",
    weekday: 5,
    short: "Пт",
    weekdayName: "Пятница",
    title: "Push B",
    focus: "Грудь + плечи",
    exercises: [
      ex("pb-incline", "Наклонный жим гантелей 30°", 3, "12", 12, "20", 20, compound),
      ex("pb-press", "Жим от себя в тренажёре", 3, "12", 12, "45", 45, compound),
      ex("pb-fly", "Бабочка", 2, "12", 12, "41", 41, accessory),
      ex("pb-shoulder", "Жим гантелей сидя", 2, "12", 12, "10", 10, compound),
      ex("pb-lateral", "Махи гантелями в стороны", 5, "12", 12, "10", 10, accessory),
      ex("pb-pushdown", "Разгибание рук на верхнем блоке", 3, "12", 12, "18", 18, accessory),
    ],
  },
  {
    id: "pull-b",
    weekday: 6,
    short: "Сб",
    weekdayName: "Суббота",
    title: "Pull B",
    focus: "Спина + бицепс",
    exercises: [
      ex("lb-pulldown", "Тяга верхнего блока к груди", 3, "12", 12, "45", 45, compound),
      ex("lb-row", "Горизонтальная тяга нижнего блока", 3, "12", 12, "47", 47, compound),
      ex("lb-db-row", "Тяга гантели к поясу одной рукой", 3, "12", 12, "30", 30, compound),
      ex("lb-pullover", "Пуловер на верхнем блоке", 2, "15", 15, "22", 22, accessory),
      ex("lb-reverse-fly", "Обратная бабочка", 3, "12–15", 12, "20", 20, accessory),
      ex("lb-curl", "Сгибание рук с гантелями", 3, "12", 12, "10", 10, accessory),
    ],
  },
];

export const DAY_BY_ID: Record<DayId, DayDef> = {
  "push-a": DAYS[0],
  "pull-a": DAYS[1],
  legs: DAYS[2],
  "push-b": DAYS[3],
  "pull-b": DAYS[4],
};

export const WEEKDAY_TO_DAY: Partial<Record<number, DayId>> = {
  1: "push-a",
  2: "pull-a",
  4: "legs",
  5: "push-b",
  6: "pull-b",
};

export function restFor(weekday: number): { title: string; text: string } | null {
  if (weekday === 3) return { title: "Среда", text: "Прогулка, сон, питание." };
  if (weekday === 0) return { title: "Воскресенье", text: "Восстановление. Завтра Push A." };
  return null;
}

export function stepFor(ex: ExerciseDef): number {
  return ex.name.toLowerCase().includes("гантел") ? 1 : 2.5;
}

export function programLabel(ex: ExerciseDef): string {
  if (ex.programKg != null && ex.programWeight === String(ex.programKg)) return `${ex.programWeight} кг`;
  return ex.programWeight;
}
