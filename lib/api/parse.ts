import { isRealDate, isRoomId, normalizeTitle, parseTime } from "../../domain/booking";
import type {
  ApiFailure,
  Booking,
  BookingInput,
  Schedule,
} from "./client";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readBooking(value: unknown): Booking | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string") return null;
  if (typeof value.roomId !== "string" || !isRoomId(value.roomId)) return null;
  if (typeof value.date !== "string" || !isRealDate(value.date)) return null;
  if (typeof value.start !== "string" || parseTime(value.start) === null) return null;
  if (typeof value.end !== "string" || parseTime(value.end) === null) return null;
  if (value.title !== null && typeof value.title !== "string") return null;
  if (value.ownerId !== "self" && value.ownerId !== "other") return null;
  return {
    id: value.id,
    roomId: value.roomId,
    date: value.date,
    start: value.start,
    end: value.end,
    title: value.title,
    ownerId: value.ownerId,
  };
}

export function parseBookingInput(value: unknown): BookingInput | null {
  if (!isRecord(value)) return null;
  if (typeof value.roomId !== "string" || !isRoomId(value.roomId)) return null;
  if (typeof value.date !== "string" || !isRealDate(value.date)) return null;
  if (typeof value.start !== "string" || parseTime(value.start) === null) return null;
  if (typeof value.end !== "string" || parseTime(value.end) === null) return null;
  if (
    value.title !== undefined &&
    value.title !== null &&
    typeof value.title !== "string"
  ) {
    return null;
  }
  return {
    roomId: value.roomId,
    date: value.date,
    start: value.start,
    end: value.end,
    title: normalizeTitle(
      typeof value.title === "string" || value.title == null ? value.title : null,
    ),
  };
}

export function parseSchedule(value: unknown): Schedule | null {
  if (!isRecord(value) || value.currentEmployeeId !== "self") return null;
  if (typeof value.date !== "string" || !isRealDate(value.date)) return null;
  if (!Array.isArray(value.rooms)) return null;
  const rooms = [];
  for (const room of value.rooms) {
    if (!isRecord(room) || typeof room.id !== "string" || !isRoomId(room.id)) {
      return null;
    }
    if (typeof room.name !== "string" || !Array.isArray(room.bookings)) return null;
    const bookings = [];
    for (const booking of room.bookings) {
      const parsed = readBooking(booking);
      if (!parsed) return null;
      bookings.push(parsed);
    }
    rooms.push({ id: room.id, name: room.name, bookings });
  }
  return { date: value.date, currentEmployeeId: "self", rooms };
}

export function parseBooking(value: unknown): Booking | null {
  return readBooking(value);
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
    typeof error.roomId === "string" &&
    isRoomId(error.roomId) &&
    typeof error.roomName === "string" &&
    typeof error.start === "string" &&
    typeof error.end === "string"
  ) {
    return {
      code: "conflict",
      roomId: error.roomId,
      roomName: error.roomName,
      start: error.start,
      end: error.end,
    };
  }
  return { code: "unavailable" };
}
