import { getCallDetail } from "@intake/core/db";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Badge } from "../../../../components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../../../components/ui/card";
import {
  formatDate,
  formatTime,
  label,
  OUTCOME_TONE,
  TASK_LABEL,
  URGENCY_TONE,
} from "../../../../lib/format";
import { requireStaff } from "../../../../lib/session";
import { db } from "../../../db";
import { AutoRefresh } from "../../auto-refresh";
import { MarkDoneButton } from "../../mark-done-button";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function Field({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-2 py-1">
      <dt className="text-zinc-500">{name}</dt>
      <dd>{children ?? "—"}</dd>
    </div>
  );
}

export default async function CallDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const detail = await getCallDetail(db(), id);
  if (!detail) notFound();
  const { call, lead, summary, consultation, callback, tasks, turns } = detail;
  const callerName = lead?.name ?? call.statedName;

  return (
    <div className="space-y-4">
      <AutoRefresh />
      <div className="flex flex-wrap items-baseline gap-3">
        <Link href="/" className="text-sm text-sky-700 hover:underline">
          ← Work queue
        </Link>
        <h1 className="text-xl font-semibold">
          {callerName ?? call.callerNumber ?? "Unknown caller"}
        </h1>
        {call.outcome && <Badge tone={OUTCOME_TONE[call.outcome]}>{label(call.outcome)}</Badge>}
        {summary?.urgency && (
          <Badge tone={URGENCY_TONE[summary.urgency]}>{label(summary.urgency)} urgency</Badge>
        )}
        <span className="text-sm text-zinc-500">
          {formatTime(call.startedAt)}
          {call.endedAt ? ` – ${formatTime(call.endedAt)}` : " · in progress"}
        </span>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Summary</CardTitle>
          {summary?.partial && (
            <Badge tone="amber" title="Built from intake fields and tool records only">
              Partial
            </Badge>
          )}
        </CardHeader>
        <CardContent>
          {!summary || summary.status === "pending" ? (
            <p className="text-zinc-500">The summary is being written. This page updates itself.</p>
          ) : summary.status === "failed" ? (
            <p className="text-zinc-500">The summary could not be written. Read the call below.</p>
          ) : (
            <dl>
              <Field name="Need">{summary.need}</Field>
              <Field name="Urgency">{label(summary.urgency)}</Field>
              <Field name="Key facts">
                {summary.keyFacts.length ? (
                  <ul className="list-disc pl-4">
                    {summary.keyFacts.map((f, n) => (
                      <li key={n}>{f}</li>
                    ))}
                  </ul>
                ) : null}
              </Field>
              <Field name="Next step">{summary.nextStep}</Field>
            </dl>
          )}
          {summary && summary.disagreements.length > 0 && (
            <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3">
              <p className="font-medium text-amber-900">
                The summary disagrees with the call record. The record was not changed.
              </p>
              <ul className="mt-1 space-y-1 text-amber-900">
                {summary.disagreements.map((d, n) => (
                  <li key={n}>
                    <span className="font-medium">{label(d.field)}</span>: stored “
                    {d.stored ?? "none"}”, summary suggests “{d.suggested}”. {d.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tasks</CardTitle>
        </CardHeader>
        <CardContent>
          {tasks.length === 0 ? (
            <p className="text-zinc-500">No tasks for this call.</p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {tasks.map((t) => (
                <li key={t.id} className="flex items-start gap-3 py-2">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {t.urgent && <Badge tone="red">Urgent</Badge>}
                      <span className="font-medium">{TASK_LABEL[t.type] ?? t.type}</span>
                      {t.status === "done" ? <Badge tone="green">Done</Badge> : <Badge>Open</Badge>}
                    </div>
                    {t.note && <p className="mt-1 text-zinc-700">{t.note}</p>}
                    {t.status === "done" && (
                      <p className="mt-1 text-xs text-zinc-500">
                        Done by {t.doneBy ?? "unknown"}
                        {t.doneAt ? ` at ${formatTime(t.doneAt)}` : ""}
                      </p>
                    )}
                  </div>
                  {t.status === "open" && <MarkDoneButton taskId={t.id} />}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Caller</CardTitle>
          </CardHeader>
          <CardContent>
            <dl>
              <Field name="Name">{callerName}</Field>
              <Field name="Phone">{lead?.phone ?? call.statedPhone ?? call.callerNumber}</Field>
              <Field name="Email">{lead?.email ?? call.statedEmail}</Field>
              <Field name="Caller ID">{call.callerNumber ?? "blocked"}</Field>
              <Field name="Practice area">{label(call.practiceArea)}</Field>
              <Field name="Matter">{call.matterDescription}</Field>
              {lead &&
                (call.statedName !== lead.name ||
                  (call.statedPhone && call.statedPhone !== lead.phone) ||
                  (call.statedEmail && call.statedEmail !== lead.email)) && (
                  <p className="mt-2 text-xs text-amber-800">
                    This call gave different details from the saved lead: name “
                    {call.statedName ?? "—"}”, phone {call.statedPhone ?? "—"}, email{" "}
                    {call.statedEmail ?? "—"}.
                  </p>
                )}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              {consultation ? "Consultation" : callback ? "Callback" : "Booking"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {consultation ? (
              <dl>
                <Field name="Time">
                  {formatTime(consultation.startsAt)} – {formatTime(consultation.endsAt)}
                </Field>
                <Field name="Attorney">#{consultation.attorney}</Field>
              </dl>
            ) : callback ? (
              <dl>
                <Field name="Day">{formatDate(callback.preferredDate)}</Field>
                <Field name="Window">{label(callback.window)}</Field>
                <Field name="Who calls">{label(callback.targetRole)}</Field>
              </dl>
            ) : (
              <p className="text-zinc-500">No consultation or callback on this call.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Transcript</CardTitle>
        </CardHeader>
        <CardContent>
          {turns === null ? (
            <p className="text-zinc-500">
              Transcript not saved: the caller objected to transcription.
            </p>
          ) : turns.length === 0 ? (
            <p className="text-zinc-500">No transcript stored for this call.</p>
          ) : (
            <ol className="space-y-2">
              {turns.map((t) => (
                <li key={t.seq} className="grid grid-cols-[6rem_1fr] gap-3">
                  <span
                    className={`text-xs font-medium uppercase ${t.speaker === "caller" ? "text-sky-700" : "text-zinc-500"}`}
                  >
                    {t.speaker === "caller" ? "Caller" : "Receptionist"}
                  </span>
                  <p className="whitespace-pre-wrap">{t.text}</p>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
