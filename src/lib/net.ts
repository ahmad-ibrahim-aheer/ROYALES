/** True with data saver on, or on a very slow connection. The masjid stays a picture then and the opening animation is left out. */
export function slowNet() {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c?.saveData || /2g/.test(c?.effectiveType ?? "");
}
