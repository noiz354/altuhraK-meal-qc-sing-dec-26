// Lazy 3D shim untuk F39 — disabled di CLOUD build.
// Opsi A (final): file docs/inspiration/kitchen-3d.js tidak di-copy ke image,
// dan import dinamisnya tetap tertulis di bundle (browser akan mencoba
// resolve path itu -> Uncaught TypeError). Shim ini HARUS no-op.
// Di dev lokal, file ada sehingga mount() bisa memuat manual bila perlu.
export async function mount(_root: HTMLElement) {
  return undefined;
}
