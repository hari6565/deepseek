import type { Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { GenerateJsonRequest, InputNode } from './types.ts'
import { validateRequest } from './validate-input.ts'
import { randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { appDirFromSource, resolveNodeTreeInput, runIdFromPath, sourcePathFromInput } from './resolve-input.ts'
import { placeOf, serializedKey, versionDir } from '../../shared/storage.ts'
import { walkTree } from './builders/walk-tree.ts'
import { toVarName } from './builders/var-name.ts'
import { fillStaticOptions } from './builders/static-options.ts'
import { fitTextVariants } from './builders/text-variant.ts'
import { buildNdp } from './builders/ndp.builder.ts'
import { buildNds } from './builders/nds.builder.ts'
import { buildNdu } from './builders/ndu.builder.ts'
import { buildUfs } from './builders/ufs.builder.ts'
import { buildUo } from './builders/uo.builder.ts'
import { applyEvents } from './builders/events.ts'

export const name = 'uf_body_new'
export const inject = ['tools']

export interface Config {
  /** Tenant/environment codes for UO's "afk" key. Environment-specific: override per deployment. */
  afkClientCode: string
  afkCategoryCode: string
  afkGroupCode: string
  /** Base folder. Bundles go to uf_body_new/ beside the skeleton_maker file they were built from. */
  tempDir: string;
}

export const Config: Schema<Config> = Schema.object({
  afkClientCode: Schema.string().default('CT001'),
  afkCategoryCode: Schema.string().default('TGW01'),
  afkGroupCode: Schema.string().default('TGW004'),
  tempDir: Schema.string().default("D:/deepseekgitcode/deepseek-harness/plugin/_tempFiles_"),
})

export interface GenerateJsonResult {
  NDP: unknown
  NDS: unknown
  NDU: unknown
  UFS: unknown
  UO: unknown
}

/** Root keeps its empty name; every other node's name is made variable-like (see builders/var-name.ts). */
function normalizeNames(node: InputNode): void {
  for (const child of node.children ?? []) {
    child.nodeName = toVarName(child.nodeName, child.nodeType)
    normalizeNames(child)
  }
}

/**
 * The expanded-catalog counterpart to uf_body: derives the five downstream
 * artifacts from a uf_skeleton_new_generate skeleton. Unlike uf_body, the
 * input already carries real `grid` values on every node (uf_skeleton_new's
 * model places them), so there is no auto-layout step here -- and the tree
 * may nest arbitrarily deep rather than uf_body's fixed 3-level shape.
 */
function generate(body: unknown, afk: Config & { afk?: string }): GenerateJsonResult {
  const root: InputNode = validateRequest(body)
  // names that break the variable rules (a tree from another source) are fixed before anything is built from them
  normalizeNames(root)
  // a static dropdown / combobox shows options that fit its name, not the catalog's sample entries
  fillStaticOptions(root)
  // a text's font size follows the rows and columns it was given
  fitTextVariants(root)

  const walked = walkTree(root)
  const walkedForUfs = walkTree(root, { sortChildrenByGrid: true })

  const artifactName = resolveArtifactName(root, body as GenerateJsonRequest & { artifactName?: string })

  const UO = buildUo(root, { artifactName, ...afk })
  // the handlers chosen with humantoai_events
  applyEvents(UO, root, artifactName)

  return {
    NDP: buildNdp(walked),
    NDS: buildNds(walked),
    NDU: buildNdu(root, walked),
    UFS: buildUfs(walkedForUfs),
    UO,
  }
}

function resolveArtifactName(root: InputNode, request: GenerateJsonRequest & { artifactName?: string }): string {
  if (request.artifactName && typeof request.artifactName === 'string') {
    return request.artifactName
  }
  const firstTopLevel = root.children?.[0]
  return firstTopLevel?.nodeName || 'screen'
}

export function apply(ctx: Context, config: Config) {
  ctx.effect(() => {
    const timer = setInterval(() => {
      console.log("[uf_body_new] heartbeat");
    }, 10000);

    // Runs automatically when the plugin unloads.
    return () => clearInterval(timer);
  });
  ctx.tools.register(defineTool({
    name: 'uf_body_new_generate',
    description:
      'Derive the NDP/NDS/NDU/UFS/UO artifact bundle from a skeleton_maker_generate / uf_skeleton_new_generate '
      + 'node tree (pass skeleton_maker_generate\'s "filePath" as "filePath"; do not re-type the tree) '
      + '(the expanded ui-skeleton-spec.md node catalog, arbitrary nesting depth, grid taken from '
      + 'the input as-is). Pure structural transformation -- no model call.',
    parameters: {
      filePath: {
        type: 'string',
        description: 'PREFERRED. The "filePath" returned by skeleton_maker_generate: the tool reads the node tree '
          + 'from that file, so you never re-type the tree. Pass exactly that path string.',
      },
      nodeTree: {
        type: 'json',
        description: 'Only if you have no filePath: array containing exactly one root node, matching '
          + 'uf_skeleton_new_generate\'s output shape (every node already carries its own "grid"). '
          + 'A file path string is also accepted here.',
      },
      nodedata: {
        type: 'json',
        description: 'Alias of "nodeTree"/"filePath" (the name uf_preview_new_generate uses). Same accepted values.',
      },
      artifactName: {
        type: 'string',
        description: 'Only for a tree that is not saved under a screen folder. A screen built from a file is always named after its folder.',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          NDP: { type: 'json', required: true },
          NDS: { type: 'json', required: true },
          NDU: { type: 'json', required: true },
          UFS: { type: 'json', required: true },
          UO: { type: 'json', required: true },
          filePath: { type: 'string', required: true },
        },
      },
      // The bundle is large (hundreds of KB for a real screen). Dumping it into the model's
      // context overflows small models before the next tool call, so show a summary only;
      // the full bundle is in the tool result value and in the file.
      render: (_args, value) => {
        const count = (v: unknown): number => (Array.isArray(v) ? v.length : Object.keys((v ?? {}) as object).length)
        return [{
          type: 'text',
          text: `Written to ${value.filePath}\n`
            + `NDP: ${String(count(value.NDP))} nodes, NDS: ${String(count(value.NDS))}, NDU: ${String(count(value.NDU))}, `
            + `UFS: ${String(count(value.UFS))}\n\n`
            + `Next: call uf_preview_new_generate with nodedata = "${value.filePath}" (the path string only).`,
        }]
      },
    },
    async execute(args:any) {
      // Accepts a file path (preferred), the array, a JSON string, the whole skeleton_maker
      // result or a bare root node -- see resolve-input.ts. validateRequest then checks the
      // tree itself (one root Canvas, valid types, ...).
      const basicNodeTreeData = resolveNodeTreeInput(args.filePath, args.nodeTree, args.nodedata)
      const source = sourcePathFromInput(args.filePath, args.nodeTree, args.nodedata);
      const screenDir = appDirFromSource(source, 'skeleton_maker');
      // A screen is known by its key: its AFK is the name events on other screens use to open it, and the key is
      // built from the same folders the files are stored in.
      const place = placeOf(source);
      const stored = place && place.screen !== 'untitled' ? place : undefined;
      const folderName = stored?.screen
        ?? (!place && screenDir && basename(screenDir) !== 'untitled' ? basename(screenDir) : undefined);
      const body: GenerateJsonRequest & { artifactName?: string } = {
        nodeTree: basicNodeTreeData as InputNode[],
        artifactName: folderName ?? args.artifactName,
      }
      const response = generate(body, { ...config, ...(stored ? { afk: serializedKey(stored) } : {}) });
      // One file per screen: <version folder>/uf_body_new/<uuid>.json, named like the skeleton_maker file it was built
      // from, so running again overwrites it instead of adding another.
      const outDir = join(screenDir ?? versionDir(config.tempDir, 'untitled', 'untitled'), 'uf_body_new');
      mkdirSync(outDir, { recursive: true });
      const filePath = join(outDir, `${runIdFromPath(source) ?? randomUUID()}.json`);
      writeFileSync(filePath, JSON.stringify(response, null, 2));
      return { ...response, filePath };



    },
  }))
}
