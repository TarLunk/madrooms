import { deleteBooking, updateBooking } from "../../../../server/store";
import { parseBookingWrite } from "../../../../lib/api/parse";

function statusFor(code: string): number {
  if (code === "conflict") return 409;
  if (code === "forbidden") return 403;
  if (code === "not_found") return 404;
  if (code === "unavailable") return 500;
  return 400;
}

export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/bookings/[id]">,
) {
  const { id } = await ctx.params;
  const body: unknown = await request.json().catch(() => null);
  const input = parseBookingWrite(body);
  if (!input) {
    return Response.json(
      { error: { code: "validation", reason: "malformed" } },
      { status: 400 },
    );
  }
  const result = updateBooking(id, input);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: statusFor(result.error.code) });
  }
  return Response.json(result.value);
}

export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/bookings/[id]">,
) {
  const { id } = await ctx.params;
  const result = deleteBooking(id);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: statusFor(result.error.code) });
  }
  return Response.json(result.value);
}
