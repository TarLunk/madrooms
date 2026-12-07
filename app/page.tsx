import { Suspense } from "react";
import { connection } from "next/server";
import { localDate } from "../domain/booking";
import { BookingApp } from "../components/booking-app";

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="page">
          <p className="status">Загружаем расписание</p>
        </main>
      }
    >
      <CurrentBooking />
    </Suspense>
  );
}

async function CurrentBooking() {
  await connection();
  const now = new Date();
  return <BookingApp today={localDate(now)} now={now.toISOString()} />;
}
