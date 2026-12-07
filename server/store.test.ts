import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
  createBooking,
  deleteBooking,
  listBookings,
  resetStore,
  setClock,
  storedFacts,
  updateBooking,
} from "./store";

beforeEach(() => {
  setClock(() => new Date(2026, 11, 7, 10, 17, 40));
  resetStore();
});

test("lists only the requested date and keeps owner and room inside the store", () => {
  const today = listBookings("2026-12-07");
  const tomorrow = listBookings("2026-12-08");
  assert.equal(today.ok, true);
  assert.equal(tomorrow.ok, true);
  if (!today.ok || !tomorrow.ok) return;
  assert.equal(today.value.length, 1);
  assert.equal(today.value[0]?.title, "Чужая встреча");
  assert.equal(today.value[0]?.roomId, "alpha");
  assert.equal(today.value[0]?.ownerId, "other");
  assert.equal(tomorrow.value[0]?.start, "12:00");
  assert.equal(storedFacts("seed-other")?.ownerId, "other");
  assert.equal(storedFacts("seed-self")?.ownerId, "self");
  assert.equal(storedFacts("seed-self")?.roomId, "alpha");
  const created = createBooking(
    { date: "2026-12-08", start: "15:00", end: "16:00" },
    "beta",
  );
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal(storedFacts(created.value.id)?.ownerId, "self");
  assert.equal(storedFacts(created.value.id)?.roomId, "beta");
});

test("touching a booking is saved and an overlap is a conflict", () => {
  const touching = createBooking(
    { date: "2026-12-08", start: "13:30", end: "15:00", title: "Рядом" },
    "alpha",
  );
  const overlap = createBooking(
    { date: "2026-12-08", start: "12:30", end: "13:30" },
    "alpha",
  );
  assert.equal(touching.ok, true);
  assert.equal(overlap.ok, false);
  if (!overlap.ok && overlap.error.code === "conflict") {
    assert.equal(overlap.error.date, "2026-12-08");
    assert.equal(overlap.error.start, "12:30");
    assert.equal(overlap.error.end, "13:30");
  } else {
    assert.fail("expected conflict");
  }
});

test("the same interval can be booked in the other room", () => {
  const created = createBooking(
    { date: "2026-12-08", start: "12:00", end: "13:30" },
    "beta",
  );
  assert.equal(created.ok, true);
});

test("a booking without a room is not given one and still collides that day", () => {
  const blocked = createBooking({
    date: "2026-12-08",
    start: "12:00",
    end: "13:00",
  });
  assert.equal(blocked.ok, false);
  const created = createBooking({
    date: "2026-12-08",
    start: "16:00",
    end: "17:00",
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal(storedFacts(created.value.id)?.roomId, null);
});

test("renaming an own booking does not conflict with itself", () => {
  const updated = updateBooking("seed-self", {
    date: "2026-12-08",
    start: "12:00",
    end: "13:30",
    title: "План",
  });
  assert.equal(updated.ok, true);
  if (updated.ok) assert.equal(updated.value.title, "План");
  assert.equal(storedFacts("seed-self")?.roomId, "alpha");
});

test("someone else's booking cannot be changed or cancelled", () => {
  const updated = updateBooking("seed-other", {
    date: "2026-12-07",
    start: "11:00",
    end: "12:00",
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
  const tomorrow = listBookings("2026-12-08");
  if (tomorrow.ok) assert.equal(tomorrow.value.length, 0);
});
