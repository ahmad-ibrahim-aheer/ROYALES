import { saveTailors } from "@/app/actions/admin";
import { ActionForm } from "@/components/client";
import { TailorRows } from "@/components/tailor-rows";
import { Field } from "@/components/ui";
import { pageUser } from "@/lib/auth";
import { savedTailors } from "@/lib/choice";
import { getSettings } from "@/lib/settings";
export default async function Tailors() {
  await pageUser("admin"); const s = await getSettings();
  return <div className="stack-lg"><h1>Tailors</h1><section className="box"><ActionForm action={saveTailors} submit="Save tailors">
    <label className="tick"><input type="checkbox" role="switch" name="tailoring" defaultChecked={!!s.tailoring} /> Offer stitching in the shop</label>
    <p className="muted">When it is off, customers can only buy the cloth, and the shop does not mention stitching or tailors. Your tailors stay saved here. Orders that are already placed do not change.</p>
    <Field label="Normal stitching price in rupees" name="stitching" type="number" min={0} defaultValue={s.stitching} hint="To stitch one piece in any size. Used for every tailor without an own price." required />
    <TailorRows value={savedTailors(s.tailors)} /></ActionForm></section></div>;
}
