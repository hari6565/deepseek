import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { normalizeScreen } from './catalog.ts'
import type { Result } from './catalog.ts'
import { SYSTEM_PROMPT } from './system-prompt.ts'
import { appSlug, enrichScreen, runIdOf } from './enrich.ts'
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

/** One logical model call, retried on empty/truncated replies and 429/5xx. */
async function complete(config: Config, model: string, messages: ChatMessage[], signal: AbortSignal): Promise<string> {
  const endpoint = chatCompletionsUrl(config.apiUrl)
  const maxAttempts = Math.max(1, Math.floor(config.maxAttempts))
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const isLast = attempt === maxAttempts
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
        signal,
      })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause)
      throw new Error(`humantoai: could not reach the model API at ${endpoint} using model "${model}": ${message}.`)
    }
    if (!response.ok) {
      if (!isLast && (response.status === 429 || response.status >= 500)) {
        await new Promise(resolve => setTimeout(resolve, 1500 * attempt))
        continue
      }
      const body = await response.text().catch(() => '')
      throw new Error(`humantoai: model API at ${endpoint} responded ${String(response.status)} ${response.statusText}${body ? `: ${body.slice(0, 500)}` : ''}`)
    }
    const data = await response.json() as ChatCompletionsResponse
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

interface GenerateArgs { prompt: string, model?: string, filePath?: string, application?: string }
interface ExecCtx { signal: AbortSignal }

/** Render shared by both tools: show the path and a summary, never the JSON (the next tool reads the file). */
function renderResult(_args: unknown, value: unknown) {
  const v = value as {
    filePath?: string
    addedGroups?: string[]
    extendedGroups?: Record<string, string[]>
    children?: Record<string, { children?: unknown[] }>
  }
  const groups = Object.entries(v.children ?? {})
  const controls = groups.reduce((n, [, g]) => n + (g.children?.length ?? 0), 0)
  const notes: string[] = []
  for (const [k, labels] of Object.entries(v.extendedGroups ?? {})) notes.push(`Added ${labels.map(l => `"${l}"`).join(', ')} to the existing group "${k}".`)
  if (v.addedGroups?.length) notes.push(`Added new group(s): ${v.addedGroups.join(', ')}.`)
  if (notes.length) notes.push('Everything else is unchanged (same nodeIds, types and names).')
  return [{
    type: 'text' as const,
    text: `${notes.length ? `${notes.join(' ')}\n` : ''}humantoai result saved to ${String(v.filePath)} (${String(groups.length)} groups, ${String(controls)} controls: `
      + `${groups.map(([k, g]) => `${k}=${String(g.children?.length ?? 0)}`).join(', ')}).\n\n`
      + `Next: call skeleton_maker_generate with filePath = "${String(v.filePath)}" (the path string only; do not paste the JSON).`,
  }]
}

export function apply(ctx: Context, config: Config) {
  /** One model round-trip loop. `existing` set = ADD MODE (merge into that application), else a brand-new screen. */
  async function generate(args: GenerateArgs, exec: ExecCtx, existing?: Existing) {
    const targetModel = args.model ?? config.model

    const controller = new AbortController()
    const onAbort = () => controller.abort(exec.signal.reason)
    exec.signal.addEventListener('abort', onAbort)
    const timer = setTimeout(
      () => controller.abort(new Error(`humantoai: generation timed out after ${String(config.timeoutMs)}ms`)),
      config.timeoutMs,
    )

    try {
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
        const raw = await complete(config, "openrouter/free", conversation, controller.signal)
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
          const appDir = existing?.appDir ?? join(config.tempDir, appSlug(args.application ?? args.prompt))
          const dir = join(appDir, 'humantoai')
          mkdirSync(dir, { recursive: true })
          const filePath = join(dir, `${runIdOf(screen)}.json`)
          writeFileSync(filePath, JSON.stringify(screen, null, 2))
          return merged
            ? { ...screen, filePath, addedGroups: merged.addedKeys, extendedGroups: merged.extended }
            : { ...screen, filePath }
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
    } finally {
      clearTimeout(timer)
      exec.signal.removeEventListener('abort', onAbort)
    }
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
      + 'To ADD components to a screen that was already generated (e.g. "add a back button"), use humantoai_add instead.',
    parameters: {
      prompt: {
        type: 'string',
        required: true,
        description: 'The short screen request exactly as the user said it, e.g. "User registration Form".',
      },
      model: {
        type: 'string',
        description: 'Optional model name override. Defaults to the plugin\'s configured model.',
      },
    },
    output: { schema: { type: 'json' }, render: renderResult },
    execute: (args, exec) => generate(args, exec),
  }))

  ctx.tools.register(defineTool({
    name: 'humantoai_add',
    description:
      'ADD component(s) to the application the user is ALREADY working on (the one just generated), e.g. "add a back button near '
      + 'the Cancel Settlement button" or "add a button and a textinput". Pass the user\'s request as-is in "prompt"; the tool finds '
      + 'the application itself (the most recently generated one, or the one named in "application"), asks for ONLY the components '
      + 'named, and puts them where the user said (next to the named component) or in a new group. Every existing group, component and '
      + 'its nodeId/nodeType/nodeName stays unchanged. The result is saved as a new file in the same application folder and its '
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
