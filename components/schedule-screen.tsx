"use client";

import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  AXIS_END,
  AXIS_START,
  DAY_END,
  DAY_START,
  MIN_DURATION,
  addDays,
  addMinutes,
  axisPercent,
  checkInterval,
  currentMinute,
  formatMinute,
  intervalsOverlap,
  isRealDate,
  parseTime,
  localDate,
  type RoomId,
} from "../domain/booking";
import { monthWeeks } from "../domain/month";
import type { Booking, BookingApi } from "../lib/api/client";
import {
  confirmMessage,
  conflictMessage,
  copy,
  overlapMessage,
  deleteError,
  freePhrase,
  saveError,
} from "./copy";
import { Spinner } from "./spinner";
import {
  initialModel,
  reduce,
  type Draft,
  type ScheduleView,
  type ScreenModel,
  type ShownBooking,
  type WindowView,
} from "./schedule-state";

type Props = {
  api: BookingApi;
  today: string;
  now: string;
  date: string;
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
  { id: "gamma", name: "Гамма" },
  { id: "delta", name: "Дельта" },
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

function cellLabel(date: string): string {
  const parts = parseDate(date);
  if (!parts) return date;
  return String(parts.day);
}

function shiftCursor(cursor: Cursor, delta: number): Cursor {
  const date = new Date(cursor.year, cursor.month - 1 + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

function editingId(window: WindowView): string | null {
  return window.status === "edit" ? window.bookingId : null;
}

type DayList = { date: string; bookings: Booking[] };

function occupancyOf(
  draft: Draft,
  viewDate: string,
  schedule: ScheduleView,
  extra: DayList | null,
): Booking[] | null {
  if (draft.date === viewDate) {
    if (schedule.status !== "ready" || schedule.date !== viewDate) return null;
    const row = schedule.rooms.find((room) => room.roomId === draft.roomId);
    if (!row || row.status === "empty") return [];
    return row.bookings;
  }
  if (!extra || extra.date !== draft.date) return null;
  return extra.bookings.filter((booking) => booking.roomId === draft.roomId);
}

function clashingBookings(
  draft: Draft,
  bookings: Booking[] | null,
  ignoreId: string | null,
): Booking[] {
  if (!bookings || !draft.start || !draft.end) return [];
  return bookings.filter(
    (booking) =>
      booking.id !== ignoreId &&
      booking.date === draft.date &&
      intervalsOverlap(draft.start, draft.end, booking.start, booking.end),
  );
}

function findBooking(schedule: ScheduleView, id: string): ShownBooking | null {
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

function placeBookings(bookings: Booking[]): {
  rooms: { id: RoomId; name: string; bookings: ShownBooking[] }[];
} {
  const grouped = new Map<RoomId, ShownBooking[]>(
    FALLBACK_ROOMS.map((room) => [room.id, []]),
  );
  for (const booking of bookings) {
    if (!booking.roomId) continue;
    grouped.get(booking.roomId)?.push({ ...booking, own: booking.ownerId === "self" });
  }
  return {
    rooms: FALLBACK_ROOMS.map((room) => ({
      id: room.id,
      name: room.name,
      bookings: (grouped.get(room.id) ?? []).sort((left, right) =>
        left.start.localeCompare(right.start),
      ),
    })),
  };
}

function clampedPercent(minute: number): number {
  if (minute <= AXIS_START) return 0;
  return Math.min(100, axisPercent(minute));
}

function unavailableSpans(
  viewDate: string,
  today: string,
  minute: number,
): { top: string; height: string }[] {
  if (viewDate < today) return [{ top: "0%", height: "100%" }];
  const reached = viewDate === today ? Math.max(DAY_START, minute) : DAY_START;
  const leadEnd = Math.min(AXIS_END, reached >= DAY_END ? AXIS_END : reached);
  const spans: { top: string; height: string }[] = [];
  if (leadEnd > AXIS_START) {
    spans.push({ top: "0%", height: `${axisPercent(leadEnd)}%` });
  }
  if (leadEnd < DAY_END) {
    const top = axisPercent(DAY_END);
    spans.push({ top: `${top}%`, height: `${axisPercent(AXIS_END) - top}%` });
  }
  return spans;
}

const WORK_HOURS = Array.from(
  { length: DAY_END / 60 - DAY_START / 60 + 1 },
  (_, index) => DAY_START / 60 + index,
);
const FIVE_MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

function menuSlots(earliest: number): {
  hours: number[];
  minutesFor: (hour: number) => number[];
} {
  const minutesForHour = new Map<number, number[]>();
  const hours: number[] = [];
  for (const hour of WORK_HOURS) {
    const slots = hour === DAY_END / 60 ? [0] : FIVE_MINUTES;
    const minutes = slots.filter((item) => hour * 60 + item >= earliest);
    if (minutes.length === 0) continue;
    hours.push(hour);
    minutesForHour.set(hour, minutes);
  }
  return {
    hours,
    minutesFor(hour: number) {
      return minutesForHour.get(hour) ?? [];
    },
  };
}

function firstSlot(earliest: number): number | null {
  const slots = menuSlots(earliest);
  const hour = slots.hours[0];
  if (hour === undefined) return null;
  const minuteOfHour = slots.minutesFor(hour)[0];
  if (minuteOfHour === undefined) return null;
  return hour * 60 + minuteOfHour;
}

function durationWithinDay(start: string, minutes: number): boolean {
  const end = addMinutes(start, minutes);
  const endMinutes = end ? parseTime(end) : null;
  return endMinutes !== null && endMinutes >= DAY_START && endMinutes <= DAY_END;
}

type MenuPlace = { top: number; left: number; width: number };

function placeTimeMenu(anchor: DOMRect, panelHeight: number): MenuPlace {
  const gap = 8;
  const belowTop = anchor.bottom + gap;
  const aboveTop = anchor.top - gap - panelHeight;
  const fitsBelow = belowTop + panelHeight <= window.innerHeight;
  return {
    top: fitsBelow ? belowTop : Math.max(gap, aboveTop),
    left: anchor.left,
    width: anchor.width,
  };
}

function TimeMenu({
  label,
  value,
  earliest,
  onChange,
}: {
  label: string;
  value: string;
  earliest: number;
  onChange: (value: string) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<MenuPlace | null>(null);
  const parsed = parseTime(value);
  const selectedHour = parsed === null ? null : Math.floor(parsed / 60);
  const selectedMinute = parsed === null ? null : parsed % 60;
  const slots = menuSlots(earliest);
  const hasSlots = slots.hours.length > 0;
  const [hour, setHour] = useState(selectedHour ?? slots.hours[0] ?? DAY_START / 60);
  const shownHour = slots.hours.includes(hour) ? hour : (slots.hours[0] ?? hour);
  const minutes = slots.minutesFor(shownHour);
  if (open && !hasSlots) setOpen(false);

  function toggle() {
    if (!hasSlots) return;
    if (!open) {
      const next =
        selectedHour !== null && slots.hours.includes(selectedHour)
          ? selectedHour
          : (slots.hours[0] ?? DAY_START / 60);
      setHour(next);
    }
    setOpen(!open);
  }

  useLayoutEffect(() => {
    if (!open) return;
    function update() {
      const anchor = buttonRef.current?.getBoundingClientRect();
      const panel = panelRef.current?.getBoundingClientRect();
      if (!anchor || !panel) return;
      setPlace(placeTimeMenu(anchor, panel.height));
    }
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, hour, earliest]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  function chooseHour(nextHour: number) {
    setHour(nextHour);
    if (selectedHour === null) return;
    const allowed = slots.minutesFor(nextHour);
    const kept = selectedMinute !== null && allowed.includes(selectedMinute) ? selectedMinute : allowed[0];
    if (kept === undefined) return;
    onChange(formatMinute(nextHour * 60 + kept));
  }

  function chooseMinute(nextMinute: number) {
    onChange(formatMinute(shownHour * 60 + nextMinute));
    setOpen(false);
  }

  return (
    <div className="field">
      {label}
      <div className="time-menu" ref={rootRef}>
        <button
          ref={buttonRef}
          type="button"
          className="time-menu-value"
          aria-expanded={open && hasSlots}
          aria-haspopup={hasSlots ? "dialog" : undefined}
          aria-label={label}
          onClick={toggle}
        >
          <span>{value || "—"}</span>
          <ChevronIcon />
        </button>
        {open && hasSlots
          ? createPortal(
          <div
            ref={panelRef}
            className="time-menu-panel"
            role="dialog"
            aria-label={label}
            style={
              place
                ? { top: place.top, left: place.left, width: place.width }
                : { top: 0, left: 0, visibility: "hidden" }
            }
          >
            <div className="time-menu-col" role="listbox" aria-label={label}>
              {slots.hours.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="time-menu-option"
                  role="option"
                  aria-selected={item === shownHour}
                  onClick={() => chooseHour(item)}
                >
                  {String(item).padStart(2, "0")}
                </button>
              ))}
            </div>
            <div className="time-menu-col" role="listbox" aria-label={label}>
              {minutes.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="time-menu-option"
                  role="option"
                  aria-selected={item === selectedMinute && shownHour === selectedHour}
                  onClick={() => chooseMinute(item)}
                >
                  {String(item).padStart(2, "0")}
                </button>
              ))}
            </div>
          </div>,
              document.body,
            )
          : null}
      </div>
    </div>
  );
}

function TrashIcon() {
  return (
    <svg className="trash-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        d="M4 7h16M9 7V5h6v2M7 7l1 12h8l1-12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg className="trash-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path
        d="M4 6l4 4 4-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const TimeColumn = memo(function TimeColumn() {
  return (
    <div className="vtl-hours">
      {Array.from({ length: 12 }, (_, index) => {
        const hour = 8 + index;
        return (
          <span
            key={hour}
            className={hour === 8 ? "hour hour-start" : hour === 19 ? "hour hour-end" : "hour"}
            style={{ top: `${axisPercent(hour * 60)}%` }}
          >
            {formatMinute(hour * 60)}
          </span>
        );
      })}
    </div>
  );
});

type SheetPhase = "closed" | "open" | "closing";

function prefersSheetExit(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(max-width: 639px)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function useSheetPresence(open: boolean) {
  const [phase, setPhase] = useState<SheetPhase>(open ? "open" : "closed");
  const [trackedOpen, setTrackedOpen] = useState(open);

  if (open !== trackedOpen) {
    setTrackedOpen(open);
    if (open) setPhase("open");
    else if (phase !== "closed") setPhase(prefersSheetExit() ? "closing" : "closed");
  }

  useEffect(() => {
    if (phase !== "closing") return;
    const timer = window.setTimeout(() => {
      setPhase((current) => (current === "closing" ? "closed" : current));
    }, 320);
    return () => window.clearTimeout(timer);
  }, [phase]);

  return {
    rendered: phase !== "closed",
    closing: phase === "closing",
    finish() {
      setPhase((current) => (current === "closing" ? "closed" : current));
    },
  };
}

function endSheet(event: { target: EventTarget; currentTarget: EventTarget; animationName: string }, finish: () => void) {
  if (event.target !== event.currentTarget || event.animationName !== "sheet-out") return;
  finish();
}

function spanStyle(start: string, end: string): { top: string; height: string } | null {
  const startMinutes = parseTime(start);
  const endMinutes = parseTime(end);
  if (startMinutes === null || endMinutes === null) return null;
  const top = axisPercent(startMinutes);
  return { top: `${top}%`, height: `${axisPercent(endMinutes) - top}%` };
}

export function ScheduleScreen({ api, today: serverToday, now, date }: Props) {
  const [clock, setClock] = useState(() => new Date(now));
  const [today, setToday] = useState(serverToday);
  const minute = currentMinute(clock);
  const [viewDate, setViewDate] = useState(date);
  const [cursor, setCursor] = useState<Cursor>(() => monthOf(date));
  const [loadId, setLoadId] = useState(0);
  const [extra, setExtra] = useState<DayList | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    id: string;
    date: string;
    start: string;
    end: string;
    roomId: RoomId;
  } | null>(null);
  const [sideOpen, setSideOpen] = useState(false);
  const [roomOpen, setRoomOpen] = useState(false);
  const [roomPlace, setRoomPlace] = useState<MenuPlace | null>(null);
  const [model, setModel] = useState<ScreenModel>(() =>
    initialModel({ roomId: "alpha", date, start: "", end: "", title: "" }),
  );
  const bookingSheet = useSheetPresence(model.window.status !== "closed");
  const confirmSheet = useSheetPresence(pendingDelete !== null);
  const [lastWindow, setLastWindow] = useState(model.window);
  if (model.window.status !== "closed" && model.window !== lastWindow) {
    setLastWindow(model.window);
  }
  const shownWindow = model.window.status === "closed" ? lastWindow : model.window;
  const [lastDelete, setLastDelete] = useState(pendingDelete);
  if (pendingDelete && pendingDelete !== lastDelete) setLastDelete(pendingDelete);
  const shownDelete = pendingDelete ?? lastDelete;
  const roomMenuOpen = roomOpen && model.window.status !== "closed";
  const keepRef = useRef<HTMLButtonElement>(null);
  const roomMenuRef = useRef<HTMLDivElement>(null);
  const roomButtonRef = useRef<HTMLButtonElement>(null);
  const roomListRef = useRef<HTMLUListElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const extraSeq = useRef(0);

  function dispatch(event: Parameters<typeof reduce>[1]) {
    setModel((current) => reduce(current, event));
  }

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = new Date();
      setClock(next);
      setToday(localDate(next));
    }, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  useLayoutEffect(() => {
    if (!roomMenuOpen) return;
    function update() {
      const anchor = roomButtonRef.current?.getBoundingClientRect();
      const panel = roomListRef.current?.getBoundingClientRect();
      if (!anchor || !panel) return;
      setRoomPlace(placeTimeMenu(anchor, panel.height));
    }
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [roomMenuOpen]);

  useEffect(() => {
    if (!roomMenuOpen) return;
    function onPointer(event: PointerEvent) {
      const target = event.target as Node;
      if (roomMenuRef.current?.contains(target) || roomListRef.current?.contains(target)) return;
      setRoomOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [roomMenuOpen]);

  useEffect(() => {
    const current = new URL(window.location.href);
    if (current.searchParams.get("date") === viewDate) return;
    current.searchParams.set("date", viewDate);
    const next = `${current.pathname}?${current.searchParams.toString()}`;
    window.history.replaceState(window.history.state, "", next);
  }, [viewDate]);

  useEffect(() => {
    let cancelled = false;
    api.getBookings(viewDate).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setModel((current) =>
          reduce(current, { type: "load-failed", message: copy.loadError }),
        );
        return;
      }
      const placed = placeBookings(result.value);
      setModel((current) =>
        reduce(current, {
          type: "loaded",
          date: viewDate,
          rooms: placed.rooms,
        }),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [api, viewDate, loadId]);

  useEffect(() => {
    if (confirmSheet.rendered && !confirmSheet.closing) {
      keepRef.current?.focus();
      return;
    }
    if (bookingSheet.rendered && !bookingSheet.closing && !confirmSheet.rendered) {
      titleRef.current?.focus();
    }
  }, [
    confirmSheet.rendered,
    confirmSheet.closing,
    bookingSheet.rendered,
    bookingSheet.closing,
  ]);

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
      roomId: draft.roomId,
      date: booking.date,
      start: booking.start,
      end: booking.end,
    })),
    ignoreId ?? undefined,
  );
  const weeks = monthWeeks(cursor.year, cursor.month);
  const choices = roomChoices(model.schedule);
  const frame = model.schedule.status === "ready" ? model.schedule : null;
  const canCreate = viewDate >= today;
  const durations = copy.durations.filter((item) => durationWithinDay(draft.start, item.minutes));
  const startMinute = parseTime(draft.start);
  const startEarliest = draft.date === today ? minute : DAY_START;
  const openEnd =
    draft.date === today ? (firstSlot(startEarliest) ?? DAY_END + 1) + MIN_DURATION : DAY_START;
  const endEarliest = startMinute === null ? openEnd : startMinute + MIN_DURATION;
  const startHasSlots = menuSlots(startEarliest).hours.length > 0;
  const endHasSlots = menuSlots(endEarliest).hours.length > 0;

  function showDate(date: string) {
    const parts = parseDate(date);
    if (parts) setCursor({ year: parts.year, month: parts.month });
    setModel((current) => {
      const next =
        current.schedule.status === "ready" ? current : reduce(current, { type: "load" });
      if (next.submit.status === "submitting") return next;
      if (next.window.status === "closed") return next;
      return reduce(next, { type: "close-window" });
    });
    if (date === viewDate) setLoadId((id) => id + 1);
    else setViewDate(date);
  }

  function retryLoad() {
    setModel((current) => reduce(current, { type: "load" }));
    setLoadId((id) => id + 1);
  }

  function openBlank() {
    setRoomOpen(false);
    dispatch({
      type: "open-create",
      draft: { roomId: "alpha", date: viewDate, start: "", end: "", title: "" },
    });
  }

  function openOwn(booking: ShownBooking) {
    if (!booking.own) return;
    setRoomOpen(false);
    dispatch({
      type: "open-edit",
      bookingId: booking.id,
      draft: {
        roomId: booking.roomId ?? draft.roomId,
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
    dispatch({ type: "draft", draft: next });
  }

  function changeDate(date: string) {
    dispatch({ type: "draft", draft: { ...draft, date } });
    if (!isRealDate(date) || date === viewDate) return;
    const seq = extraSeq.current + 1;
    extraSeq.current = seq;
    void api.getBookings(date).then((result) => {
      if (extraSeq.current !== seq || !result.ok) return;
      setExtra({ date, bookings: result.value });
    });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (
      busyRef.current ||
      !checked.ok ||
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
      ...(draft.title.trim() ? { title: draft.title } : {}),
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
        dispatch({ type: "saved" });
        if (input.date === timelineDate) setLoadId((id) => id + 1);
        else setViewDate(input.date);
        return;
      }
      if (result.error.code === "conflict") {
        const error = result.error;
        const roomName =
          choices.find((room) => room.id === draft.roomId)?.name ?? draft.roomId;
        setModel((current) =>
          reduce(current, {
            type: "conflict",
            roomName,
            start: error.start,
            end: error.end,
          }),
        );
        const refreshed = await api.getBookings(timelineDate);
        if (refreshed.ok) {
          const placed = placeBookings(refreshed.value);
          setModel((current) =>
            reduce(current, {
              type: "loaded",
              date: timelineDate,
              rooms: placed.rooms,
            }),
          );
        } else {
          setModel((current) =>
            reduce(current, { type: "load-failed", message: copy.loadError }),
          );
        }
        if (draftDate !== timelineDate) {
          const extraResult = await api.getBookings(draftDate);
          if (extraResult.ok) setExtra({ date: draftDate, bookings: extraResult.value });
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
      dispatch({ type: "saved" });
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

  const clashes = clashingBookings(draft, occupancy, ignoreId);
  const fieldHint = describeHint(draft, clock, checked, clashes);
  const canSave = checked.ok && model.submit.status !== "submitting";
  const submitLabel =
    model.submit.status === "submitting"
      ? copy.saving
      : model.submit.status === "error"
        ? copy.retry
        : shownWindow.status === "edit"
          ? copy.save
          : copy.book;
  const stored =
    shownWindow.status === "edit"
      ? findBooking(model.schedule, shownWindow.bookingId)
      : null;

  return (
    <main className="page">
      <div className="desk">
        <header
          className="topbar"
          onClick={() => {
            if (sideOpen) setSideOpen(false);
          }}
        >
          <button
            type="button"
            className="hamburger"
            aria-expanded={sideOpen}
            aria-controls="side-panel"
            aria-label={sideOpen ? copy.hidePanel : copy.showPanel}
            onClick={(event) => {
              event.stopPropagation();
              setSideOpen((open) => !open);
            }}
          >
            <span className="hamburger-bars" />
          </button>
          <h1 className="heading">{copy.title}</h1>
        </header>
        <aside
          id="side-panel"
          className={sideOpen ? "side is-open" : "side"}
          inert={sideOpen ? undefined : true}
        >
          <div className="side-inner">
          <div className="calendar-block">
            <div className="nav-head">
              <button
                type="button"
                className="arrow"
                aria-label={copy.prevMonth}
                onClick={() => setCursor((current) => shiftCursor(current, -1))}
              >
                ‹
              </button>
              <p className="nav-title">
                {MONTH_NAME[cursor.month - 1]} {cursor.year}
              </p>
              <button
                type="button"
                className="arrow"
                aria-label={copy.nextMonth}
                onClick={() => setCursor((current) => shiftCursor(current, 1))}
              >
                ›
              </button>
            </div>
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
                  className={[
                    "day",
                    cell.inMonth ? "" : "day-out",
                    cell.date === today ? "day-today" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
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
                  {cellLabel(cell.date)}
                </button>
              ))}
            </div>
          </div>
          <section className="mine">
            <h2 className="section-title">{copy.mine}</h2>
            {model.schedule.status === "loading" ? <Spinner label={copy.loading} /> : null}
            {frame && frame.mine.status === "empty" ? (
              <p className="status">{copy.mineEmpty}</p>
            ) : null}
            {frame && frame.mine.status === "ready" ? (
              <ul className="booking-list">
                {frame.mine.bookings.map((booking) => (
                  <li key={booking.id} className="booking">
                    <p className="booking-time">
                      {booking.start}–{booking.end}
                    </p>
                    <p>{booking.title ?? copy.noTitle}</p>
                    <p>
                      {choices.find((room) => room.id === booking.roomId)?.name ?? copy.room}
                    </p>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
          </div>
        </aside>
        {sideOpen ? (
          <button
            type="button"
            className="side-scrim"
            aria-label={copy.hidePanel}
            onClick={() => setSideOpen(false)}
          />
        ) : null}
        <section className="center max-w-7xl mx-auto w-full">
          <h2 className="day-title">{dayHeading(viewDate)}</h2>
          <div className="toolbar">
            {canCreate ? (
              <button
                type="button"
                className="button button-book"
                aria-label={copy.book}
                onClick={openBlank}
              >
                <span className="book-label">{copy.book}</span>
                <span className="book-plus" aria-hidden="true">
                  +
                </span>
              </button>
            ) : (
              <p className="status toolbar-slot">{copy.pastDate}</p>
            )}
            <div className="day-switch">
              <button
                type="button"
                className="arrow"
                aria-label={copy.prevDay}
                onClick={() => showDate(addDays(viewDate, -1))}
              >
                ‹
              </button>
              <button type="button" className="button" onClick={() => showDate(today)}>
                {copy.today}
              </button>
              <button
                type="button"
                className="arrow"
                aria-label={copy.nextDay}
                onClick={() => showDate(addDays(viewDate, 1))}
              >
                ›
              </button>
            </div>
          </div>
          {model.schedule.status === "loading" ? <Spinner label={copy.loading} fill /> : null}
          {model.schedule.status === "error" && model.window.status === "closed" ? (
            <div className="row">
              <p className="alert" role="alert">
                {model.schedule.message}
              </p>
              <button type="button" className="button" onClick={retryLoad}>
                {copy.retry}
              </button>
            </div>
          ) : null}
          {frame ? (
            <>
              <div className="vtl">
                <div
                  className="vtl-canvas"
                  style={{ "--rooms": frame.rooms.length } as CSSProperties}
                >
                <div className="vtl-corner" />
                {frame.rooms.map((room) => (
                  <div className="vtl-room" key={`head-${room.roomId}`}>
                    {room.name}
                  </div>
                ))}
                <TimeColumn />
                {frame.rooms.map((room) => {
                  const bookings = room.status === "occupied" ? room.bookings : [];
                  return (
                    <div className="vtl-col" key={`col-${room.roomId}`}>
                      {unavailableSpans(frame.date, today, minute).map((style) => (
                        <div key={style.top} className="past" style={style} />
                      ))}
                      {bookings.map((booking) => {
                        const style = spanStyle(booking.start, booking.end);
                        if (!style) return null;
                        const text = (
                          <>
                            <span>
                              {booking.start}–{booking.end}
                            </span>
                            <span>{booking.title ?? copy.noTitle}</span>
                            <span>{booking.own ? copy.mineMark : copy.others}</span>
                          </>
                        );
                        if (!booking.own) {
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
                            className="block block-mine"
                            style={style}
                            onClick={() => openOwn(booking)}
                          >
                            {text}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
                {frame.date === today ? (
                  <div className="now-line" style={{ top: `${clampedPercent(minute)}%` }} />
                ) : null}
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
      {bookingSheet.rendered ? (
        <div
          className={bookingSheet.closing ? "dialog-backdrop is-closing" : "dialog-backdrop"}
          onClick={() => {
            if (model.submit.status !== "submitting") closeWindow();
          }}
        >
          <div
            className={bookingSheet.closing ? "dialog is-closing" : "dialog"}
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-window-title"
            onClick={(event) => event.stopPropagation()}
            onAnimationEnd={(event) => endSheet(event, bookingSheet.finish)}
          >
            <div className="sheet-handle" />
            <h2 id="booking-window-title" className="section-title">
              {shownWindow.status === "edit" ? copy.edit : copy.create}
            </h2>
            <form className="dialog-form" onSubmit={onSubmit}>
              <div className="field">
                {copy.room}
                <div className="room-menu" ref={roomMenuRef}>
                  <button
                    ref={roomButtonRef}
                    type="button"
                    className="room-menu-value"
                    aria-expanded={roomMenuOpen}
                    aria-haspopup="listbox"
                    onClick={() => setRoomOpen((open) => !open)}
                  >
                    <span>
                      {choices.find((room) => room.id === draft.roomId)?.name ?? draft.roomId}
                    </span>
                    <ChevronIcon />
                  </button>
                  {roomMenuOpen
                    ? createPortal(
                        <ul
                          ref={roomListRef}
                          className="room-menu-list"
                          role="listbox"
                          aria-label={copy.room}
                          style={
                            roomPlace
                              ? { top: roomPlace.top, left: roomPlace.left, width: roomPlace.width }
                              : { top: 0, left: 0, visibility: "hidden" }
                          }
                        >
                          {choices.map((room) => (
                            <li key={room.id}>
                              <button
                                type="button"
                                className="room-menu-option"
                                role="option"
                                aria-selected={room.id === draft.roomId}
                                onClick={() => {
                                  commitDraft({ ...draft, roomId: room.id });
                                  setRoomOpen(false);
                                }}
                              >
                                {room.name}
                              </button>
                            </li>
                          ))}
                        </ul>,
                        document.body,
                      )
                    : null}
                </div>
              </div>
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
              <div className="time-row">
                <TimeMenu
                  label={copy.start}
                  value={draft.start}
                  earliest={startEarliest}
                  onChange={(start) => commitDraft({ ...draft, start })}
                />
                <TimeMenu
                  label={copy.end}
                  value={draft.end}
                  earliest={endEarliest}
                  onChange={(end) => commitDraft({ ...draft, end })}
                />
              </div>
              {durations.length > 0 ? (
                <div className="chips" role="group" aria-label={copy.duration}>
                  {durations.map((item) => (
                    <button
                      key={item.minutes}
                      type="button"
                      className="button"
                      onClick={() => {
                        const end = addMinutes(draft.start, item.minutes);
                        if (end === null) return;
                        commitDraft({ ...draft, end });
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              ) : null}
              {startHasSlots ? null : <p className="status">{copy.noStartSlots}</p>}
              {endHasSlots ? null : <p className="status">{copy.noEndSlots}</p>}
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
              <div className="toolbar">
                <button
                  type="submit"
                  className="button button-primary"
                  disabled={!canSave}
                >
                  {submitLabel}
                </button>
                <button type="button" className="button" onClick={closeWindow}>
                  {copy.cancel}
                </button>
              </div>
              {shownWindow.status === "edit" ? (
                <button
                  type="button"
                  className="button button-delete"
                  disabled={!stored || model.submit.status === "submitting"}
                  onClick={() => {
                    if (!stored) return;
                    setPendingDelete({
                      id: stored.id,
                      date: stored.date,
                      start: stored.start,
                      end: stored.end,
                      roomId: stored.roomId ?? draft.roomId,
                    });
                  }}
                >
                  <TrashIcon />
                  {copy.deleteBooking}
                </button>
              ) : null}
            </form>
          </div>
        </div>
      ) : null}
      {confirmSheet.rendered && shownDelete ? (
        <div
          className={confirmSheet.closing ? "dialog-backdrop is-closing" : "dialog-backdrop"}
          onClick={keepBooking}
        >
          <div
            className={confirmSheet.closing ? "dialog is-closing" : "dialog"}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            onClick={(event) => event.stopPropagation()}
            onAnimationEnd={(event) => endSheet(event, confirmSheet.finish)}
          >
            <h2 id="confirm-title" className="section-title">
              {copy.confirmTitle}
            </h2>
            <p>
              {confirmMessage(
                choices.find((room) => room.id === shownDelete.roomId)?.name ??
                  shownDelete.roomId,
                shownDelete.date,
                shownDelete.start,
                shownDelete.end,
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
  clashes: Booking[],
): string | null {
  if (checked.ok) return null;
  if (!draft.start || !draft.end) {
    if (isRealDate(draft.date) && draft.date < localDate(clock)) {
      return copy.reasons.past_date;
    }
    return null;
  }
  if (checked.reason === "overlap") return overlapMessage(clashes);
  return copy.reasons[checked.reason];
}
