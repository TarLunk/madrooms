import assert from "node:assert/strict";
import test from "node:test";
import {
  addMinutes,
  axisPercent,
  checkInterval,
  freeIntervals,
  isFreeAtMinute,
  type Interval,
} from "./booking";

const now = new Date(2026, 11, 7, 10, 17, 40);

function check(
  input: {
    roomId?: string;
    date?: string;
    start: string;
    end: string;
    title?: string | null;
  },
  existing: Interval[] = [],
  ignoreId?: string,
) {
  return checkInterval(
    {
      roomId: input.roomId ?? "alpha",
      date: input.date ?? "2026-12-08",
      start: input.start,
      end: input.end,
      title: input.title,
    },
    now,
    existing,
    ignoreId,
  );
}

test("30 and 120 minutes are allowed", () => {
  assert.equal(check({ start: "09:00", end: "09:30" }).ok, true);
  assert.equal(check({ start: "09:00", end: "11:00" }).ok, true);
  assert.equal(check({ start: "16:00", end: "18:00" }).ok, true);
});

test("29 minutes and 121 minutes are rejected", () => {
  const short = check({ start: "09:00", end: "09:29" });
  const long = check({ start: "09:00", end: "11:01" });
  assert.equal(short.ok, false);
  assert.equal(long.ok, false);
  if (!short.ok) assert.equal(short.reason, "duration");
  if (!long.ok) assert.equal(long.reason, "duration");
});

test("touching boundaries are not a conflict", () => {
  const result = check({ start: "11:00", end: "12:00" }, [
    { id: "a", roomId: "alpha", date: "2026-12-08", start: "10:00", end: "11:00" },
  ]);
  assert.equal(result.ok, true);
});

test("one minute of overlap is a conflict", () => {
  const result = check({ start: "10:59", end: "11:30" }, [
    { id: "a", roomId: "alpha", date: "2026-12-08", start: "10:00", end: "11:00" },
  ]);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.reason, "overlap");
});

test("the same time in another room is allowed", () => {
  const result = check({ roomId: "beta", start: "10:00", end: "11:00" }, [
    { id: "a", roomId: "alpha", date: "2026-12-08", start: "10:00", end: "11:00" },
  ]);
  assert.equal(result.ok, true);
});

test("a booking does not conflict with itself", () => {
  const result = check(
    { start: "10:00", end: "11:00", title: "Новое" },
    [{ id: "self-booking", roomId: "alpha", date: "2026-12-08", start: "10:00", end: "11:00" }],
    "self-booking",
  );
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.value.title, "Новое");
});

test("10:16 is past and 10:17 is not when now is 10:17:40", () => {
  const past = check({ date: "2026-12-07", start: "10:16", end: "10:46" });
  const current = check({ date: "2026-12-07", start: "10:17", end: "10:47" });
  assert.equal(past.ok, false);
  if (!past.ok) assert.equal(past.reason, "past_start");
  assert.equal(current.ok, true);
});

test("a past date and times outside the working day are rejected", () => {
  const pastDate = check({ date: "2026-12-06", start: "10:00", end: "11:00" });
  const early = check({ start: "08:59", end: "09:30" });
  const late = check({ start: "17:00", end: "18:01" });
  const equal = check({ start: "10:00", end: "10:00" });
  const reversed = check({ start: "12:00", end: "11:00" });
  assert.equal(pastDate.ok, false);
  if (!pastDate.ok) assert.equal(pastDate.reason, "past_date");
  assert.equal(early.ok, false);
  if (!early.ok) assert.equal(early.reason, "outside_day");
  assert.equal(late.ok, false);
  if (!late.ok) assert.equal(late.reason, "outside_day");
  assert.equal(equal.ok, false);
  if (!equal.ok) assert.equal(equal.reason, "order");
  assert.equal(reversed.ok, false);
  if (!reversed.ok) assert.equal(reversed.reason, "order");
});

test("blank titles become null", () => {
  const empty = check({ start: "15:00", end: "16:00", title: "   " });
  assert.equal(empty.ok, true);
  if (empty.ok) assert.equal(empty.value.title, null);
});

test("a free gap of 30 to 120 minutes is offered whole", () => {
  const ninety = freeIntervals(
    [{ start: "09:00", end: "16:30" }],
    "2026-12-08",
    now,
  );
  assert.deepEqual(ninety, [{ start: "16:30", end: "18:00" }]);
  const half = freeIntervals(
    [{ start: "09:00", end: "17:30" }],
    "2026-12-08",
    now,
  );
  assert.deepEqual(half, [{ start: "17:30", end: "18:00" }]);
  const twoHours = freeIntervals(
    [{ start: "09:00", end: "16:00" }],
    "2026-12-08",
    now,
  );
  assert.deepEqual(twoHours, [{ start: "16:00", end: "18:00" }]);
});

test("a free gap longer than 120 minutes is split into hours with a 30 to 59 minute tail", () => {
  const oneFifty = freeIntervals(
    [{ start: "09:00", end: "15:30" }],
    "2026-12-08",
    now,
  );
  assert.deepEqual(oneFifty, [
    { start: "15:30", end: "16:30" },
    { start: "16:30", end: "17:30" },
    { start: "17:30", end: "18:00" },
  ]);
  const twoHundred = freeIntervals(
    [{ start: "09:00", end: "14:40" }],
    "2026-12-08",
    now,
  );
  assert.deepEqual(twoHundred, [
    { start: "14:40", end: "15:40" },
    { start: "15:40", end: "16:40" },
    { start: "16:40", end: "17:40" },
  ]);
});

test("a free gap shorter than 30 minutes is not offered", () => {
  const slots = freeIntervals(
    [
      { start: "09:00", end: "09:20" },
      { start: "09:40", end: "18:00" },
    ],
    "2026-12-08",
    now,
  );
  assert.deepEqual(slots, []);
});

test("today drops a free start before the current minute and a past date offers nothing", () => {
  const today = freeIntervals([], "2026-12-07", now);
  assert.equal(today[0].start, "10:17");
  assert.deepEqual(today.at(-1), { start: "17:17", end: "18:00" });
  assert.equal(
    today.some((slot) => slot.start < "10:17"),
    false,
  );
  assert.deepEqual(freeIntervals([], "2026-12-06", now), []);
});

test("a room is free at a minute only outside a shown booking", () => {
  const bookings = [{ start: "10:00", end: "11:00" }];
  assert.equal(isFreeAtMinute(bookings, 10 * 60), false);
  assert.equal(isFreeAtMinute(bookings, 10 * 60 + 59), false);
  assert.equal(isFreeAtMinute(bookings, 11 * 60), true);
  assert.equal(isFreeAtMinute(bookings, 9 * 60), true);
});

test("the day axis runs from 08:00 to 19:00", () => {
  assert.equal(axisPercent(8 * 60), 0);
  assert.equal(axisPercent(19 * 60), 100);
  assert.equal(addMinutes("17:30", 120), "19:30");
  assert.equal(addMinutes("23:30", 60), null);
});
