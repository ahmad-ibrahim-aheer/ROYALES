import { colourList } from "./format";
/** The colour groups a visitor can filter by, each with the dot that stands for it. */
export const groups = { Black: "#1b1b1d", White: "#f2efe8", Grey: "#8d8d8b", Beige: "#d8c6a4", Brown: "#8a5f3a", Red: "#a3202f", Orange: "#d9742b", Yellow: "#d9a53a", Green: "#2f6b4a", Blue: "#2f5b93", Purple: "#6a4591", Pink: "#d98aa4" };
export type Group = keyof typeof groups;
/** Which group a dye belongs to, from its hue, strength and lightness. */
export function groupOf(hex: string): Group {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !d ? 0 : 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
  if (l < 0.13) return "Black"; if (l > 0.88) return "White"; if (s < 0.12) return l < 0.17 ? "Black" : "Grey";
  if (h < 15 || h >= 345) return l > 0.7 ? "Pink" : "Red";
  if (h < 60) return l > 0.7 && s < 0.7 ? "Beige" : l < 0.35 || s < 0.5 ? "Brown" : h < 36 ? "Orange" : "Yellow";
  return h < 170 ? "Green" : h < 255 ? "Blue" : h < 300 ? "Purple" : "Pink";
}
/** The colours on sale that fit a typed word: "blue" finds every blue, "nav" finds Navy. */
export const matching = (word: string, sold: { name: string; hex: string }[]) => {
  const w = word.toLowerCase().replace("gray", "grey").trim();
  return sold.filter((c) => c.name.toLowerCase().includes(w) || groupOf(c.hex).toLowerCase() === w);
};
/** Colours that fit come first, so that the card of an item shows the colour somebody looked for. */
export const inFront = (colours: string, names: string[]) => { const all = colourList(colours), fits = (c: { name: string }) => names.includes(c.name); return [...all.filter(fits), ...all.filter((c) => !fits(c))].map((c) => `${c.name} ${c.hex}`).join(","); };
