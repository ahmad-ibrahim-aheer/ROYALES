import { redirect } from "next/navigation";
import { signUp } from "@/app/actions/auth";
import { ActionForm } from "@/components/client";
import { CityField, Field } from "@/components/ui";
import { getUser, safeNext } from "@/lib/auth";
export const metadata = { title: "Create an account", robots: { index: false } };
export default async function SignUp({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, "/account");
  if (await getUser()) redirect("/account");
  return <div className="auth">
    <h1 className="sr">Create an account</h1>
    <ActionForm action={signUp} submit="Create account"><input type="hidden" name="next" value={next} />
      <div className="two"><Field label="Name" name="name" autoComplete="name" required maxLength={80} /><Field label="Email" name="email" type="email" autoComplete="email" required /></div>
      <div className="two"><Field label="Mobile number" name="phone" type="tel" autoComplete="tel" placeholder="0300 1234567" required /><CityField /></div>
      <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={10} hint="At least 10 characters." required /></ActionForm>
  </div>;
}
