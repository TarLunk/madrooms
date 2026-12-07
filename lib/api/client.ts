import type { EmployeeId, Reason, RoomId } from "../../domain/booking";

export type Booking = {
  id: string;
  roomId: RoomId;
  date: string;
  start: string;
  end: string;
  title: string | null;
  ownerId: EmployeeId;
};

export type BookingInput = {
  roomId: RoomId;
  date: string;
  start: string;
  end: string;
  title: string | null;
};

export type RoomSchedule = {
  id: RoomId;
  name: string;
  bookings: Booking[];
};

export type Schedule = {
  date: string;
  currentEmployeeId: "self";
  rooms: RoomSchedule[];
};

export type ApiFailure =
  | {
      code: "conflict";
      roomId: RoomId;
      roomName: string;
      start: string;
      end: string;
    }
  | { code: "validation"; reason: Reason }
  | { code: "forbidden" }
  | { code: "not_found" }
  | { code: "unavailable" };

export type ApiResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: ApiFailure };

export interface BookingApi {
  getSchedule(date: string): Promise<ApiResult<Schedule>>;
  createBooking(input: BookingInput): Promise<ApiResult<Booking>>;
  updateBooking(id: string, input: BookingInput): Promise<ApiResult<Booking>>;
  deleteBooking(id: string): Promise<ApiResult<{ ok: true }>>;
}
