"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
type Photo = { file: File; url: string };
const MOST = 8, ROOM = 3.6 * 1024 * 1024; // everything is sent in one go, and the server takes 4 MB

/** The shop shows photos up to 1200 pixels, so they are made that small before they are sent. */
async function shrink(file: File) {
  const im = await createImageBitmap(file), k = Math.min(1, 1200 / Math.max(im.width, im.height)), c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
  const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); im.close();
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.85)); if (!blob) throw new Error("photo");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}
/** Pictures of a new item, and which of them moves as silk. */
export function PhotoPicker() {
  const input = useRef<HTMLInputElement>(null), [photos, setPhotos] = useState<Photo[]>([]), [silk, setSilk] = useState<string>(), [note, setNote] = useState("");
  const list = useRef<Photo[]>([]), line = useRef(Promise.resolve()), waiting = useRef(0); // choices are worked through one after the other, so none is lost
  const keep = (now: Photo[]) => { const d = new DataTransfer(); for (const p of now) d.items.add(p.file); input.current!.files = d.files; list.current = now; setPhotos(now); };
  const add = (files: File[]) => {
    waiting.current++; input.current!.setCustomValidity("The pictures are being prepared. Try again in a moment.");
    line.current = line.current.then(async () => {
      const fresh: Photo[] = []; let said = "", size = list.current.reduce((n, p) => n + p.file.size, 0);
      for (const f of files) {
        if (list.current.length + fresh.length >= MOST) { said = `An item can have ${MOST} pictures.`; break; }
        try {
          const file = await shrink(f); size += file.size; if (size > ROOM) { said = "These pictures are too big to send together. Add the rest after you save the product."; break; }
          fresh.push({ file, url: URL.createObjectURL(file) });
        } catch { said = `${f.name} is not a JPG, PNG or WebP picture.`; }
      }
      if (!input.current) return; // the form was closed
      keep([...list.current, ...fresh]); setNote(said); if (!--waiting.current) input.current.setCustomValidity("");
    });
  };
  const remove = (p: Photo) => { URL.revokeObjectURL(p.url); keep(list.current.filter((x) => x !== p)); };
  const chosen = photos.find((p) => p.url === silk) ?? photos[0];
  return <div className="stack" style={{ gap: ".75rem" }}>
    <div className="field"><label htmlFor="f-images">Pictures</label><input ref={input} id="f-images" name="images" type="file" multiple accept="image/jpeg,image/png,image/webp" aria-describedby="f-images-h" onChange={(e) => add([...(e.target.files ?? [])])} />
      <small id="f-images-h">Up to {MOST}. The first one is the main picture. Then choose the picture that moves as silk.</small></div>
    {note && <p className="msg bad" role="alert">{note}</p>}
    {photos.length > 0 && <ul className="photos">{photos.map((p, i) => <li key={p.url}><span className="window"><img src={p.url} alt={`Picture ${i + 1}`} /></span>
      <label className="tick"><input type="radio" name="silk" value={i} checked={p === chosen} onChange={() => setSilk(p.url)} /> Silk view</label><button type="button" className="link bad" aria-label={`Remove picture ${i + 1}`} onClick={() => remove(p)}>Remove</button></li>)}</ul>}
  </div>;
}
