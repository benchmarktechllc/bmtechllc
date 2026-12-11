import { listOpenTasks } from "@intake/core/db";
import Link from "next/link";
import { Badge } from "../../components/ui/badge";
import { Card } from "../../components/ui/card";
import { formatTime, label, TASK_LABEL, URGENCY_TONE } from "../../lib/format";
import { requireStaff } from "../../lib/session";
import { db } from "../db";
import { AutoRefresh } from "./auto-refresh";
import { MarkDoneButton } from "./mark-done-button";

export const dynamic = "force-dynamic";

/** The landing page: open tasks, urgent first, then by due time. */
export default async function WorkQueue() {
  await requireStaff();
  const items = await listOpenTasks(db());
  return (
    <>
      <AutoRefresh />
      <div className="mb-4 flex items-baseline justify-between">
        <h1 className="text-xl font-semibold">Work queue</h1>
        <p className="text-xs text-zinc-500">
          {items.length} open · updates every 5 s · times in firm time
        </p>
      </div>
      {items.length === 0 ? (
        <Card className="p-8 text-center text-sm text-zinc-500">Nothing open. All done.</Card>
      ) : (
        <Card>
          <ul className="divide-y divide-zinc-100">
            {items.map((i) => (
              <li
                key={i.taskId}
                className={`flex items-start gap-4 px-5 py-3 ${i.urgent ? "bg-red-50/60" : ""}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {i.urgent && <Badge tone="red">Urgent</Badge>}
                    <span className="text-sm font-medium">{TASK_LABEL[i.type] ?? i.type}</span>
                    <Link
                      href={`/calls/${i.callId}`}
                      className="text-sm font-medium text-sky-700 hover:underline"
                    >
                      {i.callerName ?? i.callerPhone ?? "Unknown caller"}
                    </Link>
                    {i.practiceArea && <Badge>{label(i.practiceArea)}</Badge>}
                    {i.urgency && (
                      <Badge tone={URGENCY_TONE[i.urgency]}>{label(i.urgency)} urgency</Badge>
                    )}
                  </div>
                  {i.note && <p className="mt-1 text-sm text-zinc-700">{i.note}</p>}
                  <p className="mt-1 text-xs text-zinc-500">
                    Due {formatTime(i.dueAt)} · call {formatTime(i.callStartedAt)}
                  </p>
                </div>
                <MarkDoneButton taskId={i.taskId} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
