import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getAuth } from "./auth";

/** The signed-in staff member, checked against the session table. */
export const getStaff = cache(async () => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

/** Every staff page and action calls this; signed-out requests go to sign-in. */
export async function requireStaff() {
  const staff = await getStaff();
  if (!staff) redirect("/sign-in");
  return staff;
}
