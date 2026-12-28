import { makeResetLink, setDisabled } from "@/app/actions/admin";
import { ActionForm } from "./client";
export const AccountActions = ({ id, name, disabled }: { id: string; name: string; disabled: boolean }) => <div className="row" style={{ alignItems: "start" }}>
  <ActionForm action={makeResetLink} submit="Make password reset link" kind="btn line sm" className="stack"><input type="hidden" name="id" value={id} /></ActionForm>
  <ActionForm action={setDisabled} submit={disabled ? "Unblock" : "Block"} kind="btn line sm" className="stack" confirm={disabled ? undefined : `Block ${name}? They are logged out and cannot log in.`}><input type="hidden" name="id" value={id} /><input type="hidden" name="disabled" value={disabled ? "0" : "1"} /></ActionForm></div>;
