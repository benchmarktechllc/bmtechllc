import { listCalls } from "@intake/core/db";
import Link from "next/link";
import { Badge } from "../../../components/ui/badge";
import { Card } from "../../../components/ui/card";
import { formatTime, label, OUTCOME_TONE, URGENCY_TONE } from "../../../lib/format";
import { requireStaff } from "../../../lib/session";
import { db } from "../../db";
import { AutoRefresh } from "../auto-refresh";

export const dynamic = "force-dynamic";

/** All calls, newest first. */
export default async function CallsList() {
  await requireStaff();
  const calls = await listCalls(db());
  return (
    <>
      <AutoRefresh />
      <h1 className="mb-4 text-xl font-semibold">Calls</h1>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-200 text-left text-xs text-zinc-500">
            <tr>
              <th className="px-5 py-2 font-medium">Started</th>
              <th className="px-3 py-2 font-medium">Caller</th>
              <th className="px-3 py-2 font-medium">Practice area</th>
              <th className="px-3 py-2 font-medium">Outcome</th>
              <th className="px-3 py-2 font-medium">Urgency</th>
              <th className="px-5 py-2 text-right font-medium">Open tasks</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {calls.map((c) => (
              <tr key={c.callId} className="hover:bg-zinc-50">
                <td className="px-5 py-2 whitespace-nowrap">
                  <Link href={`/calls/${c.callId}`} className="text-sky-700 hover:underline">
                    {formatTime(c.startedAt)}
                  </Link>
                </td>
                <td className="px-3 py-2">{c.callerName ?? c.callerPhone ?? "Unknown caller"}</td>
                <td className="px-3 py-2">{label(c.practiceArea)}</td>
                <td className="px-3 py-2">
                  {c.outcome ? (
                    <Badge tone={OUTCOME_TONE[c.outcome]}>{label(c.outcome)}</Badge>
                  ) : (
                    <span className="text-zinc-400">{c.endedAt ? "—" : "In progress"}</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  {c.urgency ? (
                    <Badge tone={URGENCY_TONE[c.urgency]}>{label(c.urgency)}</Badge>
                  ) : (
                    <span className="text-zinc-400">—</span>
                  )}
                </td>
                <td className="px-5 py-2 text-right">{c.openTasks || ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {calls.length === 0 && (
          <p className="p-8 text-center text-sm text-zinc-500">No calls yet.</p>
        )}
      </Card>
    </>
  );
}
