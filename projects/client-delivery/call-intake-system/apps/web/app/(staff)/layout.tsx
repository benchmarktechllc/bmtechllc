import { firm } from "@intake/core/firm";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "../../components/ui/button";
import { requireStaff } from "../../lib/session";
import { signOut } from "../sign-in/actions";

export default async function StaffLayout({ children }: { children: ReactNode }) {
  const staff = await requireStaff();
  return (
    <div className="min-h-screen">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
          <span className="font-semibold">{firm.firmName} intake</span>
          <nav className="flex gap-4 text-sm">
            <Link href="/" className="text-zinc-600 hover:text-zinc-900">
              Work queue
            </Link>
            <Link href="/calls" className="text-zinc-600 hover:text-zinc-900">
              Calls
            </Link>
            <Link href="/account" className="text-zinc-600 hover:text-zinc-900">
              Account
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-zinc-500">{staff.name}</span>
            <form action={signOut}>
              <Button type="submit" variant="ghost" size="sm">
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
