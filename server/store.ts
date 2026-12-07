import {
  addDays,
  checkInterval,
  intervalsOverlap,
  isRealDate,
  localDate,
  normalizeTitle,
  type EmployeeId,
  type RoomId,
} from "../domain/booking";
import type { ApiFailure, ApiResult, Booking, BookingWrite } from "../lib/api/client";

type Stored = {
  id: string;
  roomId: RoomId | null;
  date: string;
  start: string;
  end: string;
  title: string | null;
  ownerId: EmployeeId;
};

let clock: () => Date = () => new Date();
let bookings: Stored[] = [];
let nextId = 1;

export function setClock(next: () => Date) {
  clock = next;
}

export function resetStore() {
  const today = localDate(clock());
  const tomorrow = addDays(today, 1);
  nextId = 1;
  bookings = [
    {
      id: "seed-other",
      roomId: "alpha",
      date: today,
      start: "10:00",
      end: "11:00",
      title: "Чужая встреча",
      ownerId: "other",
    },
    {
      id: "seed-self",
      roomId: "alpha",
      date: tomorrow,
      start: "12:00",
      end: "13:30",
      title: "Своя встреча",
      ownerId: "self",
    },
  ];
}

resetStore();

export function storedFacts(
  id: string,
): { ownerId: EmployeeId; roomId: RoomId | null } | null {
  const booking = bookings.find((item) => item.id === id);
  if (!booking) return null;
  return { ownerId: booking.ownerId, roomId: booking.roomId };
}

function publish(booking: Stored): Booking {
  const published: Booking = {
    id: booking.id,
    date: booking.date,
    start: booking.start,
    end: booking.end,
    ownerId: booking.ownerId,
  };
  if (booking.roomId) published.roomId = booking.roomId;
  if (booking.title) published.title = booking.title;
  return published;
}

function conflict(input: BookingWrite): { ok: false; error: ApiFailure } {
  return {
    ok: false,
    error: {
      code: "conflict",
      date: input.date,
      start: input.start,
      end: input.end,
    },
  };
}

function accept(
  input: BookingWrite,
  roomId: RoomId | null,
  ignoreId?: string,
): { ok: false; error: ApiFailure } | { ok: true; title: string | null } {
  const sameRoom = bookings.flatMap((booking) => {
    if (roomId === null || booking.id === ignoreId) return [];
    if (booking.roomId !== roomId && booking.roomId !== null) return [];
    return [
      {
        id: booking.id,
        roomId,
        date: booking.date,
        start: booking.start,
        end: booking.end,
      },
    ];
  });
  const checked = checkInterval(
    {
      // Проверка времени требует идентификатор комнаты. Если комнаты нет, alpha не сохраняется.
      roomId: roomId ?? "alpha",
      date: input.date,
      start: input.start,
      end: input.end,
      title: input.title,
    },
    clock(),
    sameRoom,
    ignoreId,
  );
  if (!checked.ok) {
    if (checked.reason === "overlap") return conflict(input);
    return { ok: false, error: { code: "validation", reason: checked.reason } };
  }
  if (roomId === null) {
    const clash = bookings.some(
      (booking) =>
        booking.id !== ignoreId &&
        booking.date === input.date &&
        intervalsOverlap(input.start, input.end, booking.start, booking.end),
    );
    if (clash) return conflict(input);
  }
  return { ok: true, title: normalizeTitle(input.title) };
}

export function listBookings(date: string): ApiResult<Booking[]> {
  if (!isRealDate(date)) {
    return { ok: false, error: { code: "validation", reason: "malformed" } };
  }
  return {
    ok: true,
    value: bookings
      .filter((booking) => booking.date === date)
      .sort((left, right) => left.start.localeCompare(right.start))
      .map(publish),
  };
}

export function createBooking(input: BookingWrite, roomId?: RoomId): ApiResult<Booking> {
  const storedRoom = input.roomId ?? roomId ?? null;
  const checked = accept(input, storedRoom);
  if (!checked.ok) return checked;
  const booking: Stored = {
    id: `b${nextId++}`,
    roomId: storedRoom,
    ownerId: "self",
    date: input.date,
    start: input.start,
    end: input.end,
    title: checked.title,
  };
  bookings = [...bookings, booking];
  return { ok: true, value: publish(booking) };
}

export function updateBooking(id: string, input: BookingWrite): ApiResult<Booking> {
  const current = bookings.find((booking) => booking.id === id);
  if (!current) return { ok: false, error: { code: "not_found" } };
  if (current.ownerId !== "self") return { ok: false, error: { code: "forbidden" } };
  const storedRoom = input.roomId ?? current.roomId;
  const checked = accept(input, storedRoom, id);
  if (!checked.ok) return checked;
  const booking: Stored = {
    ...current,
    roomId: storedRoom,
    date: input.date,
    start: input.start,
    end: input.end,
    title: checked.title,
    ownerId: "self",
  };
  bookings = bookings.map((item) => (item.id === id ? booking : item));
  return { ok: true, value: publish(booking) };
}

export function deleteBooking(id: string): ApiResult<{ ok: true }> {
  const current = bookings.find((booking) => booking.id === id);
  if (!current) return { ok: false, error: { code: "not_found" } };
  if (current.ownerId !== "self") return { ok: false, error: { code: "forbidden" } };
  bookings = bookings.filter((booking) => booking.id !== id);
  return { ok: true, value: { ok: true } };
}
