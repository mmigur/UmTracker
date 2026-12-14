import { useState } from "react";
import { DAY_BY_ID, DAY_ORDER, WEEKS, programLabel } from "@/lib/program";
import {
  firstResult,
  formatDelta,
  formatNum,
  formatRange,
  goalMet,
  latestResult,
  metricDelta,
  parseNum,
  sessionTonnage,
  suggestWeight,
  weekStart,
  weekTonnage,
  workoutsDone,
  addDays,
} from "@/lib/progress";
import { normalizeState } from "@/lib/storage";
import type { BodyMetrics, DayId, TrackerState } from "@/lib/types";

const METRICS: { key: keyof BodyMetrics; label: string; unit: string }[] = [
  { key: "weight", label: "Вес тела", unit: "кг" },
  { key: "chest", label: "Грудь", unit: "см" },
  { key: "biceps", label: "Бицепс", unit: "см" },
  { key: "quads", label: "Квадрицепс", unit: "см" },
  { key: "shoulders", label: "Плечи", unit: "см" },
];

export function ProgressView({
  state,
  week,
  onWeek,
  onStartDate,
  onBody,
  onImport,
}: {
  state: TrackerState;
  week: number;
  onWeek: (week: number) => void;
  onStartDate: (iso: string) => void;
  onBody: (week: number, field: keyof BodyMetrics, value: number | undefined) => void;
  onImport: (state: TrackerState) => void;
}) {
  const [dayId, setDayId] = useState<DayId>("push-a");
  const [backup, setBackup] = useState("");
  const [message, setMessage] = useState("");
  const day = DAY_BY_ID[dayId];
  const totals = Array.from({ length: WEEKS }, (_, i) => weekTonnage(state, i + 1));
  const max = Math.max(1, ...totals);
  const start = weekStart(state.startDate, week);

  async function copyBackup() {
    const text = JSON.stringify(state);
    setBackup(text);
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Копия в буфере обмена.");
    } catch {
      setMessage("Скопируй текст из поля вручную.");
    }
  }

  function applyImport() {
    try {
      const parsed = normalizeState(JSON.parse(backup));
      if (!parsed) {
        setMessage("В этой копии нет данных трекера.");
        return;
      }
      onImport({ ...parsed, updatedAt: Date.now() });
      setMessage("Копия загружена.");
    } catch {
      setMessage("Текст копии не читается.");
    }
  }

  return (
    <div className="scroll">
      <p className="kicker">Прогресс</p>
      <h1 style={{ fontSize: 34 }}>12 недель</h1>
      <p className="sub">{formatRange(start, addDays(start, 6))} · неделя {week}</p>

      <div className="bars" aria-label="Тоннаж по неделям">
        {totals.map((value, index) => (
          <button key={index} type="button" className={week === index + 1 ? "on" : ""} onClick={() => onWeek(index + 1)}>
            <span className="bar" style={{ height: `${Math.max(6, (value / max) * 100)}%` }} />
            {index + 1}
          </button>
        ))}
      </div>

      <div className="stats" style={{ marginTop: 12 }}>
        <article className="card stat">
          <span>Тоннаж недели</span>
          <strong>{formatNum(weekTonnage(state, week))}</strong>
        </article>
        <article className="card stat">
          <span>Тренировок</span>
          <strong>
            {workoutsDone(state, week)}
            <span style={{ fontSize: 16, color: "var(--muted)" }}> / 5</span>
          </strong>
        </article>
      </div>

      <div className="day-picks">
        {DAY_ORDER.map((id) => (
          <button key={id} type="button" className={dayId === id ? "on" : ""} onClick={() => setDayId(id)}>
            {DAY_BY_ID[id].short} {DAY_BY_ID[id].title}
          </button>
        ))}
      </div>

      <p className="legend">
        Тоннаж дня: <b>{formatNum(sessionTonnage(state, week, dayId))} кг</b>. Клетка зелёная, если худший подход добрал цель.
        Оранжевая — повторов меньше, вес на следующий раз тот же.
      </p>

      {day.exercises.map((ex) => {
        const point = state.weeks[String(week)]?.sessions[dayId]?.exercises[ex.id];
        const met = goalMet(point?.reps, ex.minReps);
        const latest = latestResult(state, dayId, ex.id);
        const first = firstResult(state, dayId, ex.id);
        const delta = latest && first ? latest.weight - first.weight : null;
        const next = latest ? suggestWeight(ex, latest) : ex.programKg;
        return (
          <article key={ex.id} className="card" style={{ marginTop: 8 }}>
            <b>{ex.name}</b>
            <p className="quiet" style={{ margin: "4px 0 0" }}>
              {ex.sets} × {ex.repsLabel} · {programLabel(ex)}
            </p>
            <div className="meta-row">
              {point?.weight != null && point.reps != null ? (
                <span className={`pill ${met ? "ok" : "miss"}`}>
                  {formatNum(point.weight)} кг × {point.reps}
                </span>
              ) : (
                <span className="pill">неделя пустая</span>
              )}
              {latest ? <span className="pill">сейчас {formatNum(latest.weight)} кг</span> : null}
              {delta != null ? <span className="pill">Δ {formatDelta(delta)}</span> : null}
            </div>
            {next != null && latest ? (
              <p className="hint" style={{ margin: 0 }}>
                {latest.reps >= ex.minReps
                  ? `Цель взята. Дальше ${formatNum(next)} кг.`
                  : `Добери до ${ex.minReps} повторов на ${formatNum(latest.weight)} кг.`}
              </p>
            ) : null}
            <div className="cells" aria-hidden="true">
              {Array.from({ length: WEEKS }, (_, index) => {
                const cell = state.weeks[String(index + 1)]?.sessions[dayId]?.exercises[ex.id];
                const status = goalMet(cell?.reps, ex.minReps);
                const cls = [status == null ? "" : status ? "ok" : "miss", week === index + 1 ? "sel" : ""].filter(Boolean).join(" ");
                return <i key={index} className={cls} />;
              })}
            </div>
          </article>
        );
      })}

      <p className="section-title">Замеры недели</p>
      <div className="card metrics">
        {METRICS.map((metric) => {
          const value = state.weeks[String(week)]?.body?.[metric.key];
          const delta = metricDelta(state, metric.key, week);
          return (
            <label key={metric.key} className="metric">
              <span>
                {metric.label}
                <small className="quiet">
                  {" "}
                  {metric.unit}
                  {delta != null ? ` · Δ ${formatDelta(delta)}` : ""}
                </small>
              </span>
              <input
                inputMode="decimal"
                value={value ?? ""}
                onChange={(event) => {
                  const raw = event.target.value;
                  onBody(week, metric.key, raw.trim() === "" ? undefined : parseNum(raw) ?? undefined);
                }}
              />
            </label>
          );
        })}
      </div>

      <p className="section-title">Старт программы</p>
      <div className="card">
        <label className="metric">
          <span>Понедельник первой недели</span>
          <input className="date-input" type="date" value={state.startDate} onChange={(event) => onStartDate(event.target.value)} />
        </label>
      </div>

      <p className="section-title">Резервная копия</p>
      <div className="card backup">
        <p className="quiet" style={{ margin: 0 }}>
          Данные лежат в Telegram и на этом телефоне. Копия пригодится, если откроешь трекер в другом месте.
        </p>
        <textarea value={backup} onChange={(event) => setBackup(event.target.value)} placeholder="Здесь появится копия" />
        <div className="row-btns">
          <button className="ghost-btn" type="button" onClick={() => void copyBackup()}>
            Скопировать
          </button>
          <button className="ghost-btn" type="button" onClick={applyImport}>
            Загрузить
          </button>
        </div>
        {message ? <p className="hint">{message}</p> : null}
      </div>
    </div>
  );
}
