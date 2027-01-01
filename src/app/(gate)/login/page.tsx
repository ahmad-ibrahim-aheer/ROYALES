import { redirect } from "next/navigation";
import { logIn } from "@/app/actions/auth";
import { ActionForm } from "@/components/client";
import { Field } from "@/components/ui";
import { getUser, homeFor, safeNext } from "@/lib/auth";
export const metadata = { title: "Log in", robots: { index: false } };
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const q = await searchParams, next = safeNext(q.next, "/account"), user = await getUser();
  if (user) redirect(user.role === "customer" ? next : homeFor(user.role));
  return <div className="auth">
    <h1 className="sr">Log in</h1>{next === "/checkout" && <p className="msg">Log in or create an account to confirm your order. Your cart is kept.</p>}{q.reset && <p className="msg">Your new password is saved. Log in with it now.</p>}
    <ActionForm action={logIn} submit="Log in" codeField><input type="hidden" name="next" value={next} />
      <Field label="Email" name="email" type="email" autoComplete="email" required /><Field label="Password" name="password" type="password" autoComplete="current-password" required /></ActionForm>
    <p className="small muted">Forgot your password? Contact the shop and we will send you a link to set a new one.</p>
  </div>;
}
