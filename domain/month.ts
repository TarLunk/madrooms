import { localDate } from "./booking";

export type MonthCell = {
  date: string;
  inMonth: boolean;
};

export function monthWeeks(year: number, month: number): MonthCell[][] {
  const first = new Date(year, month - 1, 1);
  const lead = (first.getDay() + 6) % 7;
  const cursor = new Date(year, month - 1, 1 - lead);
  const weeks: MonthCell[][] = [];
  do {
    const week: MonthCell[] = [];
    for (let index = 0; index < 7; index += 1) {
      week.push({
        date: localDate(cursor),
        inMonth: cursor.getMonth() === month - 1 && cursor.getFullYear() === year,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  } while (cursor.getMonth() === month - 1 && cursor.getFullYear() === year);
  return weeks;
}
