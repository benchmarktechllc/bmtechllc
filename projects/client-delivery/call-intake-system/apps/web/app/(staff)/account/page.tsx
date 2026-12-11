import { Card, CardContent, CardHeader, CardTitle } from "../../../components/ui/card";
import { requireStaff } from "../../../lib/session";
import { ChangePasswordForm } from "./change-password-form";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const staff = await requireStaff();
  return (
    <Card className="max-w-md">
      <CardHeader className="flex-col items-start gap-1">
        <CardTitle>Change password</CardTitle>
        <p className="text-sm text-zinc-500">Signed in as {staff.email}</p>
      </CardHeader>
      <CardContent>
        <ChangePasswordForm />
      </CardContent>
    </Card>
  );
}
