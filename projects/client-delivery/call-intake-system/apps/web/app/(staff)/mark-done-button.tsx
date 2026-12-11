"use client";

import { useFormStatus } from "react-dom";
import { Button } from "../../components/ui/button";
import { markDone } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="outline" size="sm" disabled={pending}>
      {pending ? "Saving…" : "Mark done"}
    </Button>
  );
}

export function MarkDoneButton({ taskId }: { taskId: string }) {
  return (
    <form action={markDone}>
      <input type="hidden" name="taskId" value={taskId} />
      <Submit />
    </form>
  );
}
