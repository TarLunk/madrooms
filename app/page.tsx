import { Suspense } from "react";
import { connection } from "next/server";
import { isRealDate, localDate } from "../domain/booking";
import { BookingApp } from "../components/booking-app";
import { copy } from "../components/copy";
import { Spinner } from "../components/spinner";

type Search = { date?: string | string[] };

export default function Home({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <Suspense
      fallback={
        <main className="page">
          <Spinner label={copy.loading} fill />
        </main>
      }
    >
      <CurrentBooking searchParams={searchParams} />
    </Suspense>
  );
}

async function CurrentBooking({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  const params = await searchParams;
  const now = new Date();
  const today = localDate(now);
  const raw = Array.isArray(params.date) ? params.date[0] : params.date;
  const date = raw && isRealDate(raw) ? raw : today;
  return <BookingApp today={today} now={now.toISOString()} date={date} />;
}
