export const DAY_START = 9 * 60;
export const DAY_END = 18 * 60;
export const MIN_DURATION = 30;
export const MAX_DURATION = 120;

export type RoomId = "alpha" | "beta" | "gamma" | "delta";
export type EmployeeId = "self" | "other";

export type Reason =
  | "outside_day"
  | "order"
  | "duration"
  | "past_date"
  | "past_start"
  | "malformed"
  | "overlap";

export type Interval = {
  id?: string;
  roomId: RoomId;
  date: string;
  start: string;
  end: string;
};

export type CheckedInterval = {
  roomId: RoomId;
  date: string;
  start: string;
  end: string;
  title: string | null;
};

export function isRoomId(value: string): value is RoomId {
  return value === "alpha" || value === "beta" || value === "gamma" || value === "delta";
}

export function localDate(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(year, month - 1, day);
  next.setDate(next.getDate() + days);
  return localDate(next);
}

export function currentMinute(now: Date): number {
  return now.getHours() * 60 + now.getMinutes();
}

export function parseTime(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function isRealDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function normalizeTitle(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

export const AXIS_START = 8 * 60;
export const AXIS_END = 19 * 60;
export const AXIS_SPAN = AXIS_END - AXIS_START;

export function formatMinute(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function addMinutes(time: string, minutes: number): string | null {
  const parsed = parseTime(time);
  if (parsed === null) return null;
  const next = parsed + minutes;
  if (next < 0 || next >= 24 * 60) return null;
  return formatMinute(next);
}

export function axisPercent(minutes: number): number {
  return ((minutes - AXIS_START) / AXIS_SPAN) * 100;
}

export function isFreeAtMinute(
  bookings: { start: string; end: string }[],
  minute: number,
): boolean {
  return !bookings.some((booking) => {
    const start = parseTime(booking.start);
    const end = parseTime(booking.end);
    if (start === null || end === null) return false;
    return start <= minute && minute < end;
  });
}

export function freeIntervals(
  bookings: { start: string; end: string }[],
  date: string,
  now: Date,
): { start: string; end: string }[] {
  if (!isRealDate(date) || date < localDate(now)) return [];
  let cursor = DAY_START;
  if (date === localDate(now)) cursor = Math.max(cursor, currentMinute(now));
  if (cursor >= DAY_END) return [];

  const occupied = bookings
    .map((booking) => ({
      start: parseTime(booking.start),
      end: parseTime(booking.end),
    }))
    .filter((booking): booking is { start: number; end: number } => {
      return booking.start !== null && booking.end !== null;
    })
    .sort((left, right) => left.start - right.start || left.end - right.end);

  const gaps: { start: number; end: number }[] = [];
  for (const booking of occupied) {
    const start = Math.max(booking.start, DAY_START);
    const end = Math.min(booking.end, DAY_END);
    if (end <= cursor) continue;
    if (start > cursor) gaps.push({ start: cursor, end: start });
    cursor = Math.max(cursor, end);
  }
  if (cursor < DAY_END) gaps.push({ start: cursor, end: DAY_END });

  const offered: { start: string; end: string }[] = [];
  for (const gap of gaps) {
    const length = gap.end - gap.start;
    if (length < MIN_DURATION) continue;
    if (length <= MAX_DURATION) {
      offered.push({
        start: formatMinute(gap.start),
        end: formatMinute(gap.end),
      });
      continue;
    }
    let at = gap.start;
    while (gap.end - at >= 60) {
      offered.push({ start: formatMinute(at), end: formatMinute(at + 60) });
      at += 60;
    }
    const rest = gap.end - at;
    if (rest >= MIN_DURATION) {
      offered.push({ start: formatMinute(at), end: formatMinute(gap.end) });
    }
  }
  return offered;
}

export function intervalsOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  const a0 = parseTime(startA);
  const a1 = parseTime(endA);
  const b0 = parseTime(startB);
  const b1 = parseTime(endB);
  if (a0 === null || a1 === null || b0 === null || b1 === null) return false;
  return a0 < b1 && b0 < a1;
}

export function checkInterval(
  input: {
    roomId: string;
    date: string;
    start: string;
    end: string;
    title?: string | null;
  },
  now: Date,
  existing: Interval[],
  ignoreId?: string,
): { ok: true; value: CheckedInterval } | { ok: false; reason: Reason } {
  if (!isRoomId(input.roomId) || !isRealDate(input.date)) {
    return { ok: false, reason: "malformed" };
  }
  const start = parseTime(input.start);
  const end = parseTime(input.end);
  if (start === null || end === null) {
    return { ok: false, reason: "malformed" };
  }
  if (start >= end) return { ok: false, reason: "order" };
  if (start < DAY_START || end > DAY_END) {
    return { ok: false, reason: "outside_day" };
  }
  const duration = end - start;
  if (duration < MIN_DURATION || duration > MAX_DURATION) {
    return { ok: false, reason: "duration" };
  }
  const today = localDate(now);
  if (input.date < today) return { ok: false, reason: "past_date" };
  if (input.date === today && start < currentMinute(now)) {
    return { ok: false, reason: "past_start" };
  }
  const clash = existing.some(
    (booking) =>
      booking.id !== ignoreId &&
      booking.roomId === input.roomId &&
      booking.date === input.date &&
      intervalsOverlap(input.start, input.end, booking.start, booking.end),
  );
  if (clash) return { ok: false, reason: "overlap" };
  return {
    ok: true,
    value: {
      roomId: input.roomId,
      date: input.date,
      start: input.start,
      end: input.end,
      title: normalizeTitle(input.title),
    },
  };
}
