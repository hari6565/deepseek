import { existsSync, readFileSync } from 'node:fs'

const looksLikePath = (s: string): boolean => /^[A-Za-z]:[\\/]/.test(s) || s.startsWith('/')

/**
 * Turns whatever a chained caller hands uf_body_new into the `nodeTree` array.
 *
 * Accepted (first defined candidate wins):
 *  - the array itself, or a bare root node
 *  - a JSON string of either
 *  - the whole skeleton_maker / uf_skeleton_new result: { nodeTree: [...], filePath? }
 *  - an absolute file path (the "filePath" skeleton_maker_generate returns), as a plain
 *    string or wrapped as { filePath } / '{"filePath": "..."}' -- the file holds the tree
 *    or { nodeTree }.
 *
 * Passing a path matters: a model that re-types a 9KB+ tree as an argument routinely cuts
 * it off mid-way, which surfaces as "Expected ',' or ']' ... in JSON at position N".
 */
export function resolveNodeTreeInput(...candidates: unknown[]): unknown[] {
  let value = candidates.find((c) => c !== undefined && c !== null)
  if (value === undefined) {
    throw new Error(
      'uf_body_new: no node tree given. Pass the "filePath" returned by skeleton_maker_generate '
      + '(parameter "filePath"), or the "nodeTree" array itself.',
    )
  }

  for (let hops = 0; hops < 6; hops++) {
    if (typeof value === 'string') {
      const text = value.trim().replace(/^["']|["']$/g, '')
      if (looksLikePath(text)) {
        if (!existsSync(text)) throw new Error(`uf_body_new: file not found: ${text}`)
        value = parseJson(readFileSync(text, 'utf8'), `file ${text}`)
      } else {
        value = parseJson(text, 'the "nodeTree" argument')
      }
      continue
    }
    if (Array.isArray(value)) return value
    if (value && typeof value === 'object') {
      const obj = value as Record<string, unknown>
      if ('nodeTree' in obj) { value = obj.nodeTree; continue }
      if (typeof obj.filePath === 'string' && !('nodeId' in obj)) { value = obj.filePath; continue }
      if ('nodeId' in obj) return [obj]
    }
    break
  }
  throw new Error(
    'uf_body_new: could not find a node tree in the input. Expected an array with one root node, '
    + '{ "nodeTree": [...] }, or a "filePath" from skeleton_maker_generate.',
  )
}

function parseJson(text: string, what: string): unknown {
  try {
    return JSON.parse(text)
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : String(cause)
    throw new Error(
      `uf_body_new: ${what} is not valid JSON (${message}). A large tree re-typed as an argument is often `
      + 'cut off; pass the "filePath" returned by skeleton_maker_generate instead of the tree itself.',
    )
  }
}

const RUN_ID_FILE = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\.nodetree)?\.json$/i

/**
 * The run id carried by the input's file path (skeleton_maker names its file "<runId>.json"), so
 * uf_body_new can save its bundle under the same name. undefined when the input has no such path.
 */
export function runIdFromInput(...candidates: unknown[]): string | undefined {
  const fromPath = (p: string): string | undefined =>
    RUN_ID_FILE.exec(p.trim().replace(/^["']|["']$/g, '').split(/[\\/]/).pop() ?? '')?.[1]?.toLowerCase()
  for (const candidate of candidates) {
    let value: unknown = candidate
    for (let hops = 0; hops < 3 && value !== undefined && value !== null; hops++) {
      if (typeof value === 'string') {
        const direct = fromPath(value)
        if (direct) return direct
        try { value = JSON.parse(value) } catch { break }
      } else if (typeof value === 'object' && typeof (value as { filePath?: unknown }).filePath === 'string') {
        const id = fromPath((value as { filePath: string }).filePath)
        if (id) return id
        break
      } else break
    }
  }
  return undefined
}
