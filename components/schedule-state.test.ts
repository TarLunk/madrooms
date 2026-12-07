import assert from "node:assert/strict";
import test from "node:test";
import type { RoomId } from "../domain/booking";
import { canOpenBooking, initialModel, reduce, type Draft, type ShownBooking } from "./schedule-state";

const draft: Draft = {
  roomId: "alpha",
  date: "2026-12-08",
  start: "15:00",
  end: "16:00",
  title: "План",
};

const booking: ShownBooking = {
  id: "b1",
  date: "2026-12-08",
  start: "12:00",
  end: "13:30",
  title: "Своя встреча",
  own: true,
};

const rooms: { id: RoomId; name: string; bookings: ShownBooking[] }[] = [
  { id: "alpha", name: "Альфа", bookings: [booking] },
  { id: "beta", name: "Бета", bookings: [] },
];

test("loading does not present empty room rows", () => {
  const model = reduce(initialModel(draft), { type: "load" });
  assert.equal(model.schedule.status, "loading");
  assert.equal("rooms" in model.schedule, false);
});

test("ready keeps both rooms when one row is empty", () => {
  const ready = reduce(initialModel(draft), {
    type: "loaded",
    date: draft.date,
    rooms,
  });
  assert.equal(ready.schedule.status, "ready");
  if (ready.schedule.status !== "ready") return;
  assert.equal(ready.schedule.date, draft.date);
  assert.equal(ready.schedule.rooms.length, 2);
  assert.equal(ready.schedule.rooms[0].status, "occupied");
  assert.equal(ready.schedule.rooms[1].status, "empty");
  assert.notEqual(ready.schedule.status, "error");
  assert.equal(ready.schedule.mine.status, "ready");
  if (ready.schedule.mine.status === "ready") {
    assert.deepEqual(
      ready.schedule.mine.bookings.map((item) => item.id),
      ["b1"],
    );
  }
});

test("an empty mine section is not a load error", () => {
  const other: ShownBooking = { ...booking, own: false, title: "Чужая встреча" };
  const ready = reduce(initialModel(draft), {
    type: "loaded",
    date: draft.date,
    rooms: [
      { id: "alpha", name: "Альфа", bookings: [other] },
      { id: "beta", name: "Бета", bookings: [] },
    ],
  });
  assert.equal(ready.schedule.status, "ready");
  if (ready.schedule.status !== "ready") return;
  assert.equal(ready.schedule.mine.status, "empty");
  const failed = reduce(ready, {
    type: "load-failed",
    message: "Не удалось загрузить расписание",
  });
  assert.equal(failed.schedule.status, "error");
});

test("the window starts closed and a second submit is ignored", () => {
  const model = initialModel(draft);
  assert.equal(model.window.status, "closed");
  const open = reduce(model, { type: "open-create", draft });
  assert.equal(open.window.status, "create");
  const once = reduce(open, { type: "submit" });
  const twice = reduce(once, { type: "submit" });
  assert.equal(twice.submit.status, "submitting");
  assert.equal(twice.window.status, "create");
  assert.deepEqual(twice.draft, draft);
  const closedWhileSending = reduce(twice, { type: "close-window" });
  assert.equal(closedWhileSending.window.status, "create");
});

test("conflict keeps the open window and the draft, and another failure can be retried", () => {
  const open = reduce(initialModel(draft), { type: "open-create", draft });
  const sending = reduce(open, { type: "submit" });
  const conflict = reduce(sending, {
    type: "conflict",
    roomName: "Альфа",
    start: "15:00",
    end: "16:00",
  });
  assert.equal(conflict.submit.status, "conflict");
  assert.equal(conflict.window.status, "create");
  assert.deepEqual(conflict.draft, draft);
  const again = reduce(conflict, { type: "submit" });
  assert.equal(again.submit.status, "submitting");
  assert.equal(again.window.status, "create");
  const failed = reduce(again, {
    type: "save-failed",
    message: "Не удалось сохранить. Повторите попытку.",
  });
  assert.equal(failed.submit.status, "error");
  assert.equal(failed.window.status, "create");
  assert.deepEqual(failed.draft, draft);
  const edited = reduce(failed, {
    type: "draft",
    draft: { ...draft, title: "Другое" },
  });
  assert.equal(edited.submit.status, "idle");
  assert.equal(edited.draft.title, "Другое");
  assert.equal(edited.window.status, "create");
  const refreshFailed = reduce(conflict, {
    type: "load-failed",
    message: "Не удалось загрузить расписание",
  });
  assert.equal(refreshFailed.schedule.status, "error");
  if (refreshFailed.schedule.status === "error") {
    assert.equal(refreshFailed.schedule.message, "Не удалось загрузить расписание");
  }
  assert.equal(refreshFailed.window.status, "create");
  assert.equal(refreshFailed.submit.status, "conflict");
  assert.deepEqual(refreshFailed.draft, draft);
});

test("only the current employee can open a booking", () => {
  assert.equal(canOpenBooking("self"), true);
  assert.equal(canOpenBooking("other"), false);
  const edit = reduce(initialModel(draft), {
    type: "open-edit",
    bookingId: booking.id,
    draft,
  });
  assert.deepEqual(edit.window, { status: "edit", bookingId: "b1" });
});
