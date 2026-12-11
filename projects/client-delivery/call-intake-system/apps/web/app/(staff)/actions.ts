"use server";

import { markTaskDone } from "@intake/core/db";
import { revalidatePath } from "next/cache";
import { requireStaff } from "../../lib/session";
import { db } from "../db";

export async function markDone(form: FormData): Promise<void> {
  const staff = await requireStaff();
  const taskId = String(form.get("taskId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(taskId)) return;
  await markTaskDone(db(), taskId, staff.id);
  revalidatePath("/", "layout");
}
