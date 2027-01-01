import { makeResetLink, removeAccount, setDisabled } from "@/app/actions/admin";
import { ActionForm } from "./client";
export const AccountActions = ({ id, name, disabled, remove }: { id: string; name: string; disabled: boolean; remove?: boolean }) => <div className="row" style={{ alignItems: "start" }}>
  <ActionForm action={makeResetLink} submit="Make password reset link" kind="btn line sm" className="stack"><input type="hidden" name="id" value={id} /></ActionForm>
  <ActionForm action={setDisabled} submit={disabled ? "Unblock" : "Block"} kind="btn line sm" className="stack" confirm={disabled ? undefined : `Block ${name}? They are logged out and cannot log in.`}><input type="hidden" name="id" value={id} /><input type="hidden" name="disabled" value={disabled ? "0" : "1"} /></ActionForm>
  {remove && <ActionForm action={removeAccount} submit="Remove" kind="btn line sm bad" className="stack" confirm={`Remove ${name} for good? Their login, cart and likes are deleted. Finished orders and reviews stay. This cannot be undone.`}><input type="hidden" name="id" value={id} /></ActionForm>}</div>;
