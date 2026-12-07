import assert from "node:assert/strict";
import test from "node:test";
import { parseBooking, parseBookingWrite, parseBookings, parseFailure } from "./parse";

test("parses a booking body and drops a blank title", () => {
  assert.deepEqual(
    parseBookingWrite({
      date: "2026-12-08",
      start: "11:00",
      end: "12:00",
      title: "  ",
    }),
    {
      date: "2026-12-08",
      start: "11:00",
      end: "12:00",
    },
  );
});

test("parses a booking and a conflict with date and time", () => {
  assert.deepEqual(
    parseBooking({
      id: "b1",
      date: "2026-12-08",
      start: "11:00",
      end: "12:00",
      title: "План",
    }),
    {
      id: "b1",
      date: "2026-12-08",
      start: "11:00",
      end: "12:00",
      title: "План",
    },
  );
  assert.deepEqual(
    parseBookings([
      { id: "b2", date: "2026-12-08", start: "13:00", end: "14:00" },
    ]),
    [{ id: "b2", date: "2026-12-08", start: "13:00", end: "14:00" }],
  );
  assert.deepEqual(
    parseFailure({
      error: {
        code: "conflict",
        date: "2026-12-08",
        start: "12:00",
        end: "13:00",
      },
    }),
    {
      code: "conflict",
      date: "2026-12-08",
      start: "12:00",
      end: "13:00",
    },
  );
});

test("unknown error bodies become unavailable", () => {
  assert.deepEqual(parseFailure({ error: { code: "nope" } }), {
    code: "unavailable",
  });
});
