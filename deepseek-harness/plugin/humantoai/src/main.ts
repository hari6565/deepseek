import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { normalizeScreen } from './catalog.ts'
import type { Result } from './catalog.ts'
import { SYSTEM_PROMPT } from './system-prompt.ts'
import { appSlug, enrichScreen, findExistingApp, runIdOf } from './enrich.ts'
import { addModePrompt, extractPlacements, findLatestHumantoaiFile, loadExisting, mergeAdditions } from './add.ts'
import type { Existing, Placement } from './add.ts'

export const name = 'humantoai'
export const inject = ['tools']

export interface Config {
  /** Base URL of the OpenAI-compatible API; "/chat/completions" is appended if missing. */
  apiUrl: string
  /** Bearer token. Required, no default -- a live credential, never hardcoded. */
  apiKey: string
  /** Model name as your provider names it. Prefer a pinned model over a router like "openrouter/free". */
  model: string
  temperature: number
  /** Per model attempt (not for the whole run): a timed-out attempt is retried up to maxAttempts. */
  timeoutMs: number
  /** System message. Defaults to the bundled rules + the two examples from newtoolprompt.txt. */
  systemPrompt: string
  /** Cap on generated tokens ("max_tokens"). 0 omits the field. */
  maxTokens: number
  /** Tries per model call for transient failures: empty/truncated completions, HTTP 429 and 5xx. */
  maxAttempts: number
  /** How many times to feed validation errors back to the model for a corrected answer. */
  maxRepairAttempts: number
  /** Base folder. Files go to <tempDir>/<application>/humantoai/, e.g. <tempDir>/user_registration_form/humantoai/. */
  tempDir: string
}

export const Config: Schema<Config> = Schema.object({
  apiUrl: Schema.string().required(),
  apiKey: Schema.string().required(),
  model: Schema.string().required(),
  temperature: Schema.number().default(0),
  timeoutMs: Schema.number().default(120_000),
  systemPrompt: Schema.string().default(SYSTEM_PROMPT),
  maxTokens: Schema.number().default(4096),
  maxAttempts: Schema.number().default(3),
  maxRepairAttempts: Schema.number().default(2),
  tempDir: Schema.string().default('D:/deepseekgitcode/deepseek-harness/plugin/_tempFiles_'),
})

// --- model output parsing ---------------------------------------------------

function stripCodeFences(text: string): string {
  const trimmed = text.trim()
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(trimmed)
  return match ? match[1] : trimmed
}

/** The whole reply if it's JSON, else the substring from the first "{" to the last "}" (models add prose). */
export function extractJsonObject(text: string): string {
  const stripped = stripCodeFences(text)
  try {
    JSON.parse(stripped)
    return stripped
  } catch {
    // fall through to substring extraction
  }
  const start = stripped.indexOf('{')
  const end = stripped.lastIndexOf('}')
  return start !== -1 && end > start ? stripped.slice(start, end + 1) : stripped
}

// --- model call -------------------------------------------------------------

interface ChatMessage { role: 'system' | 'user' | 'assistant'; content: string }
interface ChatCompletionsResponse {
  model?: string
  choices?: Array<{ finish_reason?: string, message?: { content?: string | null } }>
  [key: string]: unknown
}

function chatCompletionsUrl(base: string): string {
  const trimmed = base.replace(/\/+$/, '')
  return trimmed.endsWith('/chat/completions') ? trimmed : `${trimmed}/chat/completions`
}

/**
 * One logical model call, retried on empty/truncated replies, 429/5xx and timeouts.
 * `config.timeoutMs` applies to EACH attempt (not the whole run), so one slow reply from a busy
 * free model cannot use up the time the retries need.
 */
async function complete(config: Config, model: string, messages: ChatMessage[], signal: AbortSignal): Promise<string> {
  const endpoint = chatCompletionsUrl(config.apiUrl)
  const maxAttempts = Math.max(1, Math.floor(config.maxAttempts))
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const isLast = attempt === maxAttempts
    const attemptController = new AbortController()
    const forwardAbort = () => attemptController.abort(signal.reason)
    if (signal.aborted) forwardAbort()
    else signal.addEventListener('abort', forwardAbort)
    let timedOut = false
    const attemptTimer = setTimeout(() => { timedOut = true; attemptController.abort() }, config.timeoutMs)
    const cleanup = () => { clearTimeout(attemptTimer); signal.removeEventListener('abort', forwardAbort) }

    let response: Response
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
        body: JSON.stringify({
          model,
          temperature: config.temperature,
          ...(config.maxTokens > 0 ? { max_tokens: config.maxTokens } : {}),
          messages,
        }),
        signal: attemptController.signal,
      })
    } catch (cause) {
      cleanup()
      if (signal.aborted) throw cause // the user stopped the run
      if (timedOut) {
        if (!isLast) continue // a slow free model: just try again
        throw new Error(
          `humantoai: model "${model}" did not answer within ${String(config.timeoutMs)}ms on any of ${String(maxAttempts)} attempts. `
          + 'The model is overloaded or too slow; try again, or pin a faster model / raise timeoutMs in cordis.yml.',
        )
      }
      const message = cause instanceof Error ? cause.message : String(cause)
      throw new Error(`humantoai: could not reach the model API at ${endpoint} using model "${model}": ${message}.`)
    }
    if (!response.ok) {
      cleanup()
      if (!isLast && (response.status === 429 || response.status >= 500)) {
        await new Promise(resolve => setTimeout(resolve, 1500 * attempt))
        continue
      }
      const body = await response.text().catch(() => '')
      throw new Error(`humantoai: model API at ${endpoint} responded ${String(response.status)} ${response.statusText}${body ? `: ${body.slice(0, 500)}` : ''}`)
    }
    let data: ChatCompletionsResponse
    try {
      data = await response.json() as ChatCompletionsResponse // the body can stall too: still covered by the attempt timer
    } catch (cause) {
      cleanup()
      if (signal.aborted) throw cause
      if (!isLast) continue
      throw new Error(`humantoai: model "${model}" sent an unreadable or incomplete reply on all ${String(maxAttempts)} attempts${timedOut ? ` (timed out after ${String(config.timeoutMs)}ms)` : ''}.`)
    }
    cleanup()
    const choice = data.choices?.[0]
    const content = choice?.message?.content
    const truncated = choice?.finish_reason === 'length'
    if (typeof content === 'string' && content.length > 0 && !truncated) return content
    if (isLast) {
      throw new Error(
        `humantoai: the model returned ${truncated ? 'a response cut off by the token limit' : 'no content'} on all `
        + `${String(maxAttempts)} attempts (served by "${data.model ?? model}", finish_reason "${choice?.finish_reason ?? 'unknown'}", `
        + `maxTokens ${String(config.maxTokens)}). That model is too small or too slow; pin a stronger model in cordis.yml `
        + `instead of a router like "openrouter/free", or raise maxTokens.`,
      )
    }
  }
  throw new Error('humantoai: unreachable') // loop always returns or throws
}

// --- plugin -----------------------------------------------------------------

interface GenerateArgs { prompt: string, model?: string, filePath?: string, application?: string, regenerate?: boolean }
interface ExecCtx { signal: AbortSignal }

/** Render shared by both tools: show the path and a summary, never the JSON (the next tool reads the file). */
function renderResult(_args: unknown, value: unknown) {
  const v = value as {
    filePath?: string
    addedGroups?: string[]
    extendedGroups?: Record<string, string[]>
    reused?: boolean
    regenerated?: boolean
    application?: string
    children?: Record<string, { children?: unknown[] }>
  }
  const groups = Object.entries(v.children ?? {})
  const controls = groups.reduce((n, [, g]) => n + (g.children?.length ?? 0), 0)
  const notes: string[] = []
  if (v.reused) notes.push(`This application already exists (folder "${String(v.application)}"), so its saved file is reused: no model call and no new file. To rebuild it from scratch, call again with regenerate=true.`)
  if (v.regenerated) notes.push(`Rebuilt the existing application "${String(v.application)}" and replaced its saved file (no extra file was created).`)
  for (const [k, labels] of Object.entries(v.extendedGroups ?? {})) notes.push(`Added ${labels.map(l => `"${l}"`).join(', ')} to the existing group "${k}".`)
  if (v.addedGroups?.length) notes.push(`Added new group(s): ${v.addedGroups.join(', ')}.`)
  if (notes.length && !v.reused && !v.regenerated) notes.push('Everything else is unchanged (same nodeIds, types and names).')
  return [{
    type: 'text' as const,
    text: `${notes.length ? `${notes.join(' ')}\n` : ''}humantoai result saved to ${String(v.filePath)} (${String(groups.length)} groups, ${String(controls)} controls: `
      + `${groups.map(([k, g]) => `${k}=${String(g.children?.length ?? 0)}`).join(', ')}).\n\n`
      + `Next: call skeleton_maker_generate with filePath = "${String(v.filePath)}" (the path string only; do not paste the JSON).`,
  }]
}

export function apply(ctx: Context, config: Config) {
  /** One model round-trip loop. `existing` set = ADD MODE (merge into that application), else a brand-new screen. */
  async function generate(args: GenerateArgs, exec: ExecCtx, existing?: Existing, replaceFile?: { file: string, folder: string }) {
    const targetModel = args.model ?? config.model

    const conversation: ChatMessage[] = [
      { role: 'system', content: config.systemPrompt },
      {
        role: 'user',
        content: existing
          ? addModePrompt(existing.screen, args.prompt)
          : `Request: ${args.prompt}\n\nRespond with the JSON object only.`,
      },
    ]
    const maxRounds = Math.max(0, Math.floor(config.maxRepairAttempts)) + 1
    for (let round = 1; round <= maxRounds; round++) {
      const raw = await complete(config, targetModel, conversation, exec.signal)
      let result: Result
      let placements: Record<string, Placement> = {}
      try {
        const parsed: unknown = JSON.parse(extractJsonObject(raw))
        if (existing) placements = extractPlacements(parsed)
        result = normalizeScreen(parsed)
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : String(cause)
        result = { errors: [`the reply was not valid JSON (${message}).`], warnings: [], repairs: [] }
      }
      if (result.screen) {
        const enriched = enrichScreen(result.screen)
        // Add mode: existing nodes are never altered; new controls go into the named group or a new group.
        const merged = existing ? mergeAdditions(existing.screen, enriched, placements) : undefined
        const screen = merged?.screen ?? enriched
        // The next tool reads this file, so the save must succeed. The file holds the pure result; the
        // returned object adds only its "filePath" (and what was added, in add mode). Add mode saves next
        // to the original, in the same application folder; the original file stays.
        // Rebuilding an application that already exists replaces its file in place (same name, so the other
        // stages' files for it are overwritten too, never duplicated).
        let filePath: string
        if (replaceFile) {
          filePath = replaceFile.file
        } else if (existing?.source && existing.appDir && dirname(existing.source) === join(existing.appDir, 'humantoai')) {
          // Add mode: the application keeps ONE humantoai file; the additions are written into it.
          filePath = existing.source
        } else {
          const appDir = existing?.appDir ?? join(config.tempDir, appSlug(args.application ?? args.prompt))
          const dir = join(appDir, 'humantoai')
          mkdirSync(dir, { recursive: true })
          filePath = join(dir, `${runIdOf(screen)}.json`)
        }
        writeFileSync(filePath, JSON.stringify(screen, null, 2))
        return merged
          ? { ...screen, filePath, addedGroups: merged.addedKeys, extendedGroups: merged.extended }
          : { ...screen, filePath, ...(replaceFile ? { regenerated: true, application: replaceFile.folder } : {}) }
      }
      if (round === maxRounds) {
        throw new Error(
          `humantoai: the model's answer still failed validation after ${String(round)} attempt(s):\n- `
          + `${result.errors.slice(0, 20).join('\n- ')}\nLast raw output: ${raw.slice(0, 1500)}`,
        )
      }
      conversation.push(
        { role: 'assistant', content: raw },
        {
          role: 'user',
          content: `That answer has problems:\n- ${result.errors.slice(0, 20).join('\n- ')}\n\n`
            + 'Reply again with the COMPLETE corrected JSON object only.',
        },
      )
    }
    throw new Error('humantoai: unreachable') // loop always returns or throws
  }

  ctx.tools.register(defineTool({
    name: 'humantoai_generate',
    description:
      'Turn a SHORT human request for a NEW screen (e.g. "User registration Form", "User Dashboard Screen") into the '
      + 'components it needs, picked from the harness\'s 46 controls and returned as '
      + '{ nodeId:"root", nodeType:"root", nodeName:"root", children:{ <group>: { nodeId, nodeType:"group", nodeName, '
      + '[nodeGroupType], mapper:[], events:{}, children:[ { nodeId, nodeType, nodeLabel, nodeName, mapper:[], events:{} }, ... ] } } }. '
      + 'The result is saved to a file and its "filePath" is returned: pass THAT PATH as "filePath" to '
      + 'skeleton_maker_generate (never paste the JSON). '
      + 'Pass the user\'s request as-is; do NOT list fields yourself -- this tool decides the components. '
      + 'If that application was ALREADY built, its saved file is reused (no model call, no new file) and the result says so; '
      + 'pass regenerate=true only when the user asks to rebuild it. '
      + 'To ADD components to a screen that was already generated (e.g. "add a back button"), use humantoai_add instead.',
    parameters: {
      prompt: {
        type: 'string',
        required: true,
        description: 'The short screen request exactly as the user said it, e.g. "User registration Form".',
      },
      regenerate: {
        type: 'boolean',
        description: 'Only when the user explicitly asks to rebuild an application that already exists. Default false: an existing application is reused as it is.',
      },
      model: {
        type: 'string',
        description: 'Optional model name override. Defaults to the plugin\'s configured model.',
      },
    },
    output: { schema: { type: 'json' }, render: renderResult },
    async execute(args, exec) {
      // One set of files per application: if it was already built, work with that file instead of making another.
      const found = findExistingApp(config.tempDir, args.prompt)
      if (found && !args.regenerate) {
        return { ...loadExisting(found.file).screen, filePath: found.file, reused: true, application: found.folder }
      }
      return generate(args, exec, undefined, found ? { file: found.file, folder: found.folder } : undefined)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'humantoai_add',
    description:
      'ADD component(s) to the application the user is ALREADY working on (the one just generated), e.g. "add a back button near '
      + 'the Cancel Settlement button" or "add a button and a textinput". Pass the user\'s request as-is in "prompt"; the tool finds '
      + 'the application itself (the most recently generated one, or the one named in "application"), asks for ONLY the components '
      + 'named, and puts them where the user said (next to the named component) or in a new group. Every existing group, component and '
      + 'its nodeId/nodeType/nodeName stays unchanged. The additions are written into the application\'s own file (no extra file) and its '
      + '"filePath" is returned: then run skeleton_maker_generate -> uf_body_new_generate -> uf_preview_new_generate, passing only '
      + 'file paths (never paste JSON).',
    parameters: {
      prompt: {
        type: 'string',
        required: true,
        description: 'What to add, exactly as the user said it, e.g. "add back button near Cancel Settlement".',
      },
      application: {
        type: 'string',
        description: 'Optional name of the application to change (e.g. "Real time gross settlement application"). Omit to use the one just generated.',
      },
      filePath: {
        type: 'string',
        description: 'Optional exact humantoai file to start from. Normally omitted.',
      },
      model: {
        type: 'string',
        description: 'Optional model name override. Defaults to the plugin\'s configured model.',
      },
    },
    output: { schema: { type: 'json' }, render: renderResult },
    execute: (args, exec) => generate(args, exec, loadExisting(args.filePath ?? findLatestHumantoaiFile(config.tempDir, args.application))),
  }))
}
