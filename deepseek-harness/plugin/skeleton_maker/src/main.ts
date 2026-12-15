import { randomUUID } from "node:crypto"
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import type { Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { buildNodeTree } from './build.ts'
import { parseInput } from './input.ts'

export const name = 'skeleton_maker'
export const inject = ['tools']

// No model call: the humantoai result already names every control, and the node tree
// (ids, parents, labels, grid) is computed from it.
export interface Config {
  /** Where each generated node tree is written, so the next tool can be handed just the path. */
  tempDir: string
}
export const Config: Schema<Config> = Schema.object({
  tempDir: Schema.string().default("D:/deepseekgitcode/deepseek-harness/plugin/_tempFiles_"),
})

export function apply(ctx: Context, config: Config) {
  ctx.tools.register(defineTool({
    name: 'skeleton_maker_generate',
    description:
      'Convert the JSON result of humantoai_generate (a root with groups of "Name as a <type> type" entries) into a '
      + 'full UI node tree { nodeTree: [ <Canvas root> ] } in the same format uf_skeleton_new_generate returns: '
      + 'real nodeIds/nodeParents, labels, nesting and grid placement. Pure transformation, no model call. '
      + 'The tree is also written to a file and its "filePath" is returned: pass THAT PATH as "filePath" to '
      + 'uf_body_new_generate instead of re-typing the tree (long trees get cut off when re-typed).',
    parameters: {
      screen: {
        type: 'json',
        required: true,
        description: 'The humantoai_generate result, passed as-is: '
          + '{ "type":"root", "name":"root", "children": { "<group>": { "type":"group", "name":"<group>", "children":["Email as a textinput type", ...] } } }.',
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
          text: `Node tree written to ${String(v.filePath)} (${String(groups)} top-level groups).\n\n`
            + `Next: call uf_body_new_generate with filePath = "${String(v.filePath)}" (the path string only; do not paste the tree).`,
        }]
      },
    },
    execute(args) {
      const result = buildNodeTree(parseInput(args.screen as unknown))
      mkdirSync(config.tempDir, { recursive: true })
      const filePath = join(config.tempDir, `${randomUUID()}.nodetree.json`)
      writeFileSync(filePath, JSON.stringify(result, null, 2))
      return { ...result, filePath }
    },
  }))
}
