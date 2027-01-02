import { saveProduct } from "@/app/actions/admin";
import type { categories, products } from "@/db";
import { getSettings } from "@/lib/settings";
import { ActionForm } from "./client";
import { ColourRows } from "./colour-rows";
import { PhotoPicker } from "./photo-picker";
import { Field } from "./ui";
export const ProductForm = async ({ p, cats }: { p?: typeof products.$inferSelect; cats: (typeof categories.$inferSelect)[] }) => { const { tailoring } = await getSettings(); return (
  <ActionForm action={saveProduct} submit={p ? "Save product" : "Add product"}>
    {p && <input type="hidden" name="id" value={p.id} />}
    <Field label="Name" name="name" defaultValue={p?.name} maxLength={100} required />
    <Field label="Description" name="description" as="textarea" defaultValue={p?.description} />
    <div className="two"><Field label="Price in rupees" name="price" type="number" min={1} defaultValue={p?.price} required /><Field label="Stock" name="stock" type="number" min={0} defaultValue={p?.stock ?? 0} required />
      <div className="field"><label htmlFor="f-cat">Category</label><select id="f-cat" name="categoryId" defaultValue={p?.categoryId ?? ""} required>{!p && <option value="" disabled>Choose a category</option>}{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div></div>
    <label className="tick"><input type="checkbox" name="preorder" defaultChecked={p?.preorder} /> Take pre-orders when it runs out</label>
    <ColourRows value={p?.colours ?? ""} />
    <Field label="Materials" name="materials" defaultValue={p?.materials.replaceAll(",", ", ")} placeholder="Cotton, Lawn, Linen" maxLength={400} hint="Put a comma between materials. All of them have the same price, so add a separate product for a material that costs more." />
    <label className="tick"><input type="checkbox" name="stitch" defaultChecked={p ? p.stitch : true} /> This is unstitched cloth{tailoring && " that our tailors can stitch"}</label>
    <Field label="Sizes" name="sizes" defaultValue={p?.sizes.replaceAll(",", ", ")} placeholder="S, M, L, XL" maxLength={200} hint={`Put a comma between sizes. ${tailoring ? "For cloth, these are the sizes a tailor can stitch." : "Not shown for unstitched cloth while stitching is off."} Leave empty for items without sizes.`} />
    {p ? <Field label={p.imageId || p.art ? "Change picture" : "Picture"} name="image" type="file" accept="image/jpeg,image/png,image/webp" hint="JPG, PNG or WebP, up to 3.5 MB." /> : <PhotoPicker />}
    <label className="tick"><input type="checkbox" name="featured" defaultChecked={p?.featured} /> Show at the top of the home page</label>
    <label className="tick"><input type="checkbox" name="hidden" defaultChecked={p?.hidden} /> Hide from the shop</label>
  </ActionForm>
); };
