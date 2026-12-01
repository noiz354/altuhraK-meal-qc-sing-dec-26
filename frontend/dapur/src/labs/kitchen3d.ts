// Lazy 3D shim untuk F39 — modul berat tidak dimuat sebelum Labs dibuka.
// Inspirasi: docs/inspiration/kitchen-3d.js (three.js vendored, export function mount).
export async function mount(root: HTMLElement) {
  // @ts-expect-error - path literal untuk bundler; file ada di docs/inspiration/
  const m = await import("../../../../docs/inspiration/kitchen-3d.js");
  return m.mount(root);
}
