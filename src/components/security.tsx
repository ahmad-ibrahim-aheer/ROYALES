import { changePassword, logOutOthers } from "@/app/actions/auth";
import { ActionForm } from "./client";
import { Field } from "./ui";
export const SecurityForms = () => <section className="stack"><h2>Password</h2>
  <ActionForm action={changePassword} submit="Change password" clear><Field label="Current password" name="current" type="password" autoComplete="current-password" required /><Field label="New password" name="password" type="password" autoComplete="new-password" minLength={10} hint="At least 10 characters." required /></ActionForm>
  <ActionForm action={logOutOthers} submit="Log out all other devices" kind="btn line sm" /></section>;
