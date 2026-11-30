import { NextResponse, type NextRequest } from "next/server";
import { getAvailability } from "@/data/availability";
import { generateSlots, parseAvailabilityQuery } from "@/lib/slots";
import type { AvailabilityResponse } from "@/lib/types";

const HEADERS = { "Cache-Control": "no-store" };

function error(status: number, message: string) {
  return NextResponse.json(
    { simulated: true, error: message },
    { status, headers: HEADERS },
  );
}

export async function GET(request: NextRequest) {
  const q = parseAvailabilityQuery(request.nextUrl.searchParams);
  if (!q.ok) return error(q.status, q.error);
  const av = getAvailability(q.site);
  if (!av) return error(404, "No availability is configured for this site.");
  const body: AvailabilityResponse = {
    simulated: true,
    site: q.site,
    timezone: av.timezone,
    slotMinutes: av.slotMinutes,
    from: q.from,
    days: q.days,
    slots: generateSlots(av, q.from, q.days),
  };
  return NextResponse.json(body, { headers: HEADERS });
}
