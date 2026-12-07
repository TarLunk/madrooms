"use client";

import { httpBookingApi } from "../lib/api/http-client";
import { ScheduleScreen } from "./schedule-screen";

type Props = {
  today: string;
  now: string;
};

export function BookingApp({ today, now }: Props) {
  return <ScheduleScreen api={httpBookingApi} today={today} now={now} />;
}
