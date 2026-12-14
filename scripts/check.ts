import { createInitialState } from "../lib/seed";
import { programWeek, sessionTonnage, weekTonnage, workoutsDone } from "../lib/progress";

const state = createInitialState(0);
const push = sessionTonnage(state, 1, "push-b");
const pull = sessionTonnage(state, 1, "pull-b");
const total = weekTonnage(state, 1);
const done = workoutsDone(state, 1);

if (push !== 5231) throw new Error(`push-b tonnage ${push}`);
if (pull !== 6623) throw new Error(`pull-b tonnage ${pull}`);
if (total !== 11854) throw new Error(`week tonnage ${total}`);
if (done !== 2) throw new Error(`workouts ${done}`);

const start = "2026-12-14";
const week1 = programWeek(start, new Date(2026, 11, 14)).week;
const week2 = programWeek(start, new Date(2026, 11, 21)).week;
const still1 = programWeek(start, new Date(2026, 11, 20)).week;
if (week1 !== 1 || week2 !== 2 || still1 !== 1) {
  throw new Error(`weeks ${week1} ${still1} ${week2}`);
}

console.log("ok", push, pull, total);
