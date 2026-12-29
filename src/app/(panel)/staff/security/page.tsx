import { SecurityForms } from "@/components/security";
import { TwoStep } from "@/components/two-step";
import { PolicyLinks } from "@/components/ui";
import { pageUser } from "@/lib/auth";
export default async function Security() { const me = await pageUser("staff"); return <div className="stack-lg"><h1>Password and login</h1><div className="duo"><div className="box"><SecurityForms /></div><div className="box"><TwoStep on={!!me.totpSecret} email={me.email} /></div></div><PolicyLinks /></div>; }
