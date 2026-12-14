import { DAY_BY_ID, DAY_ORDER, WEEKS, WEEKDAY_TO_DAY, programLabel, restFor, type DayDef } from "@/lib/program";
import {
  estimateMinutes,
  formatDay,
  formatNum,
  formatRange,
  previousResult,
  programWeek,
  sessionLogged,
  weekStart,
  weekTonnage,
  workoutsDone,
  addDays,
} from "@/lib/progress";
import type { DayId, TrackerState } from "@/lib/types";

export function HomeView({
  state,
  now,
  name,
  onOpen,
}: {
  state: TrackerState;
  now: Date;
  name: string;
  onOpen: (dayId: DayId, autostart: boolean) => void;
}) {
  const { week, over } = programWeek(state.startDate, now);
  const dayId = WEEKDAY_TO_DAY[now.getDay()];
  const rest = restFor(now.getDay());
  const start = weekStart(state.startDate, week);
  const day = dayId ? DAY_BY_ID[dayId] : null;
  const session = dayId ? state.weeks[String(week)]?.sessions[dayId] : undefined;
  const logged = day ? sessionLogged(day, session) : false;
  const done = workoutsDone(state, week);
  const tonnage = weekTonnage(state, week);

  return (
    <div className="scroll">
      <p className="kicker">{name ? `${name} · неделя ${week} из ${WEEKS}` : `Неделя ${week} из ${WEEKS}`}</p>
      <h1>{formatDay(now)}</h1>
      <p className="sub">{formatRange(start, addDays(start, 6))}</p>
      <div className="rail" aria-hidden="true">
        {Array.from({ length: WEEKS }, (_, i) => (
          <i key={i} className={i + 1 === week ? "on" : i + 1 < week ? "past" : ""} />
        ))}
      </div>
      {over ? <p className="warn">12 недель программы уже позади. Можно править последнюю неделю.</p> : null}

      {day ? (
        <TrainingCard
          day={day}
          state={state}
          week={week}
          logged={logged}
          onOpen={() => onOpen(day.id, !logged)}
        />
      ) : rest ? (
        <section className="card hero">
          <p className="kicker">Отдых</p>
          <h2 style={{ margin: "4px 0", fontFamily: "var(--display)", letterSpacing: "-0.04em" }}>{rest.title}</h2>
          <p className="sub">{rest.text}</p>
          <p className="hint">Ближайшую тренировку можно открыть во вкладке «Программа». Она запишется в эту неделю.</p>
        </section>
      ) : null}

      <p className="section-title">Эта неделя</p>
      <div className="stats">
        <article className="card stat">
          <span>Тренировок</span>
          <strong>
            {done}
            <span style={{ fontSize: 16, color: "var(--muted)" }}> / 5</span>
          </strong>
        </article>
        <article className="card stat">
          <span>Тоннаж</span>
          <strong>{formatNum(tonnage)}</strong>
        </article>
      </div>
      <div className="dots" aria-label="Дни недели">
        {DAY_ORDER.map((id) => {
          const item = DAY_BY_ID[id];
          const on = sessionLogged(item, state.weeks[String(week)]?.sessions[id]);
          return (
            <span key={id} className={on ? "on" : ""}>
              {item.short}
            </span>
          );
        })}
      </div>
      <p className="hint">Зелёное — цель по повторам взята, в следующий раз прибавь вес. Оранжевое — оставь вес и добери повторы.</p>
    </div>
  );
}

function TrainingCard({
  day,
  state,
  week,
  logged,
  onOpen,
}: {
  day: DayDef;
  state: TrackerState;
  week: number;
  logged: boolean;
  onOpen: () => void;
}) {
  return (
    <section className="card hero">
      <p className="kicker">Сегодня</p>
      <h2 style={{ margin: 0, fontFamily: "var(--display)", fontSize: 36, letterSpacing: "-0.045em" }}>{day.title}</h2>
      <p className="focus">{day.focus}</p>
      <div className="meta-row">
        <span className="pill">{day.exercises.length} упражнений</span>
        <span className="pill">~{estimateMinutes(day)} мин</span>
        {logged ? <span className="pill ok">есть запись</span> : null}
      </div>
      <button className="cta" type="button" onClick={onOpen}>
        {logged ? "Открыть тренировку" : "Начать тренировку"}
      </button>
      <ul className="plan">
        {day.exercises.map((ex, index) => {
          const prev = previousResult(state, week, day.id, ex.id);
          return (
            <li key={ex.id}>
              <span className="idx">{index + 1}</span>
              <div>
                <b>{ex.name}</b>
                <small>
                  {ex.sets} × {ex.repsLabel} · {programLabel(ex)}
                </small>
              </div>
              <small>{prev ? `${formatNum(prev.weight)} кг` : ""}</small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
