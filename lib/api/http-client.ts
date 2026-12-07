import type { ApiResult, BookingApi, BookingInput } from "./client";
import { parseBooking, parseFailure, parseSchedule } from "./parse";

async function request<T>(
  url: string,
  init: RequestInit | undefined,
  parseOk: (value: unknown) => T | null,
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        accept: "application/json",
        ...(init?.body ? { "content-type": "application/json" } : {}),
      },
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) return { ok: false, error: parseFailure(body) };
    const value = parseOk(body);
    if (!value) return { ok: false, error: { code: "unavailable" } };
    return { ok: true, value };
  } catch {
    return { ok: false, error: { code: "unavailable" } };
  }
}

export const httpBookingApi: BookingApi = {
  getSchedule(date) {
    return request(
      `/api/schedule?date=${encodeURIComponent(date)}`,
      undefined,
      parseSchedule,
    );
  },
  createBooking(input: BookingInput) {
    return request(
      "/api/bookings",
      { method: "POST", body: JSON.stringify(input) },
      parseBooking,
    );
  },
  updateBooking(id, input: BookingInput) {
    return request(
      `/api/bookings/${encodeURIComponent(id)}`,
      { method: "PATCH", body: JSON.stringify(input) },
      parseBooking,
    );
  },
  deleteBooking(id) {
    return request(
      `/api/bookings/${encodeURIComponent(id)}`,
      { method: "DELETE" },
      (value) =>
        typeof value === "object" &&
        value !== null &&
        "ok" in value &&
        value.ok === true
          ? { ok: true as const }
          : null,
    );
  },
};
