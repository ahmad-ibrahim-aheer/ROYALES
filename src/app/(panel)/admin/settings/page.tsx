import { saveShopSettings } from "@/app/actions/admin";
import { ActionForm } from "@/components/client";
import { SecurityForms } from "@/components/security";
import { TwoStep } from "@/components/two-step";
import { Field } from "@/components/ui";
import { pageUser } from "@/lib/auth";
import { gatewayConfig } from "@/lib/jazzcash";
import { getSettings } from "@/lib/settings";
export default async function Settings() {
  const me = await pageUser("admin"), s = await getSettings(), g = gatewayConfig();
  return <div className="stack-lg"><h1>Settings</h1><section className="box"><ActionForm action={saveShopSettings} submit="Save settings">
    <h2>Shop</h2><Field label="Announcement at the top of the shop" name="announcement" defaultValue={s.announcement} maxLength={140} hint="Leave empty to hide it." />
    <div className="two"><Field label="Delivery fee in rupees" name="shipping" type="number" min={0} defaultValue={s.shipping} required /><Field label="Free delivery from (rupees)" name="freeShippingOver" type="number" min={0} defaultValue={s.freeShippingOver} hint="0 means never free." required /><Field label="WhatsApp number" name="whatsapp" type="tel" defaultValue={s.whatsapp} hint="Opens from the green button. Leave empty to hide it." /><Field label="Contact mobile number" name="contactPhone" type="tel" defaultValue={s.contactPhone} /><Field label="Contact email" name="contactEmail" type="email" defaultValue={s.contactEmail} /><Field label="Instagram name" name="instagram" defaultValue={s.instagram} hint="Shown at the bottom of the shop." /></div>
    <h2>Tailoring</h2><div className="two"><Field label="Tailoring price in rupees" name="stitching" type="number" min={0} defaultValue={s.stitching} hint="Fixed price to stitch one piece, for every size and tailor." required /><Field label="Tailors" name="tailors" defaultValue={s.tailors.replaceAll(",", ", ")} maxLength={600} placeholder="Master Aslam, Master Rafiq" hint="Put a comma between names. Leave empty to stop offering stitching." /></div>
    <h2>JazzCash</h2><p className="muted">Customers send money to this number. Until you add it, they are told not to send anything.</p>
    <div className="two"><Field label="JazzCash number" name="jazzcashNumber" type="tel" defaultValue={s.jazzcashNumber} placeholder="0300 1234567" /><Field label="Account name" name="jazzcashTitle" defaultValue={s.jazzcashTitle} hint="Shown so customers can check they have the right account." /></div>
    <p className="small muted">JazzCash online (merchant account): {g ? `on, ${g.live ? "live" : "test mode"}` : "off. Add the merchant keys to the website settings to turn it on."}</p></ActionForm></section>
    <div className="duo"><div className="box"><SecurityForms /></div><div className="box"><TwoStep on={!!me.totpSecret} email={me.email} /></div></div></div>;
}
