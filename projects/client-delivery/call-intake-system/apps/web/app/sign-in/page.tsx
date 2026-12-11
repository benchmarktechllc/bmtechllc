import { firm } from "@intake/core/firm";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { safeNext } from "../../lib/public-paths";
import { getStaff } from "../../lib/session";
import { SignInForm } from "./sign-in-form";

export const dynamic = "force-dynamic";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const target = safeNext(typeof next === "string" ? next : null);
  if (await getStaff()) redirect(target);
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="flex-col items-start gap-1">
          <CardTitle className="text-lg">{firm.firmName} intake</CardTitle>
          <p className="text-sm text-zinc-500">Staff sign-in</p>
        </CardHeader>
        <CardContent>
          <SignInForm next={target} />
        </CardContent>
      </Card>
    </main>
  );
}
