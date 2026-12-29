import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import type { Duplex } from "node:stream";
import { connect } from "node:tls";

export type Mail = { to: string; subject: string; text: string; html: string; from: string; replyTo?: string };
const b64 = (s: string) => Buffer.from(s).toString("base64"), lines = (s: string) => b64(s).replace(/.{76}/g, "$&\r\n"), word = (s: string) => `=?UTF-8?B?${b64(s)}?=`;

/** Every part is base64, so names and texts can never add a header or end the message early. */
export function message(m: Mail, user: string) {
  const cut = `b-${randomUUID()}`, part = (type: string, body: string) => `--${cut}\r\nContent-Type: ${type}; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${lines(body)}\r\n`;
  return [`From: ${word(m.from)} <${user}>`, `To: <${m.to}>`, ...(m.replyTo ? [`Reply-To: <${m.replyTo}>`] : []), `Subject: ${word(m.subject)}`, `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`, `Message-ID: <${randomUUID()}@${user.split("@")[1]}>`,
    "MIME-Version: 1.0", `Content-Type: multipart/alternative; boundary="${cut}"`, "", ""].join("\r\n") + part("text/plain", m.text) + part("text/html", m.html) + `--${cut}--`;
}
/** Hands one message to a mail server over an open connection. */
export async function deliver(socket: Duplex, m: Mail, user: string, password: string) {
  const input = createInterface({ input: socket })[Symbol.asyncIterator]();
  const broken = new Promise<never>((_, no) => { socket.once("error", no); socket.once("close", () => no(new Error("The mail server closed the connection."))); }); broken.catch(() => {});
  const say = async (text: string | null, want: number) => {
    if (text !== null) socket.write(`${text}\r\n`);
    for (;;) { const { value, done } = await Promise.race([input.next(), broken]); if (done) throw new Error("The mail server closed the connection."); if (/^\d{3}-/.test(value)) continue; if (Number(value.slice(0, 3)) !== want) throw new Error(`The mail server said: ${value.slice(0, 160)}`); return; }
  };
  try {
    if ([m.to, m.replyTo ?? "", user].some((x) => /[\s<>]/.test(x))) throw new Error("This is not an email address.");
    await say(null, 220); await say("EHLO royale", 250); await say(`AUTH PLAIN ${b64(`\0${user}\0${password}`)}`, 235);
    await say(`MAIL FROM:<${user}>`, 250); await say(`RCPT TO:<${m.to}>`, 250); await say("DATA", 354); await say(`${message(m, user)}\r\n.`, 250);
    socket.write("QUIT\r\n");
  } finally { socket.destroy(); }
}
/** The Gmail account that sends the order emails, or null until its two settings are filled in. */
export const mailbox = () => { const user = process.env.GMAIL_USER?.trim(), password = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, ""); return user && password ? { user, password } : null; };
export async function sendMail(m: Mail) {
  const box = mailbox(); if (!box) throw new Error("Email is not set up yet.");
  const socket = connect({ host: "smtp.gmail.com", port: 465, servername: "smtp.gmail.com" }); socket.setTimeout(15_000, () => socket.destroy(new Error("The mail server did not answer.")));
  await deliver(socket, m, box.user, box.password);
}
