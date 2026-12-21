import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { normalizeScreen } from './catalog.ts'
import type { Result } from './catalog.ts'
import { SYSTEM_PROMPT } from './system-prompt.ts'
import { appSlug, enrichScreen, findExistingApp, runIdOf } from './enrich.ts'
import { addModePrompt, extractPlacements, findLatestHumantoaiFile, loadExisting, mergeAdditions } from './add.ts'
import type { Existing, Placement } from './add.ts'
import { PLAN_SYSTEM_PROMPT, findPlan, parsePlan, pickScreens, savePlan } from './plan.ts'
import type { AppPlan } from './plan.ts'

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

interface GenerateArgs { prompt: string, model?: string, filePath?: string, application?: string, screen?: string, regenerate?: boolean }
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
          // A screen of a multi-screen application lives in <application>/<screen>/; a single screen in <application>/.
          const appDir = existing?.appDir ?? (args.screen
            ? join(config.tempDir, appSlug(args.application ?? args.prompt), appSlug(args.screen))
            : join(config.tempDir, appSlug(args.application ?? args.prompt)))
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

  /** The saved humantoai file of one screen of an application, if it was built. */
  function findScreenFile(application: string, screen: string): { folder: string, file: string } | undefined {
    const dir = join(config.tempDir, appSlug(application), appSlug(screen), 'humantoai')
    if (!existsSync(dir)) return undefined
    let best: { file: string, mtime: number } | undefined
    for (const f of readdirSync(dir)) {
      if (!f.toLowerCase().endsWith('.json')) continue
      const file = join(dir, f)
      const mtime = statSync(file).mtimeMs
      if (!best || mtime > best.mtime) best = { file, mtime }
    }
    return best ? { folder: `${appSlug(application)}/${appSlug(screen)}`, file: best.file } : undefined
  }

  ctx.tools.register(defineTool({
    name: 'humantoai_generate',
    description:
      'Build ONE screen. (For a whole application such as "build Reimbursement application" use humantoai_build_app, which plans and builds all its screens.) '
      + 'Turn a SHORT human request for a NEW screen (e.g. "User registration Form", "User Dashboard Screen") into the '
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
      application: {
        type: 'string',
        description: 'Only for ONE screen of a multi-screen application: the application\'s name (e.g. "Reimbursement Application"). Used with "screen".',
      },
      screen: {
        type: 'string',
        description: 'Only for ONE screen of a multi-screen application: the screen\'s name (e.g. "Employee Dashboard"). It is saved in <application>/<screen>/. Used with "application".',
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
      if (args.screen && !args.application) throw new Error('humantoai_generate: "screen" needs "application" (the application the screen belongs to).')
      const found = args.screen ? findScreenFile(args.application!, args.screen) : findExistingApp(config.tempDir, args.prompt)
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
      screen: {
        type: 'string',
        description: 'Optional, for an application with several screens: the screen to change (e.g. "Employee Dashboard"). With "application".',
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
    execute: (args, exec) => generate(args, exec, loadExisting(args.filePath ?? findLatestHumantoaiFile(config.tempDir, args.application, args.screen))),
  }))
  // --- multi-screen applications: plan the screens, then build each one into <application>/<screen>/ ---------------
  type ToolRunner = (e: { callId: string, name: string, arguments: unknown, signal: AbortSignal }) => Promise<{
    isError: boolean
    value?: unknown
    error?: unknown
    content: Array<{ text?: string }>
  }>
  const toolsApi = (ctx as unknown as { tools: { execute: ToolRunner } }).tools
  /** Run another tool of this harness and return its result value; a failed run throws with that tool's message. */
  async function step(name: string, args: Record<string, unknown>, signal: AbortSignal): Promise<Record<string, unknown>> {
    const r = await toolsApi.execute.call(toolsApi, { callId: `humantoai-${randomUUID()}`, name, arguments: args, signal })
    if (r.isError || !r.value || typeof r.value !== 'object') {
      const e = r.error
      const detail = e instanceof Error ? e.message : (typeof e === 'string' ? e : (e !== undefined ? JSON.stringify(e) : r.content.map(c => c.text ?? '').join(' ')))
      throw new Error(detail || 'the tool failed')
    }
    return r.value as Record<string, unknown>
  }

  /** Ask the model for the application's screens (repairing a malformed plan), save it, return it. */
  async function planApplication(request: string, model: string | undefined, signal: AbortSignal): Promise<AppPlan> {
    const targetModel = model ?? config.model
    const conversation: ChatMessage[] = [
      { role: 'system', content: PLAN_SYSTEM_PROMPT },
      { role: 'user', content: `Request: ${request}\n\nRespond with the JSON object only.` },
    ]
    const rounds = Math.max(0, Math.floor(config.maxRepairAttempts)) + 1
    let last = ''
    for (let round = 1; round <= rounds; round++) {
      const raw = await complete(config, targetModel, conversation, signal)
      try {
        return parsePlan(JSON.parse(extractJsonObject(raw)), request)
      } catch (cause) {
        last = cause instanceof Error ? cause.message : String(cause)
        conversation.push({ role: 'assistant', content: raw }, { role: 'user', content: `That plan is not valid: ${last}. Reply again with the complete JSON object only.` })
      }
    }
    throw new Error(`humantoai_plan: the model's screen plan stayed invalid after ${String(rounds)} attempt(s): ${last}`)
  }

  async function ensurePlan(request: string, replan: boolean | undefined, model: string | undefined, signal: AbortSignal): Promise<{ plan: AppPlan, reused: boolean }> {
    const existing = replan ? undefined : findPlan(config.tempDir, request)
    if (existing) return { plan: existing, reused: true }
    const plan = await planApplication(request, model, signal)
    // Planning the same application again keeps its folder: a saved plan of that name is replaced, never duplicated.
    savePlan(config.tempDir, plan)
    return { plan, reused: false }
  }

  const planRender = (_args: unknown, value: unknown) => {
    const v = value as { application?: string, screens?: Array<{ name: string, module: string, purpose: string, mvp: boolean }>, planFile?: string, reused?: boolean }
    const lines = (v.screens ?? []).map((s, i) => `${String(i + 1)}. ${s.name}${s.mvp ? ' *' : ''} [${s.module}] - ${s.purpose}`)
    return [{
      type: 'text' as const,
      text: `${v.reused ? 'Saved plan reused. ' : ''}Screen plan for "${String(v.application)}" (${String(lines.length)} screens, * = minimum set), saved to ${String(v.planFile)}:\n`
        + `${lines.join('\n')}\n\nNext: call humantoai_build_app to build these screens (optionally only some of them, by name).`,
    }]
  }

  ctx.tools.register(defineTool({
    name: 'humantoai_plan',
    description:
      'Plan the SCREENS of a whole application (never Login, Forgot Password or Reset Password: those are built into every application), e.g. "build Reimbursement application" -> Employee Dashboard, Create Reimbursement, '
      + 'My Reimbursements, Approval Dashboard, Admin Dashboard ... (usually 12-20). Saves the plan to <application>/plan.json and returns it; '
      + 'nothing is built yet. A plan that already exists is reused.',
    parameters: {
      prompt: { type: 'string', required: true, description: 'The application request exactly as the user said it, e.g. "build Reimbursement application".' },
      replan: { type: 'boolean', description: 'Only when the user asks for a new screen list. Default false: a saved plan is reused.' },
      model: { type: 'string', description: 'Optional model name override.' },
    },
    output: { schema: { type: 'json' }, render: planRender },
    async execute(args, exec) {
      const { plan, reused } = await ensurePlan(args.prompt, args.replan, args.model, exec.signal)
      return { ...plan, planFile: join(config.tempDir, plan.slug, 'plan.json'), reused }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'humantoai_build_app',
    description:
      'BUILD A WHOLE APPLICATION, one folder per screen. Use it for "build Reimbursement application" (a multi-screen application), not for a single screen. '
      + 'It plans the screens (or reuses the saved plan), then for each screen runs humantoai -> skeleton_maker -> uf_body_new -> uf_preview_new, saving to '
      + '<application>/<screen>/{humantoai,skeleton_maker,uf_body_new,uf_preview_new}/<uuid>.json. Screens that are already built are reused, so running it '
      + 'again continues where it stopped. "screens" builds only the named screens; "mvpOnly" builds just the minimum set. A screen that fails does not stop the others. '
      + 'To change one screen afterwards use humantoai_add / skeleton_maker_edit with "application" and "screen".',
    parameters: {
      prompt: { type: 'string', required: true, description: 'The application request exactly as the user said it, e.g. "build Reimbursement application".' },
      screens: { type: 'array', items: { type: 'string' }, description: 'Optional: build only these screens, by name (e.g. ["Login","Employee Dashboard"]). Default: every planned screen.' },
      mvpOnly: { type: 'boolean', description: 'Optional: only the minimum set of screens (marked * in the plan).' },
      replan: { type: 'boolean', description: 'Only when the user asks for a new screen list.' },
      regenerate: { type: 'boolean', description: 'Only when the user asks to rebuild screens that already exist.' },
      model: { type: 'string', description: 'Optional model name override.' },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => {
        const v = value as { application?: string, folder?: string, results?: Array<{ screen: string, ok: boolean, failedAt?: string, error?: string, previewUrl?: string, folder?: string, reused?: boolean }>, unknown?: string[], builtIn?: string[], notBuilt?: string[] }
        const rs = v.results ?? []
        const lines = rs.map(r => (r.ok
          ? `OK   ${r.screen}${r.reused ? ' (already built)' : ''}${r.previewUrl ? ` -> ${r.previewUrl}` : ''}`
          : `FAIL ${r.screen} (at ${String(r.failedAt)}): ${String(r.error).slice(0, 200)}`))
        const bad = rs.filter(r => !r.ok).length
        return [{
          type: 'text' as const,
          text: `Application "${String(v.application)}": ${String(rs.length - bad)} of ${String(rs.length)} screens built under ${String(v.folder)}.\n${lines.join('\n')}`
            + `${v.builtIn?.length ? `\nSkipped (built into every application): ${v.builtIn.join(', ')}.` : ''}`
            + `${v.unknown?.length ? `\nNot in the plan: ${v.unknown.join(', ')}.` : ''}`
            + `${v.notBuilt?.length ? `\nPlanned but not built this time: ${v.notBuilt.join(', ')} (call again with "screens" to build them).` : ''}`
            + `${bad ? '\nRun it again to retry the failed screens; finished ones are reused.' : ''}`,
        }]
      },
    },
    async execute(args, exec) {
      const { plan } = await ensurePlan(args.prompt, args.replan, args.model, exec.signal)
      const { screens, unknown, builtIn } = pickScreens(plan, args.screens, args.mvpOnly)
      if (!screens.length) throw new Error(`humantoai_build_app: nothing to build${unknown.length ? ` (not in the plan: ${unknown.join(', ')})` : ''}${builtIn.length ? ` (${builtIn.join(', ')} is built into every application and is never generated)` : ''}.`)
      const results: Array<Record<string, unknown>> = []
      for (const screen of screens) {
        if (exec.signal.aborted) throw new Error('humantoai_build_app: cancelled')
        let at = 'humantoai_generate'
        try {
          const regenerate = args.regenerate === true ? { regenerate: true } : {}
          const hum = await step('humantoai_generate', {
            prompt: `${screen.name} screen of the ${plan.application}: ${screen.purpose}`,
            application: plan.application,
            screen: screen.name,
            ...(args.model ? { model: args.model } : {}),
            ...regenerate,
          }, exec.signal)
          at = 'skeleton_maker_generate'
          const sk = await step('skeleton_maker_generate', { filePath: hum.filePath, ...regenerate }, exec.signal)
          // Already built and nothing changed since: its preview exists, so do not run (and record) it again.
          const done = join(dirname(dirname(String(sk.filePath))), 'uf_preview_new', basename(String(sk.filePath)))
          if (args.regenerate !== true && hum.reused === true && sk.reused === true && existsSync(done)) {
            let url: unknown
            try {
              const entries = JSON.parse(readFileSync(done, 'utf8')) as Array<{ previewUrl?: string }>
              url = Array.isArray(entries) ? entries.map(e => e.previewUrl).filter(Boolean).at(-1) : undefined
            } catch { /* no url to show */ }
            results.push({ screen: screen.name, ok: true, reused: true, folder: dirname(dirname(String(hum.filePath))), ...(url ? { previewUrl: url } : {}) })
            continue
          }
          at = 'uf_body_new_generate'
          const body = await step('uf_body_new_generate', { filePath: sk.filePath }, exec.signal)
          at = 'uf_preview_new_generate'
          const pv = await step('uf_preview_new_generate', { nodedata: body.filePath, prompt: `${args.prompt} - ${screen.name}` }, exec.signal)
          results.push({
            screen: screen.name, ok: true, folder: dirname(dirname(String(hum.filePath))),
            humantoai: hum.filePath, skeleton_maker: sk.filePath, uf_body_new: body.filePath, uf_preview_new: pv.filePath,
            ...(pv.previewUrl ? { previewUrl: pv.previewUrl } : {}),
          })
        } catch (cause) {
          if (exec.signal.aborted) throw cause
          results.push({ screen: screen.name, ok: false, failedAt: at, error: cause instanceof Error ? cause.message : String(cause) })
        }
      }
      const doneSlugs = new Set(screens.map(s => s.slug))
      return {
        application: plan.application,
        folder: join(config.tempDir, plan.slug),
        planFile: join(config.tempDir, plan.slug, 'plan.json'),
        results,
        unknown,
        builtIn,
        notBuilt: plan.screens.filter(s => !doneSlugs.has(s.slug)).map(s => s.name),
      }
    },
  }))
}
