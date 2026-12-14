import { useEffect, useState } from "react";
import { DAY_BY_ID, WEEKS, programLabel, stepFor } from "@/lib/program";
import {
  elapsedSec,
  emptySession,
  formatClock,
  formatNum,
  goalMet,
  parseNum,
  previousResult,
  suggestWeight,
} from "@/lib/progress";
import type { DayId, ExerciseLog, SessionLog, TrackerState } from "@/lib/types";
import type { ExerciseDef } from "@/lib/program";
import { haptic } from "@/lib/telegram";

type Draft = { w: string; r: string };

function initialDraft(ex: ExerciseDef, log: ExerciseLog | undefined, suggested: number | null): Draft {
  const last = log?.sets[log.sets.length - 1];
  if (last) return { w: String(last.weight), r: String(last.reps) };
  if (log?.weight != null) return { w: String(log.weight), r: String(log.reps ?? ex.minReps) };
  if (suggested != null) return { w: String(suggested), r: String(ex.minReps) };
  return { w: "", r: String(ex.minReps) };
}

function withExercise(session: SessionLog, id: string, log: ExerciseLog): SessionLog {
  return { ...session, exercises: { ...session.exercises, [id]: log } };
}

function summarize(sets: { weight: number; reps: number }[]): { weight: number | null; reps: number | null } {
  if (!sets.length) return { weight: null, reps: null };
  let worst = sets[0];
  for (const set of sets) if (set.reps < worst.reps) worst = set;
  return { weight: worst.weight, reps: worst.reps };
}

export function SessionView({
  state,
  now,
  week,
  dayId,
  onWeek,
  onPatch,
  onClose,
  onStart,
  onPause,
  onFinish,
  onRest,
  restLeft,
  onAddRest,
  onSkipRest,
}: {
  state: TrackerState;
  now: number;
  week: number;
  dayId: DayId;
  onWeek: (week: number) => void;
  onPatch: (recipe: (session: SessionLog) => SessionLog) => void;
  onClose: () => void;
  onStart: () => void;
  onPause: () => void;
  onFinish: () => void;
  onRest: (seconds: number) => void;
  restLeft: number | null;
  onAddRest: () => void;
  onSkipRest: () => void;
}) {
  const day = DAY_BY_ID[dayId];
  const session = state.weeks[String(week)]?.sessions[dayId] ?? emptySession();
  const running = !!session.timer?.runningSince;
  const elapsed = elapsedSec(session.timer, now);
  const [openId, setOpenId] = useState(day.exercises[0]?.id ?? "");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});

  useEffect(() => {
    const next: Record<string, Draft> = {};
    for (const ex of day.exercises) {
      const prev = previousResult(state, week, dayId, ex.id);
      const suggested = prev ? suggestWeight(ex, prev) : ex.programKg;
      next[ex.id] = initialDraft(ex, session.exercises[ex.id], suggested);
    }
    setDrafts(next);
    setOpenId(day.exercises[0]?.id ?? "");
    // Drafts reset only when the workout slot changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week, dayId]);

  function setDraft(id: string, patch: Partial<Draft>) {
    setDrafts((prev) => ({ ...prev, [id]: { w: prev[id]?.w ?? "", r: prev[id]?.r ?? "", ...patch } }));
  }

  function addSet(ex: ExerciseDef) {
    const weight = parseNum(drafts[ex.id]?.w ?? "");
    const reps = parseNum(drafts[ex.id]?.r ?? "");
    if (weight == null || reps == null || weight <= 0 || reps <= 0) return;
    onPatch((current) => {
      const prev = current.exercises[ex.id] ?? { weight: null, reps: null, sets: [] };
      const sets = [...prev.sets, { weight, reps }];
      return withExercise(current, ex.id, { ...summarize(sets), sets });
    });
    onRest(ex.restSec);
    haptic("light");
  }

  function removeSet(ex: ExerciseDef, index: number) {
    onPatch((current) => {
      const prev = current.exercises[ex.id];
      if (!prev) return current;
      const sets = prev.sets.filter((_, i) => i !== index);
      return withExercise(current, ex.id, { ...summarize(sets), sets });
    });
  }

  function saveSummary(ex: ExerciseDef) {
    const weight = parseNum(drafts[ex.id]?.w ?? "");
    const reps = parseNum(drafts[ex.id]?.r ?? "");
    if (weight == null || reps == null || weight <= 0 || reps <= 0) return;
    onPatch((current) => withExercise(current, ex.id, { weight, reps, sets: [] }));
    haptic("success");
  }

  return (
    <div className="scroll">
      <div className="session-top">
        <button className="back" type="button" onClick={onClose} aria-label="Назад">
          ←
        </button>
        <div style={{ flex: 1 }}>
          <p className="kicker" style={{ marginBottom: 2 }}>
            {day.weekdayName}
          </p>
          <h1 style={{ fontSize: 32 }}>{day.title}</h1>
          <p className="sub">{day.focus}</p>
        </div>
      </div>

      <div className={`clock ${running ? "live" : ""}`}>
        <div className="clock-row">
          <div>
            <span className="quiet">{running ? "идёт тренировка" : "таймер"}</span>
            <strong>{formatClock(elapsed)}</strong>
          </div>
          <button className="cta" style={{ width: 132, height: 48 }} type="button" onClick={running ? onPause : onStart}>
            {running ? "Пауза" : elapsed > 0 ? "Дальше" : "Старт"}
          </button>
        </div>
        <div className="week-switch" style={{ marginTop: 12 }}>
          <button type="button" onClick={() => onWeek(Math.max(1, week - 1))} aria-label="Предыдущая неделя">
            ‹
          </button>
          <span>Неделя {week}</span>
          <button type="button" onClick={() => onWeek(Math.min(WEEKS, week + 1))} aria-label="Следующая неделя">
            ›
          </button>
        </div>
      </div>

      {restLeft != null ? (
        <div className={`rest inline ${restLeft === 0 ? "go" : ""}`}>
          <div>
            <span className="quiet" style={{ color: "inherit" }}>
              {restLeft === 0 ? "Отдых закончился" : "Отдых"}
            </span>
            <strong>{restLeft === 0 ? "поехали" : formatClock(restLeft)}</strong>
          </div>
          {restLeft > 0 ? (
            <div className="rest-actions">
              <button type="button" onClick={onAddRest}>
                +15
              </button>
              <button type="button" onClick={onSkipRest}>
                Пропустить
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {day.exercises.map((ex, index) => {
        const log = session.exercises[ex.id];
        const open = openId === ex.id;
        const prev = previousResult(state, week, dayId, ex.id);
        const suggested = prev ? suggestWeight(ex, prev) : ex.programKg;
        const draft = drafts[ex.id] ?? initialDraft(ex, log, suggested);
        const met = goalMet(log?.reps, ex.minReps);
        const doneSets = log?.sets.length ?? 0;
        return (
          <article key={ex.id} className={`exercise ${open ? "open" : ""}`}>
            <button className="ex-head" type="button" onClick={() => setOpenId(ex.id)} style={{ width: "100%", background: "transparent", border: 0, padding: 0, textAlign: "left" }}>
              <div>
                <span className="quiet">
                  {index + 1} · {ex.sets} × {ex.repsLabel} · {programLabel(ex)}
                </span>
                <b className="ex-name">{ex.name}</b>
              </div>
              <span className="sets-left">
                {doneSets > 0 ? `${doneSets}/${ex.sets}` : log?.reps != null ? `${formatNum(log.weight ?? 0)} × ${log.reps}` : "—"}
              </span>
            </button>
            {met != null ? (
              <span className={`pill ${met ? "ok" : "miss"}`} style={{ marginTop: 8 }}>
                {met ? `цель взята · ${log?.reps}` : `до цели ${ex.minReps} · сейчас ${log?.reps}`}
              </span>
            ) : null}
            {open ? (
              <>
                <p className="hint" style={{ marginTop: 8 }}>
                  {prev
                    ? `Прошлый раз ${formatNum(prev.weight)} кг × ${prev.reps}. ${
                        prev.reps >= ex.minReps ? `Сегодня можно ${formatNum(suggestWeight(ex, prev))} кг.` : "Вес пока тот же."
                      }`
                    : suggested != null
                      ? `Старт программы: ${formatNum(suggested)} кг.`
                      : `Рабочий вес по программе: ${ex.programWeight}.`}
                </p>
                <div className="steppers">
                  <Stepper
                    label="Вес"
                    suffix="кг"
                    step={stepFor(ex)}
                    value={draft.w}
                    onChange={(w) => setDraft(ex.id, { w })}
                  />
                  <Stepper
                    label="Повторы"
                    suffix="раз"
                    step={1}
                    value={draft.r}
                    onChange={(r) => setDraft(ex.id, { r })}
                  />
                </div>
                {log?.sets.length ? (
                  <div className="set-chips">
                    {log.sets.map((set, setIndex) => (
                      <button key={`${set.weight}-${set.reps}-${setIndex}`} className="chip" type="button" onClick={() => removeSet(ex, setIndex)}>
                        {formatNum(set.weight)}×{set.reps}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className="actions">
                  <button className="cta" type="button" onClick={() => addSet(ex)}>
                    Подход
                  </button>
                  <button className="ghost-btn" type="button" onClick={() => onRest(ex.restSec)}>
                    Отдых
                  </button>
                </div>
                <button className="ghost-btn slim" style={{ marginTop: 8 }} type="button" onClick={() => saveSummary(ex)}>
                  Записать итог, как в таблице
                </button>
              </>
            ) : null}
          </article>
        );
      })}

      <label className="quiet" htmlFor="note" style={{ display: "block", marginTop: 16 }}>
        Заметки
      </label>
      <textarea
        id="note"
        className="note"
        placeholder="Самочувствие, техника, сон"
        value={session.note}
        onChange={(event) => onPatch((current) => ({ ...current, note: event.target.value }))}
      />
      <div className="finish-row">
        <button className="ghost-btn" type="button" onClick={onClose}>
          Свернуть
        </button>
        <button className="cta" type="button" onClick={onFinish}>
          Завершить
        </button>
      </div>
    </div>
  );
}

function Stepper({
  label,
  suffix,
  step,
  value,
  onChange,
}: {
  label: string;
  suffix: string;
  step: number;
  value: string;
  onChange: (value: string) => void;
}) {
  function bump(dir: number) {
    const current = parseNum(value) ?? 0;
    const next = Math.max(0, Math.round((current + dir * step) * 10) / 10);
    onChange(String(next));
  }
  return (
    <div className="stepper">
      <span>
        {label}, {suffix}
      </span>
      <div className="row">
        <button type="button" onClick={() => bump(-1)} aria-label={`Меньше: ${label}`}>
          −
        </button>
        <input inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value)} aria-label={label} />
        <button type="button" onClick={() => bump(1)} aria-label={`Больше: ${label}`}>
          +
        </button>
      </div>
    </div>
  );
}
