/* Takes the pictures of the masjid for phones from the 3D model. Run it after a change in src/scene/masjid.ts: node scripts/masjid-phone.mjs */
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { build } from "esbuild";
import sharp from "sharp";
import { TIMES } from "../src/scene/masjid-phone.ts";
const out = "public/looks/masjid", js = (await build({ stdin: { contents: 'import { startMasjid } from "./src/scene/masjid"; window.startMasjid = startMasjid;', resolveDir: "." }, bundle: true, write: false, format: "iife" })).outputFiles[0].text;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.75 });
await page.setContent('<body style="margin:0"><section><div style="width:390px;height:844px"><canvas></canvas></div></section>'); await page.addScriptTag({ content: js });
const shot = async (at, part) => Buffer.from((await page.evaluate(([at, part]) => { const old = document.querySelector("canvas"), c = document.createElement("canvas"); old.replaceWith(c); const stop = window.startMasjid(c, document.querySelector("section"), at, part), url = c.toDataURL("image/png"); stop(); return url; }, [at, part])).split(",")[1], "base64");
for (const [i, at] of TIMES.entries()) await sharp(await shot(at, "back")).webp({ quality: 62, effort: 6 }).toFile(`${out}/${i}.webp`);
const { data, info } = await sharp(await shot(0, "mask")).removeAlpha().extractChannel(0).raw().toBuffer({ resolveWithObject: true });
await sharp({ create: { width: info.width, height: info.height, channels: 3, background: "#000" } }).joinChannel(data, { raw: { width: info.width, height: info.height, channels: 1 } }).webp({ quality: 1, alphaQuality: 90, effort: 6 }).toFile(`${out}/outline.webp`);
await browser.close();
