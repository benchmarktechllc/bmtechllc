import { getAuth } from "../../../../lib/auth";
import { withSignInRateLimit } from "../../../../lib/auth-rate-limit";

export const dynamic = "force-dynamic";

export const GET = (request: Request) => getAuth().handler(request);
export const POST = (request: Request) =>
  withSignInRateLimit(request, (req) => getAuth().handler(req));
