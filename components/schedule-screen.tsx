"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AXIS_START,
  addDays,
  addMinutes,
  axisPercent,
  checkInterval,
  currentMinute,
  formatMinute,
  freeIntervals,
  intervalsOverlap,
  isFreeAtMinute,
  isRealDate,
  isRoomId,
  parseTime,
  localDate,
  type RoomId,
} from "../domain/booking";
import { monthWeeks } from "../domain/month";
import type { Booking, BookingApi, Schedule } from "../lib/api/client";
import {
  confirmMessage,
  conflictMessage,
  copy,
  deleteError,
  freeNow,
  freePhrase,
  freeRooms,
  saveError,
  slotLabel,
} from "./copy";
import {
  canOpenBooking,
  initialModel,
  reduce,
  type Draft,
  type ScheduleView,
  type ScreenModel,
  type WindowView,
} from "./schedule-state";

type Props = {
  api: BookingApi;
  today: string;
  now: string;
};

type Cursor = { year: number; month: number };

const WEEKDAY = [
  "воскресенье",
  "понедельник",
  "вторник",
  "среда",
  "четверг",
  "пятница",
  "суббота",
];

const MONTH_GENITIVE = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

const MONTH_NAME = [
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь",
];

const FALLBACK_ROOMS: { id: RoomId; name: string }[] = [
  { id: "alpha", name: "Альфа" },
  { id: "beta", name: "Бета" },
];

function parseDate(value: string): { year: number; month: number; day: number } | null {
  if (!isRealDate(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  return { year, month, day };
}

function monthOf(date: string): Cursor {
  const parts = parseDate(date);
  if (!parts) return { year: 2026, month: 12 };
  return { year: parts.year, month: parts.month };
}

function dayHeading(value: string): string {
  const parts = parseDate(value);
  if (!parts) return value;
  const weekday = WEEKDAY[new Date(parts.year, parts.month - 1, parts.day).getDay()];
  const titled = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return `${titled}, ${parts.day} ${MONTH_GENITIVE[parts.month - 1]}`;
}

function cellLabel(date: string, inMonth: boolean): string {
  const parts = parseDate(date);
  if (!parts) return date;
  if (inMonth) return String(parts.day);
  return `${parts.day}.${String(parts.month).padStart(2, "0")}`;
}

function shiftCursor(cursor: Cursor, delta: number): Cursor {
  const date = new Date(cursor.year, cursor.month - 1 + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

function editingId(window: WindowView): string | null {
  return window.status === "edit" ? window.bookingId : null;
}

function occupancyOf(
  draft: Draft,
  viewDate: string,
  schedule: ScheduleView,
  extra: Schedule | null,
): Booking[] | null {
  if (draft.date === viewDate) {
    if (schedule.status !== "ready") return null;
    const row = schedule.rooms.find((room) => room.roomId === draft.roomId);
    if (!row || row.status === "empty") return [];
    return row.bookings;
  }
  if (!extra || extra.date !== draft.date) return null;
  return extra.rooms.find((room) => room.id === draft.roomId)?.bookings ?? [];
}

function overlapsList(
  draft: Draft,
  bookings: Booking[] | null,
  ignoreId: string | null,
): boolean {
  if (!bookings || !draft.start || !draft.end) return false;
  return bookings.some(
    (booking) =>
      booking.id !== ignoreId &&
      booking.date === draft.date &&
      intervalsOverlap(draft.start, draft.end, booking.start, booking.end),
  );
}

function findBooking(schedule: ScheduleView, id: string): Booking | null {
  if (schedule.status !== "ready") return null;
  for (const room of schedule.rooms) {
    if (room.status !== "occupied") continue;
    const found = room.bookings.find((item) => item.id === id);
    if (found) return found;
  }
  return null;
}

function roomChoices(schedule: ScheduleView): { id: RoomId; name: string }[] {
  if (schedule.status !== "ready") return FALLBACK_ROOMS;
  return schedule.rooms.map((room) => ({ id: room.roomId, name: room.name }));
}

function clampedPercent(minute: number): number {
  if (minute <= AXIS_START) return 0;
  return Math.min(100, axisPercent(minute));
}

function spanStyle(start: string, end: string): { left: string; width: string } | null {
  const startMinutes = parseTime(start);
  const endMinutes = parseTime(end);
  if (startMinutes === null || endMinutes === null) return null;
  const left = axisPercent(startMinutes);
  return { left: `${left}%`, width: `${axisPercent(endMinutes) - left}%` };
}

export function ScheduleScreen({ api, today, now }: Props) {
  const clock = new Date(now);
  const minute = currentMinute(clock);
  const [viewDate, setViewDate] = useState(today);
  const [cursor, setCursor] = useState<Cursor>(() => monthOf(today));
  const [loadId, setLoadId] = useState(0);
  const [extra, setExtra] = useState<Schedule | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Booking | null>(null);
  const [model, setModel] = useState<ScreenModel>(() =>
    initialModel({ roomId: "alpha", date: today, start: "", end: "", title: "" }),
  );
  const keepRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const extraSeq = useRef(0);

  function dispatch(event: Parameters<typeof reduce>[1]) {
    setModel((current) => reduce(current, event));
  }

  useEffect(() => {
    let cancelled = false;
    api.getSchedule(viewDate).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setModel((current) =>
          reduce(current, { type: "load-failed", message: copy.loadError }),
        );
        return;
      }
      setModel((current) =>
        reduce(current, { type: "loaded", rooms: result.value.rooms }),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [api, viewDate, loadId]);

  useEffect(() => {
    if (pendingDelete) {
      keepRef.current?.focus();
      return;
    }
    if (model.window.status !== "closed") titleRef.current?.focus();
  }, [pendingDelete, model.window.status]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (pendingDelete) {
        if (model.submit.status === "submitting") return;
        setPendingDelete(null);
        setModel((current) =>
          current.submit.status === "error"
            ? reduce(current, { type: "draft", draft: current.draft })
            : current,
        );
        return;
      }
      setModel((current) => {
        if (current.window.status === "closed" || current.submit.status === "submitting") {
          return current;
        }
        return reduce(current, { type: "close-window" });
      });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pendingDelete, model.submit.status]);

  const draft = model.draft;
  const ignoreId = editingId(model.window);
  const occupancy = occupancyOf(draft, viewDate, model.schedule, extra);
  const checked = checkInterval(
    draft,
    clock,
    (occupancy ?? []).map((booking) => ({
      id: booking.id,
      roomId: booking.roomId,
      date: booking.date,
      start: booking.start,
      end: booking.end,
    })),
    ignoreId ?? undefined,
  );
  const weeks = monthWeeks(cursor.year, cursor.month);
  const choices = roomChoices(model.schedule);
  const canCreate = viewDate >= today;

  function showDate(date: string) {
    const parts = parseDate(date);
    if (parts) setCursor({ year: parts.year, month: parts.month });
    setModel((current) => {
      const loading = reduce(current, { type: "load" });
      if (loading.submit.status === "submitting") return loading;
      return reduce(loading, { type: "close-window" });
    });
    if (date === viewDate) setLoadId((id) => id + 1);
    else setViewDate(date);
  }

  function retryLoad() {
    setModel((current) => reduce(current, { type: "load" }));
    setLoadId((id) => id + 1);
  }

  function openBlank() {
    dispatch({
      type: "open-create",
      draft: { roomId: "alpha", date: viewDate, start: "", end: "", title: "" },
    });
  }

  function openSlot(roomId: RoomId, start: string, end: string) {
    dispatch({
      type: "open-create",
      draft: { roomId, date: viewDate, start, end, title: "" },
    });
  }

  function openOwn(booking: Booking) {
    if (!canOpenBooking(booking.ownerId)) return;
    dispatch({
      type: "open-edit",
      bookingId: booking.id,
      draft: {
        roomId: booking.roomId,
        date: booking.date,
        start: booking.start,
        end: booking.end,
        title: booking.title ?? "",
      },
    });
  }

  function closeWindow() {
    setPendingDelete(null);
    setModel((current) => {
      if (current.submit.status === "submitting") return current;
      return reduce(current, { type: "close-window" });
    });
  }

  function commitDraft(next: Draft) {
    const list = occupancyOf(next, viewDate, model.schedule, extra);
    const previous = occupancyOf(draft, viewDate, model.schedule, extra);
    if (overlapsList(next, list, ignoreId) && !overlapsList(draft, previous, ignoreId)) {
      if (next.roomId !== draft.roomId) {
        dispatch({ type: "draft", draft: { ...next, start: "", end: "" } });
      }
      return;
    }
    dispatch({ type: "draft", draft: next });
  }

  function changeDate(date: string) {
    let next: Draft = { ...draft, date };
    if (isRealDate(date) && date === viewDate) {
      const list = occupancyOf(next, viewDate, model.schedule, null);
      const previous = occupancyOf(draft, viewDate, model.schedule, extra);
      if (overlapsList(next, list, ignoreId) && !overlapsList(draft, previous, ignoreId)) {
        next = { ...next, start: "", end: "" };
      }
    }
    dispatch({ type: "draft", draft: next });
    if (!isRealDate(date) || date === viewDate) return;
    const seq = extraSeq.current + 1;
    extraSeq.current = seq;
    void api.getSchedule(date).then((result) => {
      if (extraSeq.current !== seq || !result.ok) return;
      setExtra(result.value);
      setModel((current) => {
        if (current.draft.date !== date || current.submit.status === "conflict") return current;
        const list =
          result.value.rooms.find((room) => room.id === current.draft.roomId)?.bookings ??
          [];
        const currentIgnore = editingId(current.window);
        if (!overlapsList(current.draft, list, currentIgnore)) return current;
        return reduce(current, {
          type: "draft",
          draft: { ...current.draft, start: "", end: "" },
        });
      });
    });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (
      busyRef.current ||
      model.submit.status === "submitting" ||
      model.window.status === "closed" ||
      pendingDelete
    ) {
      return;
    }
    const windowState = model.window;
    const input = {
      roomId: draft.roomId,
      date: draft.date,
      start: draft.start,
      end: draft.end,
      title: draft.title,
    };
    const timelineDate = viewDate;
    const draftDate = draft.date;
    busyRef.current = true;
    dispatch({ type: "submit" });
    try {
      const result =
        windowState.status === "edit"
          ? await api.updateBooking(windowState.bookingId, input)
          : await api.createBooking(input);
      if (result.ok) {
        const parts = parseDate(input.date);
        if (parts) setCursor({ year: parts.year, month: parts.month });
        setModel((current) => reduce(reduce(current, { type: "saved" }), { type: "load" }));
        if (input.date === timelineDate) setLoadId((id) => id + 1);
        else setViewDate(input.date);
        return;
      }
      if (result.error.code === "conflict") {
        const error = result.error;
        setModel((current) =>
          reduce(current, {
            type: "conflict",
            roomName: error.roomName,
            start: error.start,
            end: error.end,
          }),
        );
        const refreshed = await api.getSchedule(timelineDate);
        if (refreshed.ok) {
          setModel((current) =>
            reduce(current, { type: "loaded", rooms: refreshed.value.rooms }),
          );
        }
        if (draftDate !== timelineDate) {
          const extraResult = await api.getSchedule(draftDate);
          if (extraResult.ok) setExtra(extraResult.value);
        }
        return;
      }
      const message =
        result.error.code === "validation"
          ? copy.reasons[result.error.reason]
          : saveError();
      setModel((current) => reduce(current, { type: "save-failed", message }));
    } catch {
      setModel((current) => reduce(current, { type: "save-failed", message: saveError() }));
    } finally {
      busyRef.current = false;
    }
  }

  async function confirmDelete() {
    if (!pendingDelete || busyRef.current || model.submit.status === "submitting") return;
    const id = pendingDelete.id;
    busyRef.current = true;
    dispatch({ type: "submit" });
    try {
      const result = await api.deleteBooking(id);
      if (!result.ok) {
        setModel((current) =>
          reduce(current, { type: "save-failed", message: deleteError() }),
        );
        return;
      }
      setPendingDelete(null);
      setModel((current) => reduce(reduce(current, { type: "saved" }), { type: "load" }));
      setLoadId((idValue) => idValue + 1);
    } catch {
      setModel((current) =>
        reduce(current, { type: "save-failed", message: deleteError() }),
      );
    } finally {
      busyRef.current = false;
    }
  }

  function keepBooking() {
    if (model.submit.status === "submitting") return;
    setPendingDelete(null);
    setModel((current) =>
      current.submit.status === "error"
        ? reduce(current, { type: "draft", draft: current.draft })
        : current,
    );
  }

  const fieldHint = describeHint(draft, clock, checked);
  const submitLabel =
    model.submit.status === "submitting"
      ? copy.saving
      : model.submit.status === "error"
        ? copy.retry
        : model.window.status === "edit"
          ? copy.save
          : copy.book;
  const stored =
    model.window.status === "edit"
      ? findBooking(model.schedule, model.window.bookingId)
      : null;

  return (
    <main className="page">
      <div className="desk">
        <aside className="side panel">
          <h1 className="heading">{copy.title}</h1>
          <div className="calendar-block">
            <div className="toolbar">
              <button
                type="button"
                className="button"
                onClick={() => setCursor((current) => shiftCursor(current, -1))}
              >
                {copy.prevMonth}
              </button>
              <button
                type="button"
                className="button"
                onClick={() => setCursor((current) => shiftCursor(current, 1))}
              >
                {copy.nextMonth}
              </button>
            </div>
            <p className="section-title">
              {MONTH_NAME[cursor.month - 1]} {cursor.year}
            </p>
            <div className="calendar" role="group" aria-label={copy.date}>
              {copy.weekdays.map((name) => (
                <span key={name} className="weekday">
                  {name}
                </span>
              ))}
              {weeks.flat().map((cell) => (
                <button
                  key={cell.date}
                  type="button"
                  className={cell.inMonth ? "button day" : "button day day-out"}
                  aria-pressed={cell.date === viewDate}
                  aria-label={
                    cell.date === viewDate
                      ? `${cell.date}, ${copy.selected}`
                      : cell.inMonth
                        ? cell.date
                        : `${cell.date}, другой месяц`
                  }
                  onClick={() => showDate(cell.date)}
                >
                  {cellLabel(cell.date, cell.inMonth)}
                </button>
              ))}
            </div>
            <p className="status">
              {copy.selected}: {dayHeading(viewDate)}
            </p>
          </div>
          <section className="mine">
            <h2 className="section-title">{copy.mine}</h2>
            {model.schedule.status === "loading" ? (
              <p className="status">{copy.loading}</p>
            ) : null}
            {model.schedule.status === "ready" && model.schedule.mine.status === "empty" ? (
              <p className="status">{copy.mineEmpty}</p>
            ) : null}
            {model.schedule.status === "ready" && model.schedule.mine.status === "ready" ? (
              <ul className="booking-list">
                {model.schedule.mine.bookings.map((booking) => (
                  <li key={booking.id} className="booking">
                    <p className="booking-time">
                      {booking.start}–{booking.end}
                    </p>
                    <p>{booking.title ?? copy.noTitle}</p>
                    <p>
                      {choices.find((room) => room.id === booking.roomId)?.name ??
                        booking.roomId}
                    </p>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        </aside>
        <section className="center panel">
          <h2 className="section-title">{dayHeading(viewDate)}</h2>
          {model.schedule.status === "ready" ? (
            <p className="status">
              {viewDate === today
                ? freeNow(
                    model.schedule.rooms.filter((room) =>
                      isFreeAtMinute(
                        room.status === "occupied" ? room.bookings : [],
                        minute,
                      ),
                    ).length,
                    model.schedule.rooms.length,
                  )
                : freeRooms(
                    model.schedule.rooms.filter((room) => room.status === "empty").length,
                    model.schedule.rooms.length,
                  )}
            </p>
          ) : null}
          <div className="toolbar">
            {canCreate ? (
              <button type="button" className="button" onClick={openBlank}>
                {copy.book}
              </button>
            ) : (
              <p className="status">{copy.pastDate}</p>
            )}
            <button type="button" className="button" onClick={() => showDate(addDays(viewDate, -1))}>
              {copy.prevDay}
            </button>
            <button type="button" className="button" onClick={() => showDate(today)}>
              {copy.today}
            </button>
            <button type="button" className="button" onClick={() => showDate(addDays(viewDate, 1))}>
              {copy.nextDay}
            </button>
          </div>
          {model.schedule.status === "loading" ? (
            <p className="status">{copy.loading}</p>
          ) : null}
          {model.schedule.status === "error" ? (
            <div className="row">
              <p className="alert" role="alert">
                {model.schedule.message}
              </p>
              <button type="button" className="button" onClick={retryLoad}>
                {copy.retry}
              </button>
            </div>
          ) : null}
          {model.schedule.status === "ready" ? (
            <>
              <div className="timeline-scroll">
                <div className="timeline">
                  <div className="tl-row">
                    <div className="tl-name" />
                    <div className="tl-scale">
                      {Array.from({ length: 12 }, (_, index) => {
                        const hour = 8 + index;
                        return (
                          <span
                            key={hour}
                            className={hour === 19 ? "hour hour-end" : "hour"}
                            style={{ left: `${axisPercent(hour * 60)}%` }}
                          >
                            {formatMinute(hour * 60)}
                          </span>
                        );
                      })}
                      {viewDate === today ? (
                        <span
                          className="now-label"
                          style={{ left: `${clampedPercent(minute)}%` }}
                        >
                          {copy.nowMark} {formatMinute(minute)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {model.schedule.rooms.map((room) => {
                    const bookings = room.status === "occupied" ? room.bookings : [];
                    const slots = canCreate ? freeIntervals(bookings, viewDate, clock) : [];
                    return (
                      <div className="tl-row" key={room.roomId}>
                        <div className="tl-name">
                          <span>{room.name}</span>
                          {room.status === "empty" ? (
                            <span className="muted">{copy.empty}</span>
                          ) : null}
                        </div>
                        <div className="tl-track">
                          {viewDate === today ? (
                            <div
                              className="past"
                              style={{ width: `${clampedPercent(minute)}%` }}
                            />
                          ) : null}
                          {viewDate === today ? (
                            <div
                              className="now-line"
                              style={{ left: `${clampedPercent(minute)}%` }}
                            />
                          ) : null}
                          {slots.map((slot) => {
                            const style = spanStyle(slot.start, slot.end);
                            if (!style) return null;
                            return (
                              <button
                                key={`${room.roomId}-${slot.start}`}
                                type="button"
                                className="button slot"
                                style={style}
                                aria-label={slotLabel(slot.start, slot.end)}
                                onClick={() => openSlot(room.roomId, slot.start, slot.end)}
                              >
                                {slot.start}–{slot.end}
                              </button>
                            );
                          })}
                          {bookings.map((booking) => {
                            const style = spanStyle(booking.start, booking.end);
                            if (!style) return null;
                            const mark = canOpenBooking(booking.ownerId)
                              ? copy.mineMark
                              : copy.others;
                            const text = (
                              <>
                                <span>
                                  {booking.start}–{booking.end}
                                </span>
                                <span>{booking.title ?? copy.noTitle}</span>
                                <span>{mark}</span>
                              </>
                            );
                            if (!canOpenBooking(booking.ownerId)) {
                              return (
                                <div key={booking.id} className="block block-busy" style={style}>
                                  {text}
                                </div>
                              );
                            }
                            return (
                              <button
                                key={booking.id}
                                type="button"
                                className="button block block-mine"
                                style={style}
                                onClick={() => openOwn(booking)}
                              >
                                {text}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <ul className="legend">
                <li>
                  <span className="swatch swatch-free" /> {copy.legendFree}
                </li>
                <li>
                  <span className="swatch swatch-busy" /> {copy.legendBusy}
                </li>
                <li>
                  <span className="swatch swatch-mine" /> {copy.mineMark}
                </li>
              </ul>
            </>
          ) : null}
        </section>
      </div>
      {model.window.status !== "closed" ? (
        <div
          className="dialog-backdrop"
          onClick={() => {
            if (model.submit.status !== "submitting") closeWindow();
          }}
        >
          <div
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-window-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="booking-window-title" className="section-title">
              {model.window.status === "edit" ? copy.edit : copy.create}
            </h2>
            <form className="dialog-form" onSubmit={onSubmit}>
              <label className="field">
                {copy.room}
                <select
                  value={draft.roomId}
                  onChange={(event) => {
                    if (!isRoomId(event.target.value)) return;
                    commitDraft({ ...draft, roomId: event.target.value });
                  }}
                >
                  {choices.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                {copy.titleField} ({copy.optional})
                <input
                  ref={titleRef}
                  value={draft.title}
                  onChange={(event) =>
                    dispatch({ type: "draft", draft: { ...draft, title: event.target.value } })
                  }
                />
              </label>
              <label className="field">
                {copy.date}
                <input
                  type="date"
                  value={draft.date}
                  onChange={(event) => changeDate(event.target.value)}
                />
              </label>
              <label className="field">
                {copy.start}
                <input
                  type="time"
                  value={draft.start}
                  onChange={(event) => commitDraft({ ...draft, start: event.target.value })}
                />
              </label>
              <label className="field">
                {copy.end}
                <input
                  type="time"
                  value={draft.end}
                  onChange={(event) => commitDraft({ ...draft, end: event.target.value })}
                />
              </label>
              <div className="chips" role="group" aria-label={copy.duration}>
                {copy.durations.map((item) => (
                  <button
                    key={item.minutes}
                    type="button"
                    className="button"
                    onClick={() => {
                      const end = addMinutes(draft.start, item.minutes);
                      if (!end) return;
                      commitDraft({ ...draft, end });
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div>
                <p className="booking-time">
                  {copy.occupancy}:{" "}
                  {choices.find((room) => room.id === draft.roomId)?.name ?? draft.roomId},{" "}
                  {draft.date}
                </p>
                {occupancy === null ? <p className="status">{copy.loading}</p> : null}
                {occupancy !== null && occupancy.length === 0 ? (
                  <p className="status">{copy.empty}</p>
                ) : null}
                {occupancy !== null && occupancy.length > 0 ? (
                  <ul className="booking-list">
                    {occupancy.map((booking) => (
                      <li key={booking.id}>
                        {booking.start}–{booking.end} {booking.title ?? copy.noTitle}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              {checked.ok ? <p className="status">{freePhrase(draft.start, draft.end)}</p> : null}
              {fieldHint ? (
                <p className="alert" role="alert">
                  {fieldHint}
                </p>
              ) : null}
              {model.submit.status === "conflict" ? (
                <p className="alert" role="alert">
                  {conflictMessage(
                    model.submit.roomName,
                    model.submit.start,
                    model.submit.end,
                  )}
                </p>
              ) : null}
              {model.submit.status === "error" ? (
                <p className="alert" role="alert">
                  {model.submit.message}
                </p>
              ) : null}
              <div className="toolbar">
                <button
                  type="submit"
                  className="button"
                  disabled={model.submit.status === "submitting"}
                >
                  {submitLabel}
                </button>
                <button type="button" className="button" onClick={closeWindow}>
                  {copy.cancel}
                </button>
                {model.window.status === "edit" ? (
                  <button
                    type="button"
                    className="button"
                    disabled={!stored || model.submit.status === "submitting"}
                    onClick={() => {
                      if (stored) setPendingDelete(stored);
                    }}
                  >
                    {copy.cancelBooking}
                  </button>
                ) : null}
              </div>
            </form>
          </div>
        </div>
      ) : null}
      {pendingDelete ? (
        <div className="dialog-backdrop" onClick={keepBooking}>
          <div
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="confirm-title" className="section-title">
              {copy.confirmTitle}
            </h2>
            <p>
              {confirmMessage(
                choices.find((room) => room.id === pendingDelete.roomId)?.name ??
                  pendingDelete.roomId,
                pendingDelete.date,
                pendingDelete.start,
                pendingDelete.end,
              )}
            </p>
            {model.submit.status === "error" ? (
              <p className="alert" role="alert">
                {model.submit.message}
              </p>
            ) : null}
            <div className="toolbar">
              <button
                ref={keepRef}
                type="button"
                className="button"
                onClick={keepBooking}
                disabled={model.submit.status === "submitting"}
              >
                {copy.keep}
              </button>
              <button
                type="button"
                className="button"
                onClick={() => void confirmDelete()}
                disabled={model.submit.status === "submitting"}
              >
                {model.submit.status === "submitting" ? copy.saving : copy.confirm}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function describeHint(
  draft: Draft,
  clock: Date,
  checked: ReturnType<typeof checkInterval>,
): string | null {
  if (checked.ok) return null;
  if (!draft.start || !draft.end) {
    if (isRealDate(draft.date) && draft.date < localDate(clock)) {
      return copy.reasons.past_date;
    }
    return null;
  }
  return copy.reasons[checked.reason];
}
