import { resetPassword } from "@/app/actions/auth";
import { ActionForm } from "@/components/client";
import { Field } from "@/components/ui";
export const metadata = { title: "Set a new password", robots: { index: false }, referrer: "no-referrer" as const };
export default async function Reset({ params }: { params: Promise<{ token: string }> }) {
  return <div className="auth"><h1>Set a new password</h1>
    <ActionForm action={resetPassword} submit="Save password"><input type="hidden" name="token" value={(await params).token} />
      <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={10} hint="At least 10 characters." required /></ActionForm></div>;
}
