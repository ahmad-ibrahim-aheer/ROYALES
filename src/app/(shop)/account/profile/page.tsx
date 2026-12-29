import { saveProfile } from "@/app/actions/auth";
import { ActionForm } from "@/components/client";
import { SecurityForms } from "@/components/security";
import { CityField, Field, PolicyLinks } from "@/components/ui";
import { pageUser } from "@/lib/auth";
export default async function Profile() {
  const u = await pageUser("customer", "/account/profile");
  return <div className="stack-lg"><h1>Profile</h1><div className="duo"><section className="stack"><h2>Your details</h2><ActionForm action={saveProfile} submit="Save"><Field label="Name" name="name" defaultValue={u.name} required /><Field label="Mobile number" name="phone" type="tel" defaultValue={u.phone} required /><CityField value={u.city} /><Field label="Address" name="address" defaultValue={u.address} /></ActionForm></section><SecurityForms /></div><PolicyLinks /></div>;
}
