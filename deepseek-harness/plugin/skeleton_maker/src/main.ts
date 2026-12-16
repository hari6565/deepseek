import { createHash, randomUUID } from "node:crypto"
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import type { Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { buildNodeTree } from './build.ts'
import { parseInput } from './input.ts'
import { appDirFromSource, loadScreen } from './resolve-input.ts'

export const name = 'skeleton_maker'
export const inject = ['tools']

// No model call: the humantoai result already names every control, and the node tree
// (ids, parents, labels, grid) is computed from it.
export interface Config {
  /** Base folder. Output goes to <application>/skeleton_maker/, the application folder being the one the humantoai file is in. */
  tempDir: string
}
export const Config: Schema<Config> = Schema.object({
  tempDir: Schema.string().default("D:/deepseekgitcode/deepseek-harness/plugin/_tempFiles_"),
})

/**
 * One id for a whole run (humantoai -> skeleton_maker -> uf_body_new): a UUID derived from the
 * node ids in the humantoai result, so every plugin names its saved file the same way without
 * passing anything extra. Same result in = same id out; humantoai and skeleton_maker both compute it.
 */
export function runIdFromNodeIds(ids: string[]): string {
  const bytes = createHash('sha1').update(ids.join('|')).digest().subarray(0, 16)
  bytes[6] = (bytes[6] & 0x0f) | 0x50
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const h = bytes.toString('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

export function apply(ctx: Context, config: Config) {
  ctx.tools.register(defineTool({
    name: 'skeleton_maker_generate',
    description:
      'Read the file humantoai_generate saved (pass its "filePath") and convert it into a '
      + 'full UI node tree { nodeTree: [ <Canvas root> ] } in the same format uf_skeleton_new_generate returns: '
      + 'real nodeIds/nodeParents, labels, nesting and grid placement. Pure transformation, no model call. '
      + 'The tree is written to a file and its "filePath" is returned: pass THAT PATH as "filePath" to '
      + 'uf_body_new_generate. Pass file paths between tools, never the JSON itself (re-typed JSON gets cut off).',
    parameters: {
      filePath: {
        type: 'string',
        description: 'PREFERRED. The "filePath" returned by humantoai_generate: the humantoai JSON is read from that file. '
          + 'Pass exactly that path string.',
      },
      screen: {
        type: 'json',
        description: 'Only if you have no filePath: the humantoai_generate result, passed as-is: '
          + '{ "nodeId":"root", "nodeType":"root", "nodeName":"root", "children": { "<group>": { "nodeId", "nodeType":"group", "nodeName", '
          + '"children":[ { "nodeId", "nodeType", "nodeLabel", "nodeName", "mapper":[], "events":{} }, ... ] } } }. '
          + 'The older form with "Email as a textinput type" strings is still accepted.',
      },
    },
    output: {
      schema: { type: 'json' },
      // Summary only: the full tree is in the result value and in the file. Printing it here
      // invites the caller to copy it by hand into the next tool, which is what breaks.
      render: (_args, value) => {
        const v = value as { nodeTree?: Array<{ children?: unknown[] }>, filePath?: string }
        const groups = v.nodeTree?.[0]?.children?.length ?? 0
        return [{
          type: 'text',
          text: `skeleton_maker output written to ${String(v.filePath)} (${String(groups)} top-level groups).\n\n`
            + `Next: call uf_body_new_generate with filePath = "${String(v.filePath)}" (the path string only; do not paste the tree).`,
        }]
      },
    },
    execute(args) {
      // Payload = the humantoai file (or the result by value). The output file reuses the input
      // file's uuid so humantoai/<uuid>.json -> skeleton_maker/<uuid>.json -> uf_body_new/<uuid>.json.
      const loaded = loadScreen(args.filePath, args.screen)
      const screen = parseInput(loaded.screen)
      const result = buildNodeTree(screen)
      const ids = screen.groups.flatMap(g => [g.id, ...g.items.map(it => it.id)])
      const runId = loaded.runId
        ?? (ids.every((id): id is string => typeof id === 'string') ? runIdFromNodeIds(ids) : randomUUID())
      // Same application folder as the humantoai file this was read from.
      const dir = join(appDirFromSource(loaded.source, 'humantoai') ?? join(config.tempDir, 'untitled'), 'skeleton_maker')
      mkdirSync(dir, { recursive: true })
      const filePath = join(dir, `${runId}.json`)
      writeFileSync(filePath, JSON.stringify(result, null, 2))
      return { ...result, filePath }
    },
  }))
}
