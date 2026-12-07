import {
  addDays,
  checkInterval,
  isRealDate,
  localDate,
  type CheckedInterval,
  type RoomId,
} from "../domain/booking";
import type { ApiResult, Booking, BookingInput, Schedule } from "../lib/api/client";

const ROOMS: { id: RoomId; name: string }[] = [
  { id: "alpha", name: "Альфа" },
  { id: "beta", name: "Бета" },
];

let clock: () => Date = () => new Date();
let bookings: Booking[] = [];
let nextId = 1;

function roomName(roomId: RoomId): string {
  return ROOMS.find((room) => room.id === roomId)?.name ?? roomId;
}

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

function accept(
  input: BookingInput,
  ignoreId?: string,
): ApiResult<Booking> | { ok: true; value: CheckedInterval } {
  const checked = checkInterval(input, clock(), bookings, ignoreId);
  if (checked.ok) return checked;
  if (checked.reason === "overlap") {
    return {
      ok: false,
      error: {
        code: "conflict",
        roomId: input.roomId,
        roomName: roomName(input.roomId),
        start: input.start,
        end: input.end,
      },
    };
  }
  return { ok: false, error: { code: "validation", reason: checked.reason } };
}

export function getSchedule(date: string): ApiResult<Schedule> {
  if (!isRealDate(date)) {
    return { ok: false, error: { code: "validation", reason: "malformed" } };
  }
  return {
    ok: true,
    value: {
      date,
      currentEmployeeId: "self",
      rooms: ROOMS.map((room) => ({
        ...room,
        bookings: bookings
          .filter((booking) => booking.roomId === room.id && booking.date === date)
          .sort((a, b) => a.start.localeCompare(b.start)),
      })),
    },
  };
}

export function createBooking(input: BookingInput): ApiResult<Booking> {
  const checked = accept(input);
  if (!checked.ok) return checked;
  const booking: Booking = {
    id: `b${nextId++}`,
    ownerId: "self",
    ...checked.value,
  };
  bookings = [...bookings, booking];
  return { ok: true, value: booking };
}

export function updateBooking(id: string, input: BookingInput): ApiResult<Booking> {
  const current = bookings.find((booking) => booking.id === id);
  if (!current) return { ok: false, error: { code: "not_found" } };
  if (current.ownerId !== "self") return { ok: false, error: { code: "forbidden" } };
  const checked = accept(input, id);
  if (!checked.ok) return checked;
  const booking: Booking = { ...current, ...checked.value, ownerId: "self" };
  bookings = bookings.map((item) => (item.id === id ? booking : item));
  return { ok: true, value: booking };
}

export function deleteBooking(id: string): ApiResult<{ ok: true }> {
  const current = bookings.find((booking) => booking.id === id);
  if (!current) return { ok: false, error: { code: "not_found" } };
  if (current.ownerId !== "self") return { ok: false, error: { code: "forbidden" } };
  bookings = bookings.filter((booking) => booking.id !== id);
  return { ok: true, value: { ok: true } };
}
