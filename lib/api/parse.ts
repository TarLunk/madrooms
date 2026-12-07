import { isRealDate, isRoomId, normalizeTitle, parseTime } from "../../domain/booking";
import type { ApiFailure, Booking, BookingWrite } from "./client";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readTitle(value: unknown): string | undefined | null {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") return null;
  return normalizeTitle(value) ?? undefined;
}

export function parseBookingWrite(value: unknown): BookingWrite | null {
  if (!isRecord(value)) return null;
  if (typeof value.date !== "string" || !isRealDate(value.date)) return null;
  if (typeof value.start !== "string" || parseTime(value.start) === null) return null;
  if (typeof value.end !== "string" || parseTime(value.end) === null) return null;
  const title = readTitle(value.title);
  if (title === null) return null;
  if (value.roomId !== undefined && (typeof value.roomId !== "string" || !isRoomId(value.roomId))) {
    return null;
  }
  const roomId = typeof value.roomId === "string" && isRoomId(value.roomId) ? value.roomId : undefined;
  return {
    date: value.date,
    start: value.start,
    end: value.end,
    ...(title === undefined ? {} : { title }),
    ...(roomId === undefined ? {} : { roomId }),
  };
}

export function parseBooking(value: unknown): Booking | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string" || value.id.length === 0) return null;
  const written = parseBookingWrite(value);
  if (!written) return null;
  if (value.ownerId !== undefined && value.ownerId !== "self" && value.ownerId !== "other") {
    return null;
  }
  return {
    id: value.id,
    ...written,
    ...(value.ownerId === "self" || value.ownerId === "other" ? { ownerId: value.ownerId } : {}),
  };
}

export function parseBookings(value: unknown): Booking[] | null {
  if (!Array.isArray(value)) return null;
  const bookings: Booking[] = [];
  for (const item of value) {
    const parsed = parseBooking(item);
    if (!parsed) return null;
    bookings.push(parsed);
  }
  return bookings;
}

export function parseFailure(value: unknown): ApiFailure {
  if (!isRecord(value) || !isRecord(value.error)) return { code: "unavailable" };
  const error = value.error;
  if (error.code === "forbidden") return { code: "forbidden" };
  if (error.code === "not_found") return { code: "not_found" };
  if (error.code === "unavailable") return { code: "unavailable" };
  if (error.code === "validation" && typeof error.reason === "string") {
    const reason = error.reason;
    if (
      reason === "outside_day" ||
      reason === "order" ||
      reason === "duration" ||
      reason === "past_date" ||
      reason === "past_start" ||
      reason === "malformed" ||
      reason === "overlap"
    ) {
      return { code: "validation", reason };
    }
  }
  if (
    error.code === "conflict" &&
    typeof error.date === "string" &&
    isRealDate(error.date) &&
    typeof error.start === "string" &&
    parseTime(error.start) !== null &&
    typeof error.end === "string" &&
    parseTime(error.end) !== null
  ) {
    return {
      code: "conflict",
      date: error.date,
      start: error.start,
      end: error.end,
    };
  }
  return { code: "unavailable" };
}
