import type { EmployeeId, RoomId } from "../domain/booking";
import type { Booking } from "../lib/api/client";

export type Draft = {
  roomId: RoomId;
  date: string;
  start: string;
  end: string;
  title: string;
};

export type ShownBooking = Booking & { own: boolean };

export type RoomSource = {
  id: RoomId;
  name: string;
  bookings: ShownBooking[];
};

export type RoomRow =
  | { status: "empty"; roomId: RoomId; name: string }
  | { status: "occupied"; roomId: RoomId; name: string; bookings: ShownBooking[] };

export type MineView =
  | { status: "empty" }
  | { status: "ready"; bookings: ShownBooking[] };

export type ScheduleView =
  | { status: "loading" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      date: string;
      rooms: RoomRow[];
      loose: ShownBooking[];
      mine: MineView;
    };

export type WindowView =
  | { status: "closed" }
  | { status: "create" }
  | { status: "edit"; bookingId: string };

export type SubmitView =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "conflict"; roomName: string; start: string; end: string }
  | { status: "error"; message: string };

export type ScreenModel = {
  schedule: ScheduleView;
  window: WindowView;
  submit: SubmitView;
  draft: Draft;
};

export type ScreenEvent =
  | { type: "load" }
  | { type: "loaded"; date: string; rooms: RoomSource[]; loose: ShownBooking[] }
  | { type: "load-failed"; message: string }
  | { type: "submit" }
  | { type: "conflict"; roomName: string; start: string; end: string }
  | { type: "save-failed"; message: string }
  | { type: "saved" }
  | { type: "draft"; draft: Draft }
  | { type: "open-create"; draft: Draft }
  | { type: "open-edit"; bookingId: string; draft: Draft }
  | { type: "close-window" };

export function canOpenBooking(ownerId: EmployeeId): boolean {
  return ownerId === "self";
}

export function initialModel(draft: Draft): ScreenModel {
  return {
    schedule: { status: "loading" },
    window: { status: "closed" },
    submit: { status: "idle" },
    draft,
  };
}

function roomRows(rooms: RoomSource[]): RoomRow[] {
  return rooms.map((room) =>
    room.bookings.length === 0
      ? { status: "empty", roomId: room.id, name: room.name }
      : {
          status: "occupied",
          roomId: room.id,
          name: room.name,
          bookings: room.bookings,
        },
  );
}

function mineView(rooms: RoomSource[]): MineView {
  const bookings = rooms
    .flatMap((room) => room.bookings)
    .filter((booking) => booking.own)
    .sort((left, right) => left.start.localeCompare(right.start));
  return bookings.length === 0
    ? { status: "empty" }
    : { status: "ready", bookings };
}

function idleUnlessSending(submit: SubmitView): SubmitView {
  return submit.status === "submitting" ? submit : { status: "idle" };
}

export function reduce(model: ScreenModel, event: ScreenEvent): ScreenModel {
  switch (event.type) {
    case "load":
      return {
        ...model,
        schedule: { status: "loading" },
        submit: idleUnlessSending(model.submit),
      };
    case "loaded":
      return {
        ...model,
        schedule: {
          status: "ready",
          date: event.date,
          rooms: roomRows(event.rooms),
          loose: event.loose,
          mine: mineView(event.rooms),
        },
      };
    case "load-failed":
      return {
        ...model,
        schedule: { status: "error", message: event.message },
      };
    case "submit":
      if (model.submit.status === "submitting") return model;
      return { ...model, submit: { status: "submitting" } };
    case "conflict":
      return {
        ...model,
        submit: {
          status: "conflict",
          roomName: event.roomName,
          start: event.start,
          end: event.end,
        },
      };
    case "save-failed":
      return {
        ...model,
        submit: { status: "error", message: event.message },
      };
    case "saved":
      return {
        ...model,
        window: { status: "closed" },
        submit: { status: "idle" },
      };
    case "draft":
      return {
        ...model,
        draft: event.draft,
        submit: idleUnlessSending(model.submit),
      };
    case "open-create":
      if (model.submit.status === "submitting") return model;
      return {
        ...model,
        window: { status: "create" },
        draft: event.draft,
        submit: { status: "idle" },
      };
    case "open-edit":
      if (model.submit.status === "submitting") return model;
      return {
        ...model,
        window: { status: "edit", bookingId: event.bookingId },
        draft: event.draft,
        submit: { status: "idle" },
      };
    case "close-window":
      if (model.submit.status === "submitting") return model;
      return {
        ...model,
        window: { status: "closed" },
        submit: { status: "idle" },
      };
  }
}
