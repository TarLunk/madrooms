import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { createBooking, deleteBooking, getSchedule, resetStore, setClock, updateBooking } from "./store";

beforeEach(() => {
  setClock(() => new Date(2026, 11, 7, 10, 17, 40));
  resetStore();
});

test("seeds today, tomorrow, and an empty beta room", () => {
  const today = getSchedule("2026-12-07");
  const tomorrow = getSchedule("2026-12-08");
  assert.equal(today.ok, true);
  assert.equal(tomorrow.ok, true);
  if (!today.ok || !tomorrow.ok) return;
  const alphaToday = today.value.rooms.find((room) => room.id === "alpha");
  const betaToday = today.value.rooms.find((room) => room.id === "beta");
  const alphaTomorrow = tomorrow.value.rooms.find((room) => room.id === "alpha");
  assert.equal(alphaToday?.name, "Альфа");
  assert.equal(alphaToday?.bookings[0]?.ownerId, "other");
  assert.equal(alphaToday?.bookings[0]?.title, "Чужая встреча");
  assert.equal(betaToday?.bookings.length, 0);
  assert.equal(alphaTomorrow?.bookings[0]?.ownerId, "self");
  assert.equal(alphaTomorrow?.bookings[0]?.start, "12:00");
});

test("touching a booking is saved and an overlap is a conflict", () => {
  const touching = createBooking({
    roomId: "alpha",
    date: "2026-12-08",
    start: "13:30",
    end: "15:00",
    title: "Рядом",
  });
  const overlap = createBooking({
    roomId: "alpha",
    date: "2026-12-08",
    start: "12:30",
    end: "13:30",
    title: null,
  });
  assert.equal(touching.ok, true);
  assert.equal(overlap.ok, false);
  if (!overlap.ok && overlap.error.code === "conflict") {
    assert.equal(overlap.error.roomName, "Альфа");
    assert.equal(overlap.error.start, "12:30");
    assert.equal(overlap.error.end, "13:30");
  } else {
    assert.fail("expected conflict");
  }
});

test("the same interval can be booked in the other room", () => {
  const created = createBooking({
    roomId: "beta",
    date: "2026-12-08",
    start: "12:00",
    end: "13:30",
    title: null,
  });
  assert.equal(created.ok, true);
});

test("renaming an own booking does not conflict with itself", () => {
  const updated = updateBooking("seed-self", {
    roomId: "alpha",
    date: "2026-12-08",
    start: "12:00",
    end: "13:30",
    title: "План",
  });
  assert.equal(updated.ok, true);
  if (updated.ok) assert.equal(updated.value.title, "План");
});

test("someone else's booking cannot be changed or cancelled", () => {
  const updated = updateBooking("seed-other", {
    roomId: "alpha",
    date: "2026-12-07",
    start: "11:00",
    end: "12:00",
    title: null,
  });
  const removed = deleteBooking("seed-other");
  assert.equal(updated.ok, false);
  if (!updated.ok) assert.equal(updated.error.code, "forbidden");
  assert.equal(removed.ok, false);
  if (!removed.ok) assert.equal(removed.error.code, "forbidden");
});

test("an own booking can be cancelled", () => {
  const removed = deleteBooking("seed-self");
  assert.equal(removed.ok, true);
  const tomorrow = getSchedule("2026-12-08");
  if (tomorrow.ok) {
    assert.equal(tomorrow.value.rooms[0]?.bookings.length, 0);
  }
});
