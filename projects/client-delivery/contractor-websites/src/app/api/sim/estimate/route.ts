import { NextResponse, type NextRequest } from "next/server";
import { estimateRates } from "@/data/marrow";
import { calculateEstimate, parseEstimateInput } from "@/lib/estimate";
import type { EstimateResponse } from "@/lib/types";

const HEADERS = { "Cache-Control": "no-store" };

function error(status: number, message: string) {
  return NextResponse.json(
    { simulated: true, error: message },
    { status, headers: HEADERS },
  );
}

export async function POST(request: NextRequest) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return error(400, "Request body must be valid JSON.");
  }
  const parsed = parseEstimateInput(raw, estimateRates);
  if (!parsed.ok) return error(parsed.status, parsed.error);
  const body: EstimateResponse = {
    simulated: true,
    ...calculateEstimate(parsed.input, estimateRates),
  };
  return NextResponse.json(body, { headers: HEADERS });
}
