import { NextRequest } from "next/server";
import { getSchedule } from "../../../server/store";

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date") ?? "";
  const result = getSchedule(date);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json(result.value);
}
