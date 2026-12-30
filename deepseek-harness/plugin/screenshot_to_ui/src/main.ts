import { randomUUID } from 'node:crypto'
import { screenDir } from '../../shared/storage.ts'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { appSlug, runIdOf } from '../../humantoai/src/enrich.ts'
import { checkTree } from '../../skeleton_maker/src/build.ts'
import { loadScreenshot } from './image.ts'
import { placeFromImage, readGroups, toScreen } from './layout.ts'
import { readScreenshot } from './vision.ts'
import { followChosenModel, useFreeModal } from '../../shared/model.ts'

export const name = 'screenshot_to_ui'
export const inject = ['tools']

export interface Config {
  /** Base URL of an OpenAI-compatible API; "/chat/completions" is appended if missing. */
  apiUrl: string
  /** Bearer token. A live credential: set it in cordis.yml, never commit a real one. */
  apiKey: string
  /** The one model used; it must accept images. */
  model: string
  temperature: number
  /** Per attempt. */
  timeoutMs: number
  maxTokens: number
  maxAttempts: number
  retryDelayMs: number
  /** Same base folder as the other plugins. */
  tempDir: string
}

export const Config: Schema<Config> = Schema.object({
  apiUrl: Schema.string().default('https://openrouter.ai/api/v1'),
  apiKey: Schema.string().default(''),
  model: Schema.string().default('google/gemma-4-31b-it:free'),
  temperature: Schema.number().default(0),
  timeoutMs: Schema.number().default(180_000),
  maxTokens: Schema.number().default(8192),
  maxAttempts: Schema.number().default(3),
  retryDelayMs: Schema.number().default(15_000),
  tempDir: Schema.string().default('D:/deepseekgitcode/deepseek-harness/plugin/_tempFiles_'),
})

type ToolRunner = (e: { callId: string, name: string, arguments: unknown, signal: AbortSignal }) => Promise<{
  isError: boolean
  value?: unknown
  error?: unknown
  content: Array<{ text?: string }>
}>

/** The newest json file of a folder. */
function newest(dir: string): string | undefined {
  if (!existsSync(dir)) return undefined
  return readdirSync(dir)
    .filter(f => f.toLowerCase().endsWith('.json'))
    .map(f => join(dir, f))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0]
}

export function apply(ctx: Context, config: Config) {
  followChosenModel(ctx)
  const toolsApi = (ctx as unknown as { tools: { execute: ToolRunner } }).tools
  async function step(tool: string, args: Record<string, unknown>, signal: AbortSignal): Promise<Record<string, unknown>> {
    const r = await toolsApi.execute.call(toolsApi, { callId: `screenshot_to_ui-${randomUUID()}`, name: tool, arguments: args, signal })
    if (r.isError || !r.value || typeof r.value !== 'object') {
      const detail = r.error instanceof Error ? r.error.message : String(r.error ?? r.content.map(c => c.text ?? '').join(' '))
      throw new Error(`${tool} failed: ${detail}`)
    }
    return r.value as Record<string, unknown>
  }

  ctx.tools.register(defineTool({
    name: 'screenshot_to_ui_generate',
    description:
      'Build a UI screen from a SCREENSHOT image file (png, jpg, webp, gif). A vision model reads the components and their positions; '
      + 'the screen is saved in the same folders as the other screens (humantoai and skeleton_maker files, panels side by side as in the image) '
      + 'and then previewed with uf_body_new and uf_preview_new. The navigation sidebar and top bar in the image are left out. '
      + 'Afterwards skeleton_maker_edit and humantoai_add work on it like on any screen.',
    parameters: {
      imagePath: { type: 'string', required: true, description: 'Full path of the screenshot file, exactly as the user gave it.' },
      application: { type: 'string', description: 'Optional: the application this screen belongs to (its AFGK key).' },
      screen: { type: 'string', description: 'Optional screen name. Default: the image file name.' },
      instructions: { type: 'string', description: 'Optional: anything the user said about what to include or leave out.' },
      preview: { type: 'boolean', description: 'Default true: also run uf_body_new and uf_preview_new. false = only build the screen files.' },
      regenerate: { type: 'boolean', description: 'Only when the user asks to read the image again for a screen that already exists.' },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => {
        const v = value as { screen?: string, skeleton_maker?: string, previewUrl?: string, reused?: boolean, model?: string, groups?: string[], warnings?: string[], previewError?: string }
        const lines = [
          v.reused
            ? `Screen "${String(v.screen)}" was already built from a screenshot; its files are reused (regenerate=true reads the image again).`
            : `Screen "${String(v.screen)}" built from the screenshot with ${String(v.model)}.`,
          ...(v.groups?.length ? v.groups : []),
          `Skeleton: ${String(v.skeleton_maker)}`,
          ...(v.previewUrl ? [`Preview: ${v.previewUrl}`] : []),
          ...(v.previewError ? [`Preview not created: ${v.previewError}`] : []),
          ...(v.warnings?.length ? [`Notes: ${v.warnings.slice(0, 8).join('; ')}`] : []),
        ]
        return [{ type: 'text', text: lines.join('\n') }]
      },
    },
    async execute(args, exec) {
      const imagePath = args.imagePath.trim().replace(/^["']|["']$/g, '')
      const screenName = args.screen?.trim() || basename(imagePath, extname(imagePath))
      const application = appSlug(args.application?.trim() || screenName)
      const appDir = screenDir(config.tempDir, application, appSlug(screenName))
      const humantoaiDir = join(appDir, 'humantoai')
      const skeletonDir = join(appDir, 'skeleton_maker')
      const existingScreen = newest(humantoaiDir)
      const existingSkeleton = existingScreen ? join(skeletonDir, basename(existingScreen)) : undefined

      let result: Record<string, unknown>
      let humantoaiFile: string
      let skeletonFile: string
      if (!args.regenerate && existingScreen && existingSkeleton && existsSync(existingSkeleton)) {
        humantoaiFile = existingScreen
        skeletonFile = existingSkeleton
        result = { reused: true }
      } else {
        if (useFreeModal() && (!config.apiKey.trim() || config.apiKey.trim().startsWith('<'))) {
          throw new Error('screenshot_to_ui: no API key. Set apiKey in plugin/screenshot_to_ui/src/cordis.yml.')
        }
        const image = loadScreenshot(imagePath)
        const answer = await readScreenshot(config, image.dataUrl, args.instructions?.trim() ?? '', exec.signal)
        const { groups, warnings } = readGroups(answer.parsed)
        const screen = toScreen(groups)
        const tree = placeFromImage(screen, groups, image)
        const problems = checkTree(tree)
        if (problems.length) warnings.push(...problems.slice(0, 3))

        // Re-reading an existing screen replaces its files; it never adds a second set.
        const fileName = existingScreen ? basename(existingScreen) : `${runIdOf(screen)}.json`
        mkdirSync(humantoaiDir, { recursive: true })
        mkdirSync(skeletonDir, { recursive: true })
        humantoaiFile = join(humantoaiDir, fileName)
        skeletonFile = join(skeletonDir, fileName)
        // Screen first, skeleton second: skeleton_maker treats a skeleton newer than its screen as current.
        writeFileSync(humantoaiFile, JSON.stringify(screen, null, 2))
        writeFileSync(skeletonFile, JSON.stringify(tree, null, 2))
        // Values (options, checkbox text ...) come from the humantoai tool, with the same model as the image.
        try {
          await step('humantoai_props', { filePath: humantoaiFile, model: config.model, prompt: args.instructions?.trim() || `Set fitting values for the components of the "${screenName}" screen.` }, exec.signal)
        } catch (cause) {
          if (exec.signal.aborted) throw cause
          warnings.push(`property values left at defaults: ${(cause instanceof Error ? cause.message : String(cause)).slice(0, 150)}`)
        }
        result = {
          model: answer.model,
          warnings,
          groups: groups.map(g => `- ${g.name}${g.kind ? ' (table)' : ''}: ${g.items.map(i => `${i.label} [${i.type}]`).join(', ')}`),
        }
      }

      result = { ...result, screen: screenName, folder: appDir, humantoai: humantoaiFile, skeleton_maker: skeletonFile }
      if (args.preview !== false) {
        try {
          const body = await step('uf_body_new_generate', { filePath: skeletonFile }, exec.signal)
          result = { ...result, uf_body_new: body.filePath }
          // A screen that was reused and already has a preview is not run (and recorded) again.
          const done = join(appDir, 'uf_preview_new', basename(skeletonFile))
          if (result.reused === true && existsSync(done)) {
            const entries = JSON.parse(readFileSync(done, 'utf8')) as Array<{ previewUrl?: string }>
            const url = Array.isArray(entries) ? entries.map(e => e.previewUrl).filter(Boolean).at(-1) : undefined
            result = { ...result, uf_preview_new: done, ...(url ? { previewUrl: url } : {}) }
          } else {
            const pv = await step('uf_preview_new_generate', { nodedata: body.filePath, prompt: `screenshot ${basename(imagePath)}` }, exec.signal)
            result = { ...result, uf_preview_new: pv.filePath, ...(pv.previewUrl ? { previewUrl: pv.previewUrl } : {}) }
          }
        } catch (cause) {
          if (exec.signal.aborted) throw cause
          result = { ...result, previewError: cause instanceof Error ? cause.message : String(cause) }
        }
      }
      return result
    },
  }))
}
