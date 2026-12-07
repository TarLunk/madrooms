import assert from "node:assert/strict";
import test from "node:test";
import { parseBookingInput, parseFailure, parseSchedule } from "./parse";

test("parses a booking body and clears a blank title", () => {
  const parsed = parseBookingInput({
    roomId: "alpha",
    date: "2026-12-08",
    start: "11:00",
    end: "12:00",
    title: "  ",
  });
  assert.deepEqual(parsed, {
    roomId: "alpha",
    date: "2026-12-08",
    start: "11:00",
    end: "12:00",
    title: null,
  });
});

test("rejects an unknown room", () => {
  assert.equal(
    parseBookingInput({
      roomId: "gamma",
      date: "2026-12-08",
      start: "11:00",
      end: "12:00",
    }),
    null,
  );
});

test("parses a schedule and a conflict error", () => {
  const schedule = parseSchedule({
    date: "2026-12-07",
    currentEmployeeId: "self",
    rooms: [
      {
        id: "beta",
        name: "Бета",
        bookings: [],
      },
    ],
  });
  assert.equal(schedule?.rooms[0]?.name, "Бета");
  assert.deepEqual(
    parseFailure({
      error: {
        code: "conflict",
        roomId: "alpha",
        roomName: "Альфа",
        start: "12:00",
        end: "13:00",
      },
    }),
    {
      code: "conflict",
      roomId: "alpha",
      roomName: "Альфа",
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
