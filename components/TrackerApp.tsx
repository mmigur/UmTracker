"use client";

import { useEffect, useRef, useState } from "react";
import { HomeView } from "@/components/HomeView";
import { ProgramView } from "@/components/ProgramView";
import { ProgressView } from "@/components/ProgressView";
import { SessionView } from "@/components/SessionView";
import { DAY_BY_ID, DAY_ORDER } from "@/lib/program";
import { elapsedSec, emptySession, formatClock, programWeek, todayISO } from "@/lib/progress";
import { loadState, saveState } from "@/lib/storage";
import { beep, haptic, initTelegram, setClosingConfirmation } from "@/lib/telegram";
import type { BodyMetrics, DayId, SessionLog, TrackerState } from "@/lib/types";

type Tab = "today" | "progress" | "program" | "session";

export default function TrackerApp() {
  const [state, setState] = useState<TrackerState | null>(null);
  const [tab, setTab] = useState<Tab>("today");
  const [week, setWeek] = useState(1);
  const [dayId, setDayId] = useState<DayId>("push-a");
  const [name, setName] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [restUntil, setRestUntil] = useState<number | null>(null);
  const ready = useRef(false);
  const restFired = useRef(false);

  useEffect(() => {
    let tries = 0;
    let timer = 0;
    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      const tg = initTelegram();
      const first = tg?.initDataUnsafe?.user?.first_name;
      if (first) setName(first);
      if (tg || tries > 30) return;
      tries += 1;
      timer = window.setTimeout(tick, 100);
    };
    const existing = document.querySelector<HTMLScriptElement>("script[data-telegram-web-app]");
    if (existing) tick();
    else {
      const script = document.createElement("script");
      script.src = "https://telegram.org/js/telegram-web-app.js";
      script.dataset.telegramWebApp = "1";
      script.onload = () => tick();
      document.body.appendChild(script);
    }
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadState().then((loaded) => {
      if (cancelled) return;
      setState(loaded);
      setWeek(programWeek(loaded.startDate).week);
      ready.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready.current || !state) return;
    const timer = window.setTimeout(() => saveState(state), 350);
    return () => window.clearTimeout(timer);
  }, [state]);

  const running = findRunning(state);
  const timerOn = running != null;
  const restLeft = restUntil == null ? null : Math.max(0, Math.ceil((restUntil - now) / 1000));
  const ticking = tab === "session" || restUntil != null || timerOn;

  useEffect(() => {
    if (!ticking) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [ticking]);

  useEffect(() => {
    setClosingConfirmation(timerOn);
  }, [timerOn]);

  useEffect(() => {
    if (restLeft == null) {
      restFired.current = false;
      return;
    }
    if (restLeft === 0 && !restFired.current) {
      restFired.current = true;
      haptic("success");
      beep();
    }
  }, [restLeft]);

  useEffect(() => {
    if (restLeft !== 0) return;
    const timer = window.setTimeout(() => setRestUntil(null), 1500);
    return () => window.clearTimeout(timer);
  }, [restLeft]);

  function patch(recipe: (current: TrackerState) => TrackerState) {
    setState((prev) => (prev ? { ...recipe(prev), updatedAt: Date.now() } : prev));
  }

  function patchSession(targetWeek: number, targetDay: DayId, recipe: (session: SessionLog) => SessionLog) {
    patch((current) => {
      const key = String(targetWeek);
      const weekLog = current.weeks[key] ?? { sessions: {} };
      const session = weekLog.sessions[targetDay] ?? emptySession();
      return {
        ...current,
        weeks: {
          ...current.weeks,
          [key]: { ...weekLog, sessions: { ...weekLog.sessions, [targetDay]: recipe(session) } },
        },
      };
    });
  }

  function pauseAll(current: TrackerState, except?: { week: number; dayId: DayId }): TrackerState {
    const weeks = { ...current.weeks };
    for (const [key, weekLog] of Object.entries(weeks)) {
      if (!weekLog) continue;
      let sessions = weekLog.sessions;
      let changed = false;
      for (const id of DAY_ORDER) {
        const session = sessions[id];
        if (!session?.timer?.runningSince) continue;
        if (except && key === String(except.week) && id === except.dayId) continue;
        const extra = Math.floor((Date.now() - session.timer.runningSince) / 1000);
        sessions = {
          ...sessions,
          [id]: { ...session, timer: { base: session.timer.base + Math.max(0, extra), runningSince: null } },
        };
        changed = true;
      }
      if (changed) weeks[key] = { ...weekLog, sessions };
    }
    return { ...current, weeks };
  }

  function openSession(nextDay: DayId, autostart: boolean, nextWeek = week) {
    setDayId(nextDay);
    setWeek(nextWeek);
    setTab("session");
    if (!autostart) return;
    patch((current) => {
      const paused = pauseAll(current, { week: nextWeek, dayId: nextDay });
      const key = String(nextWeek);
      const weekLog = paused.weeks[key] ?? { sessions: {} };
      const session = weekLog.sessions[nextDay] ?? emptySession();
      if (session.timer?.runningSince) return paused;
      return {
        ...paused,
        weeks: {
          ...paused.weeks,
          [key]: {
            ...weekLog,
            sessions: {
              ...weekLog.sessions,
              [nextDay]: { ...session, timer: { base: session.timer?.base ?? 0, runningSince: Date.now() } },
            },
          },
        },
      };
    });
  }

  function pauseTimer() {
    patch((current) => pauseAll(current));
  }

  function finish() {
    patchSession(week, dayId, (session) => {
      const extra = session.timer?.runningSince ? Math.floor((Date.now() - session.timer.runningSince) / 1000) : 0;
      return {
        ...session,
        completedAt: todayISO(),
        timer: { base: (session.timer?.base ?? 0) + Math.max(0, extra), runningSince: null },
      };
    });
    haptic("success");
    setTab("today");
  }

  if (!state) {
    return (
      <div className="splash">
        <b>UmTracker</b>
        <span>загрузка</span>
      </div>
    );
  }

  const dock = running && tab !== "session" ? running : null;

  return (
    <div className="app">
      {tab === "today" ? (
        <HomeView state={state} now={new Date(now)} name={name} onOpen={(id, autostart) => openSession(id, autostart)} />
      ) : null}
      {tab === "progress" ? (
        <ProgressView
          state={state}
          week={week}
          onWeek={setWeek}
          onStartDate={(iso) => {
            if (!iso) return;
            patch((current) => ({ ...current, startDate: iso }));
            setWeek(programWeek(iso).week);
          }}
          onBody={(targetWeek, field, value) => {
            patch((current) => {
              const key = String(targetWeek);
              const weekLog = current.weeks[key] ?? { sessions: {} };
              const body = { ...weekLog.body };
              if (value == null) delete body[field];
              else body[field] = value;
              return { ...current, weeks: { ...current.weeks, [key]: { ...weekLog, body } } };
            });
          }}
          onImport={(next) => setState(next)}
        />
      ) : null}
      {tab === "program" ? <ProgramView state={state} week={week} onOpen={(id) => openSession(id, true)} /> : null}
      {tab === "session" ? (
        <SessionView
          state={state}
          now={now}
          week={week}
          dayId={dayId}
          onWeek={setWeek}
          onPatch={(recipe) => patchSession(week, dayId, recipe)}
          onClose={() => setTab("today")}
          onStart={() => openSession(dayId, true, week)}
          onPause={pauseTimer}
          onFinish={finish}
          onRest={(seconds) => setRestUntil(Date.now() + seconds * 1000)}
          restLeft={restLeft}
          onAddRest={() => setRestUntil((value) => (value ?? Date.now()) + 15000)}
          onSkipRest={() => setRestUntil(null)}
        />
      ) : null}

      {restLeft != null && tab !== "session" ? (
        <div className={`rest ${restLeft === 0 ? "go" : ""}`}>
          <div>
            <span className="quiet" style={{ color: "inherit" }}>
              {restLeft === 0 ? "Отдых закончился" : "Отдых"}
            </span>
            <strong>{restLeft === 0 ? "поехали" : formatClock(restLeft)}</strong>
          </div>
          {restLeft > 0 ? (
            <div className="rest-actions">
              <button type="button" onClick={() => setRestUntil((value) => (value ?? Date.now()) + 15000)}>
                +15
              </button>
              <button type="button" onClick={() => setRestUntil(null)}>
                Пропустить
              </button>
            </div>
          ) : null}
        </div>
      ) : dock ? (
        <button className="dock" type="button" onClick={() => { setWeek(dock.week); setDayId(dock.dayId); setTab("session"); }}>
          <span>
            {DAY_BY_ID[dock.dayId].title}
            <b>{formatClock(dock.elapsed)}</b>
          </span>
          <span>Вернуться</span>
        </button>
      ) : null}

      {tab !== "session" ? (
        <nav className="tabs">
          <button type="button" className={tab === "today" ? "on" : ""} onClick={() => setTab("today")}>
            Сегодня
          </button>
          <button type="button" className={tab === "progress" ? "on" : ""} onClick={() => setTab("progress")}>
            Прогресс
          </button>
          <button type="button" className={tab === "program" ? "on" : ""} onClick={() => setTab("program")}>
            Программа
          </button>
        </nav>
      ) : null}
    </div>
  );
}

function findRunning(state: TrackerState | null): { week: number; dayId: DayId; elapsed: number } | null {
  if (!state) return null;
  for (const [key, weekLog] of Object.entries(state.weeks)) {
    if (!weekLog) continue;
    for (const id of DAY_ORDER) {
      const timer = weekLog.sessions[id]?.timer;
      if (!timer?.runningSince) continue;
      return { week: Number(key), dayId: id, elapsed: elapsedSec(timer, Date.now()) };
    }
  }
  return null;
}
