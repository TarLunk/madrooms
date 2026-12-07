import type { EmployeeId, Reason, RoomId } from "../../domain/booking";

export type Booking = {
  id: string;
  date: string;
  start: string;
  end: string;
  title?: string;
  roomId?: RoomId;
  ownerId?: EmployeeId;
};

export type BookingWrite = {
  date: string;
  start: string;
  end: string;
  title?: string;
  roomId?: RoomId;
};

export type ApiFailure =
  | { code: "conflict"; date: string; start: string; end: string }
  | { code: "validation"; reason: Reason }
  | { code: "forbidden" }
  | { code: "not_found" }
  | { code: "unavailable" };

export type ApiResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: ApiFailure };

export interface BookingApi {
  getBookings(date: string): Promise<ApiResult<Booking[]>>;
  createBooking(input: BookingWrite): Promise<ApiResult<Booking>>;
  updateBooking(id: string, input: BookingWrite): Promise<ApiResult<Booking>>;
  deleteBooking(id: string): Promise<ApiResult<{ ok: true }>>;
}
