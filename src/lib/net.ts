/** True with data saver on, or when this page itself took long to arrive. The 3D scene and the opening animation are left out then.
 * The speed a browser reports is only a guess on the first page, so the real time is used. */
export function slowNet() {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection, [n] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return !!c?.saveData || (c?.effectiveType ?? "4g") !== "4g" || (!!n && (n.loadEventStart || performance.now()) - n.responseStart > 1500);
}
