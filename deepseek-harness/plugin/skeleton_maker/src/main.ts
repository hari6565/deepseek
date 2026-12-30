import { createHash, randomUUID } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import type { Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { buildNodeTree } from './build.ts'
import type { LayoutPlan } from './build.ts'
import { requestLayout } from './layout-ai.ts'
import { parseAlign } from './align.ts'
import { keepExistingLayout } from './merge.ts'
import type { KeepReport } from './merge.ts'
import { editSkeleton, findLatestSkeletonFile, loadSkeleton, mergeSavedEdits } from './edit.ts'
import type { SavedEdit } from './edit.ts'
import { parseInput } from './input.ts'
import { applyTheme, themeOf } from '../../humantoai/src/theme.ts'
import { versionDir } from '../../shared/storage.ts'
import { appDirFromSource, loadScreen } from './resolve-input.ts'
import { registerAlignRouting } from './route.ts'
import { chosenModelName, followChosenModel, useFreeModal } from '../../shared/model.ts'

export const name = 'skeleton_maker'
export const inject = ['tools']

// The humantoai result already names every control, so ids, parents, labels and nesting are computed
// from it. WHERE the controls sit on the 24-column grid is decided by a layout model (the only thing
// it does); without a configured model, or if it fails, the built-in rule layout is used and the
// result says so.
export interface Config {
  /** Layout model: base URL of an OpenAI-compatible API. Leave empty to use the rule layout only. */
  apiUrl: string
  /** Bearer token for the layout model; a live credential, never hardcoded. */
  apiKey: string
  /** Layout model name as your provider names it. */
  model: string
  temperature: number
  /** Per model attempt. */
  timeoutMs: number
  maxTokens: number
  maxAttempts: number
  /** How many times to feed layout mistakes back to the model for a corrected answer. */
  maxRepairAttempts: number
  /** false = skip the layout model and always use the rule layout. */
  useAi: boolean
  /** Base folder. Output goes to skeleton_maker/ beside the humantoai file it was read from. */
  tempDir: string
}
export const Config: Schema<Config> = Schema.object({
  apiUrl: Schema.string().default(''),
  apiKey: Schema.string().default(''),
  model: Schema.string().default(''),
  temperature: Schema.number().default(0),
  timeoutMs: Schema.number().default(90_000),
  maxTokens: Schema.number().default(4096),
  maxAttempts: Schema.number().default(3),
  maxRepairAttempts: Schema.number().default(2),
  useAi: Schema.boolean().default(true),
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
  followChosenModel(ctx)
  /** The model the layout is asked of, for the report. */
  const layoutModel = (): string => {
    if (useFreeModal()) return config.model
    try { return chosenModelName('skeleton_maker') } catch { return 'no model chosen' }
  }
  // "Add User, Edit User and Refresh button in same line" reaches skeleton_maker_edit without the user naming it
  registerAlignRouting(ctx, config.tempDir)

  ctx.tools.register(defineTool({
    name: 'skeleton_maker_generate',
    description:
      'Read the file humantoai_generate saved (pass its "filePath") and convert it into a '
      + 'full UI node tree { nodeTree: [ <Canvas root> ] }: '
      + 'real nodeIds/nodeParents, labels, nesting and grid placement. A layout model arranges the controls on the grid '
      + '(that is all it does; ids, names and types come straight from the humantoai file). '
      + 'The tree is written to a file and its "filePath" is returned: pass THAT PATH as "filePath" to '
      + 'uf_body_new_generate. If this application\'s skeleton already exists it is '
      + 'reused, not rebuilt. Pass file paths between tools, never the JSON itself (re-typed JSON gets cut off).',
    parameters: {
      filePath: {
        type: 'string',
        description: 'PREFERRED. The "filePath" returned by humantoai_generate: the humantoai JSON is read from that file. '
          + 'Pass exactly that path string.',
      },
      regenerate: {
        type: 'boolean',
        description: 'Only when the user asks to rebuild the layout. Default false: if this application\'s skeleton file already exists it is reused as it is.',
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
        const v = value as { nodeTree?: Array<{ children?: unknown[] }>, filePath?: string, reused?: boolean, kept?: { kept: string[], relaid: string[], replayed: string[], dropped: string[], note?: string }, layout?: { source: string, note?: string } }
        const groups = v.nodeTree?.[0]?.children?.length ?? 0
        const layout = v.reused
          ? 'The skeleton for this application already exists, so its saved file is reused (no layout model call, no new file). Pass regenerate=true to rebuild it.\n'
          : `${v.layout ? `Layout: ${v.layout.source}${v.layout.note ? ` (${v.layout.note})` : ''}.\n` : ''}${v.kept ? `Existing layout kept for ${String(v.kept.kept.length)} unchanged group(s); laid out again: ${v.kept.relaid.join(', ') || 'none'}.${v.kept.replayed.length ? ` Earlier edits re-applied: ${v.kept.replayed.join(', ')}.` : ''}${v.kept.dropped.length ? ` Could not re-apply (would overlap): ${v.kept.dropped.join(', ')}.` : ''}${v.kept.note ? ` ${v.kept.note}.` : ''}\n` : ''}`
        return [{
          type: 'text',
          text: `skeleton_maker output written to ${String(v.filePath)} (${String(groups)} top-level groups).\n${layout}\n`
            + `Next: call uf_body_new_generate with filePath = "${String(v.filePath)}" (the path string only; do not paste the tree).`,
        }]
      },
    },
    async execute(args, exec) {
      // Payload = the humantoai file (or the result by value). The output file reuses the input
      // file's uuid so humantoai/<uuid>.json -> skeleton_maker/<uuid>.json -> uf_body_new/<uuid>.json.
      const loaded = loadScreen(args.filePath, args.screen)
      const screen = parseInput(loaded.screen)
      const ids = screen.groups.flatMap(g => [g.id, ...g.items.map(it => it.id)])
      const runId = loaded.runId
        ?? (ids.every((id): id is string => typeof id === 'string') ? runIdFromNodeIds(ids) : randomUUID())
      // Same application folder as the humantoai file this was read from.
      const dir = join(appDirFromSource(loaded.source, 'humantoai') ?? versionDir(config.tempDir, 'untitled', 'untitled'), 'skeleton_maker')
      const filePath = join(dir, `${runId}.json`)
      // One file per application: if this run's skeleton already exists, work with it instead of rebuilding.
      const sourceFile = typeof loaded.source === 'string' ? loaded.source : undefined
      const upToDate = existsSync(filePath)
        && (sourceFile === undefined || !existsSync(sourceFile) || statSync(filePath).mtimeMs >= statSync(sourceFile).mtimeMs)
      if (!args.regenerate && upToDate) {
        try {
          const saved = JSON.parse(readFileSync(filePath, 'utf8')) as { nodeTree?: unknown }
          if (Array.isArray(saved.nodeTree) && saved.nodeTree.length === 1) {
            return { nodeTree: saved.nodeTree, filePath, reused: true, layout: { source: 'existing file' } }
          }
        } catch { /* unreadable: rebuild below and replace it */ }
      }
      // Arrangement: the layout model when configured; otherwise (or for any group it gets wrong) the rule layout.
      let plan: LayoutPlan = {}
      let layout: { source: 'ai' | 'ai+rules' | 'rules', model?: string, note?: string }
      // the chat's model needs none of this tool's settings
      const aiReady = config.useAi && (!useFreeModal() || (config.apiUrl.trim() !== '' && config.model.trim() !== ''
        && config.apiKey.trim() !== '' && !config.apiKey.trim().startsWith('<')))
      if (!aiReady) {
        layout = { source: 'rules', note: config.useAi ? 'no layout model configured: set apiUrl, apiKey and model in skeleton_maker/src/cordis.yml' : 'useAi is off' }
      } else {
        try {
          const outcome = await requestLayout(config, screen, exec.signal)
          plan = outcome.plan
          layout = outcome.ruleGroups.length === 0
            ? { source: 'ai', model: layoutModel() }
            : {
                source: outcome.aiGroups.length ? 'ai+rules' : 'rules',
                model: layoutModel(),
                note: `rule layout used for: ${outcome.ruleGroups.map(r => `${r.group} (${r.reason})`).join('; ')}`,
              }
        } catch (cause) {
          if (exec.signal.aborted) throw cause
          layout = { source: 'rules', model: layoutModel(), note: `layout model failed: ${cause instanceof Error ? cause.message : String(cause)}` }
        }
      }
      let result = buildNodeTree(screen, plan)
      // The screen was built before and changed since (components added): keep everything the user already has.
      let kept: KeepReport | undefined
      let layoutEdits: SavedEdit[] = []
      if (!args.regenerate && existsSync(filePath)) {
        try {
          const previous = loadSkeleton(filePath)
          const merged = keepExistingLayout(previous.result, result, previous.edits)
          result = merged.result
          kept = merged.report
          const exists = new Set<string>()
          const walk = (n: { nodeName: string, children?: unknown[] }): void => { exists.add(n.nodeName); (n.children as typeof n[] | undefined)?.forEach(walk) }
          walk(result.nodeTree[0])
          layoutEdits = previous.edits.filter(e => exists.has(e.node) && !merged.report.dropped.includes(e.node))
        } catch { /* the old file is unreadable: the fresh layout stands */ }
      }
      // A screen styled with "give better UI" keeps that look, new components included.
      const theme = themeOf(loaded.screen)
      if (theme) applyTheme(result, loaded.screen, theme)
      mkdirSync(dir, { recursive: true })
      writeFileSync(filePath, JSON.stringify(layoutEdits.length ? { ...result, layoutEdits } : result, null, 2))
      return { ...result, filePath, layout, ...(kept ? { kept } : {}) }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'skeleton_maker_edit',
    description:
      'THE tool for aligning components: "i need Add User, Edit User and Refresh button in same line", "same row", "same column", '
      + '"side by side". Call it directly with the user\'s words (no need to read files first; never use CSS classes for this). '
      + 'It also EDITS the layout of a screen that is ALREADY BUILT, from a plain-language instruction, e.g. "edit the Receipt Upload width '
      + 'little bit small", "make the Submit button wider", "center the Bank Name field", "align Approve Selected, Reject Selected and View Details in the same row" (or same column). Pass the user\'s words as-is in "prompt". '
      + 'The tool finds the screen itself (the most recently built one, or the one named in "application"), asks the layout model '
      + 'only for new grid columns/rows of the component(s) named, and writes them into the application\'s skeleton file '
      + '(no extra file is created). Nothing else changes: ids, names, types, labels, mapper and events are kept. '
      + 'Then run uf_body_new_generate with the returned "filePath", then uf_preview_new_generate with that filePath as "nodedata" (file paths only, never paste JSON).',
    parameters: {
      prompt: {
        type: 'string',
        required: true,
        description: 'The layout change, exactly as the user said it, e.g. "edit the Receipt Upload width little bit small".',
      },
      application: {
        type: 'string',
        description: 'Optional application name (e.g. "reimbursement application"). Omit to edit the one built most recently.',
      },
      screen: {
        type: 'string',
        description: 'Optional, for an application with several screens: the screen to edit (e.g. "Employee Dashboard"). Use with "application".',
      },
      filePath: {
        type: 'string',
        description: 'Optional exact skeleton_maker file to edit. Normally omitted.',
      },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => {
        const v = value as {
          filePath?: string
          summary?: string
          edits?: Array<{ label: string, group: string, before: { columnStart: number, columnEnd: number, rows: number, rowStart?: number }, after: { columnStart: number, columnEnd: number, rows: number, rowStart?: number } }>
        }
        const lines = (v.edits ?? []).map((e) => {
          const parts: string[] = []
          if (e.before.columnStart !== e.after.columnStart || e.before.columnEnd !== e.after.columnEnd) {
            parts.push(`columns ${String(e.before.columnStart)}-${String(e.before.columnEnd)} -> ${String(e.after.columnStart)}-${String(e.after.columnEnd)}`)
          }
          if (e.after.rowStart !== undefined && e.before.rowStart !== e.after.rowStart) parts.push(`row ${String(e.before.rowStart)} -> ${String(e.after.rowStart)}`)
          if (e.before.rows !== e.after.rows) parts.push(`height ${String(e.before.rows)} -> ${String(e.after.rows)} rows`)
          return `- "${e.label}" (${e.group}): ${parts.join(', ') || 'already in place'}`
        })
        return [{
          type: 'text',
          text: `Layout edited${v.summary ? `: ${v.summary}` : ''}\n${lines.join('\n')}\n\nSaved to ${String(v.filePath)}.\n\n`
            + `Next: call uf_body_new_generate with filePath = "${String(v.filePath)}" (the path string only; do not paste the tree).`,
        }]
      },
    },
    async execute(args, exec) {
      const ready = !useFreeModal() || (config.apiUrl.trim() !== '' && config.model.trim() !== '' && config.apiKey.trim() !== '' && !config.apiKey.trim().startsWith('<'))
      const source = args.filePath ?? findLatestSkeletonFile(config.tempDir, args.application, args.screen)
      const loaded = loadSkeleton(source)
      // "same row / same column" needs no model; every other change does
      if (!ready && !parseAlign(args.prompt, loaded.result.nodeTree[0])) {
        throw new Error('skeleton_maker_edit: needs the layout model. Set apiUrl, apiKey and model in skeleton_maker/src/cordis.yml.')
      }
      const outcome = await editSkeleton(config, loaded, args.prompt, exec.signal)
      // The application keeps ONE skeleton file: the edit is written into it (same name, so later stages overwrite theirs too).
      const filePath = loaded.source
      // The edits are remembered in the file, so they survive when components are added to the screen later.
      writeFileSync(filePath, JSON.stringify({ ...outcome.result, layoutEdits: mergeSavedEdits(loaded.edits, outcome.applied) }, null, 2))
      return { ...outcome.result, filePath, edits: outcome.applied, summary: outcome.summary, editedFrom: loaded.source }
    },
  }))
}
