import { NextRequest } from "next/server";
import { createBooking, listBookings } from "../../../server/store";
import { parseBookingWrite } from "../../../lib/api/parse";

function statusFor(code: string): number {
  if (code === "conflict") return 409;
  if (code === "forbidden") return 403;
  if (code === "not_found") return 404;
  if (code === "unavailable") return 500;
  return 400;
}

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date") ?? "";
  const result = listBookings(date);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: statusFor(result.error.code) });
  }
  return Response.json(result.value);
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const input = parseBookingWrite(body);
  if (!input || !input.roomId) {
    return Response.json(
      { error: { code: "validation", reason: "malformed" } },
      { status: 400 },
    );
  }
  const result = createBooking(input);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: statusFor(result.error.code) });
  }
  return Response.json(result.value, { status: 201 });
}
