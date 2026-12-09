import { countCalls } from "@intake/core/db";
import { firm } from "@intake/core/firm";
import { db } from "./db";

export const dynamic = "force-dynamic";

/** Slice 1 placeholder. The work queue replaces it in Slice 9. */
export default async function Home() {
  const calls = await countCalls(db());
  return (
    <main>
      <h1>{firm.firmName} intake</h1>
      <p>Calls recorded: {calls}</p>
    </main>
  );
}
