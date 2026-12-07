import assert from "node:assert/strict";
import test from "node:test";
import { monthWeeks } from "./month";

test("weeks start on Monday and keep neighbouring days in complete weeks", () => {
  const weeks = monthWeeks(2026, 12);
  assert.ok(weeks.length >= 4);
  for (const week of weeks) {
    assert.equal(week.length, 7);
    const [year, month, day] = week[0].date.split("-").map(Number);
    assert.equal(new Date(year, month - 1, day).getDay(), 1);
  }
  assert.equal(weeks[0][0].date, "2026-11-30");
  assert.equal(weeks[0][0].inMonth, false);
  assert.equal(weeks[0][1].date, "2026-12-01");
  assert.equal(weeks[0][1].inMonth, true);
  const last = weeks[weeks.length - 1];
  assert.equal(last[6].date, "2027-01-03");
  assert.equal(last[6].inMonth, false);
  const inMonth = weeks.flat().filter((cell) => cell.inMonth);
  assert.equal(inMonth.length, 31);
  assert.equal(inMonth[0].date, "2026-12-01");
  assert.equal(inMonth[30].date, "2026-12-31");
});

test("a month that opens on Monday does not borrow the previous month", () => {
  const weeks = monthWeeks(2021, 2);
  assert.equal(weeks[0][0].date, "2021-02-01");
  assert.equal(weeks[0][0].inMonth, true);
  assert.equal(weeks.length, 4);
  assert.equal(weeks[3][6].date, "2021-02-28");
  assert.equal(weeks[3][6].inMonth, true);
});
