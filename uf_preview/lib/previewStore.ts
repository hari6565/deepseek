// In-memory previews pushed by the deepseek-harness uf_preview_new plugin, keyed by preview id.
// Kept on globalThis so the API route and the page layout read the same store (and it survives hot reload).
// Not durable: the plugin pushes everything back from its saved files after this app restarts.
type PreviewStore = { code: Record<string, string>; title: Record<string, string> }

const holder = globalThis as typeof globalThis & { __previewStore?: PreviewStore }

export const previewStore: PreviewStore = (holder.__previewStore ??= { code: {}, title: {} })
