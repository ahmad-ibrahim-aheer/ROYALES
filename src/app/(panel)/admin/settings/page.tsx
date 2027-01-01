import { saveShopSettings, testMail } from "@/app/actions/admin";
import { ActionForm } from "@/components/client";
import { SecurityForms } from "@/components/security";
import { TwoStep } from "@/components/two-step";
import { Field, PolicyLinks } from "@/components/ui";
import { pageUser } from "@/lib/auth";
import { gatewayConfig } from "@/lib/jazzcash";
import { getSettings } from "@/lib/settings";
import { mailbox } from "@/lib/smtp";
export default async function Settings() {
  const me = await pageUser("admin"), s = await getSettings(), g = gatewayConfig(), box = mailbox();
  return <div className="stack-lg"><h1>Settings</h1><section className="box"><ActionForm action={saveShopSettings} submit="Save settings">
    <h2>Shop</h2><Field label="Announcement at the top of the shop" name="announcement" defaultValue={s.announcement} maxLength={140} hint="Leave empty to hide it." />
    <div className="two"><Field label="Delivery fee in rupees" name="shipping" type="number" min={0} defaultValue={s.shipping} required /><Field label="Free delivery from (rupees)" name="freeShippingOver" type="number" min={0} defaultValue={s.freeShippingOver} hint="0 means never free." required /><Field label="WhatsApp number" name="whatsapp" type="tel" defaultValue={s.whatsapp} hint="Opens from the green button. Leave empty to hide it." /><Field label="Contact mobile number" name="contactPhone" type="tel" defaultValue={s.contactPhone} /><Field label="Contact email" name="contactEmail" type="email" defaultValue={s.contactEmail} hint="An address with your own domain name looks best. Answers to order emails go here." /><Field label="Instagram name" name="instagram" defaultValue={s.instagram} hint="Shown at the bottom of the shop." /></div>
    <h2>Business and policies</h2><p className="muted">Used in the policy pages, the emails and the WhatsApp messages. Read your policies once and change what is not right for you.</p>
    <div className="two"><Field label="Business name" name="businessName" defaultValue={s.businessName} maxLength={60} required /><Field label="Business address" name="businessAddress" defaultValue={s.businessAddress} maxLength={200} /><Field label="Delivery time" name="deliveryTime" defaultValue={s.deliveryTime} maxLength={60} required /><Field label="Delivery time in Sargodha" name="localDeliveryTime" defaultValue={s.localDeliveryTime} maxLength={60} required /><Field label="Days to return an item" name="returnDays" type="number" min={0} max={90} defaultValue={s.returnDays} hint="0 means no returns for a change of mind." required /></div>
    <h2>Tailoring</h2><div className="two"><Field label="Tailoring price in rupees" name="stitching" type="number" min={0} defaultValue={s.stitching} hint="Fixed price to stitch one piece, for every size and tailor." required /><Field label="Tailors" name="tailors" defaultValue={s.tailors.replaceAll(",", ", ")} maxLength={600} placeholder="Master Aslam, Master Rafiq" hint="Put a comma between names. Leave empty to stop offering stitching." /></div>
    <h2>JazzCash</h2><p className="muted">Customers send money to this number. Until you add it, they are told not to send anything.</p>
    <div className="two"><Field label="JazzCash number" name="jazzcashNumber" type="tel" defaultValue={s.jazzcashNumber} placeholder="0300 1234567" /><Field label="Account name" name="jazzcashTitle" defaultValue={s.jazzcashTitle} hint="Shown so customers can check they have the right account." /></div>
    <h2>Bank transfer</h2><p className="muted">Customers can choose it as soon as there is an account number.</p>
    <div className="two"><Field label="Bank" name="bankName" defaultValue={s.bankName} maxLength={60} /><Field label="Name on the bank account" name="bankTitle" defaultValue={s.bankTitle} maxLength={80} /><Field label="Bank account number or IBAN" name="bankAccount" defaultValue={s.bankAccount} maxLength={40} /></div>
    <h2>Visitor counting</h2><div className="two"><Field label="Google Analytics ID" name="gaId" defaultValue={s.gaId} placeholder="G-AB12CD34EF" maxLength={20} hint="In Google Analytics, turn off page views from browser history events, or some pages count twice." /><Field label="Meta Pixel ID" name="pixelId" defaultValue={s.pixelId} inputMode="numeric" maxLength={20} hint="Leave empty to turn it off." /></div>
    <p className="small muted">JazzCash online (merchant account): {g ? `on, ${g.live ? "live" : "test mode"}` : "off. Add the merchant keys to the website settings to turn it on."}</p></ActionForm></section>
    <section className="box stack"><h2>Order emails</h2>{box ? <><p>Emails are sent from {box.user}.</p><ActionForm action={testMail} className="stack" submit="Send me a test email" kind="btn line sm" /></> : <p className="muted">Off. Add <strong>GMAIL_USER</strong> and <strong>GMAIL_APP_PASSWORD</strong> to the website settings to turn them on. The README explains how to get the app password from Google.</p>}</section>
    <div className="duo"><div className="box"><SecurityForms /></div><div className="box"><TwoStep on={!!me.totpSecret} email={me.email} /></div></div><PolicyLinks /></div>;
}
