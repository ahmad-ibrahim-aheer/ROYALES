import Link from "next/link";
import { redirect } from "next/navigation";
import { panelLogin } from "@/app/actions/auth";
import { ActionForm } from "@/components/client";
import { Logo } from "@/components/logo";
import { Field } from "@/components/ui";
import { canUse, getUser, homeFor } from "@/lib/auth";
export const metadata = { title: "Team login", robots: { index: false } };
export default async function StaffLogin({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const user = await getUser();
  if (user && canUse(user.role, "staff")) redirect(homeFor(user.role));
  return <div className="auth"><Logo height={26} /><h1>Team login</h1>{(await searchParams).reset && <p className="msg">Your new password is saved. Log in with it now.</p>}
    <ActionForm action={panelLogin} submit="Log in" codeField><Field label="Email" name="email" type="email" autoComplete="username" required /><Field label="Password" name="password" type="password" autoComplete="current-password" required /></ActionForm>
    <p className="small muted">For admins and blog staff. Customers log in <Link href="/login">here</Link>.</p></div>;
}
