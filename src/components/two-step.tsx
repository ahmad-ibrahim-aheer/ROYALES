import QRCode from "qrcode";
import { turnOffTwoStep, turnOnTwoStep } from "@/app/actions/auth";
import { newTotpSecret } from "@/lib/crypto";
import { ActionForm, Keep } from "./client";
export async function TwoStep({ on, email }: { on: boolean; email: string }) {
  const Current = <label className="field">Current password<input name="current" type="password" autoComplete="current-password" required /></label>;
  if (on) return <section className="stack"><h2>Two-step login</h2><p>On. You need a code from your app each time you log in.</p><ActionForm action={turnOffTwoStep} submit="Turn off" kind="btn line sm" confirm="Turn off two-step login? Your account will be protected by the password only.">{Current}</ActionForm></section>;
  const secret = newTotpSecret(), qr = await QRCode.toDataURL(`otpauth://totp/Royale:${encodeURIComponent(email)}?secret=${secret}&issuer=Royale`, { margin: 2, width: 180 });
  return <section className="stack"><h2>Two-step login</h2><p>Scan this with Google Authenticator or a similar app, then enter the code it shows.</p>
    <ActionForm action={turnOnTwoStep} submit="Turn on"><Keep>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={qr} alt="QR code for your authenticator app" width={180} height={180} /><p className="small muted" style={{ overflowWrap: "anywhere" }}>Cannot scan? Type this key: {secret}</p><input type="hidden" name="secret" value={secret} />
      <label className="field">Code from the app<input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required /></label>{Current}</Keep></ActionForm></section>;
}
