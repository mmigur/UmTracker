import { DAYS, programLabel } from "@/lib/program";
import { estimateMinutes, sessionLogged } from "@/lib/progress";
import type { DayId, TrackerState } from "@/lib/types";

export function ProgramView({
  state,
  week,
  onOpen,
}: {
  state: TrackerState;
  week: number;
  onOpen: (dayId: DayId) => void;
}) {
  return (
    <div className="scroll">
      <p className="kicker">Программа</p>
      <h1 style={{ fontSize: 34 }}>5 дней</h1>
      <p className="sub">Среда и воскресенье — отдых. Запись идёт в неделю {week}.</p>
      {DAYS.map((day) => {
        const logged = sessionLogged(day, state.weeks[String(week)]?.sessions[day.id]);
        return (
          <article key={day.id} className="card" style={{ marginTop: 10 }}>
            <p className="kicker">
              {day.weekdayName}
              {logged ? " · записано" : ""}
            </p>
            <h2 style={{ margin: "4px 0", fontFamily: "var(--display)", letterSpacing: "-0.04em" }}>
              {day.title}
            </h2>
            <p className="sub">
              {day.focus} · {day.exercises.length} упражнений · ~{estimateMinutes(day)} мин
            </p>
            <ul className="plan">
              {day.exercises.map((ex, index) => (
                <li key={ex.id}>
                  <span className="idx">{index + 1}</span>
                  <div>
                    <b>{ex.name}</b>
                    <small>
                      {ex.sets} × {ex.repsLabel} · {programLabel(ex)} · отдых {ex.restSec} с
                    </small>
                  </div>
                </li>
              ))}
            </ul>
            <button className="cta" style={{ marginTop: 14 }} type="button" onClick={() => onOpen(day.id)}>
              Начать {day.title}
            </button>
          </article>
        );
      })}
    </div>
  );
}
