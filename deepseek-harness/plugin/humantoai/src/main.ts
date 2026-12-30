import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { normalizeScreen } from './catalog.ts'
import type { Result } from './catalog.ts'
import { SYSTEM_PROMPT } from './system-prompt.ts'
import { appSlug, enrichScreen, findExistingApp, runIdOf } from './enrich.ts'
import { addModePrompt, extractPlacements, findLatestHumantoaiFile, loadExisting, mergeAdditions } from './add.ts'
import type { Existing, Placement } from './add.ts'
import { PLAN_SYSTEM_PROMPT, findPlan, namedScreens, parsePlan, pickScreens, planFile, requestedApp, savePlan, withScreens } from './plan.ts'
import type { AppPlan } from './plan.ts'
import { applyValues, componentsOf, copyToSkeleton, describeChanges, fillPrompt, setClassNames, worthFilling } from './props.ts'
import type { Change } from './props.ts'
import { ACCENTS, applyTheme, kept, themeFrom, themeOf } from './theme.ts'
import type { Theme } from './theme.ts'
import { addStyles, changeMessages, designMessages, parseStyles, styleParts } from './ai-style.ts'
import type { Messages, Part, Styles } from './ai-style.ts'
import { applicationDir, listScreens, placeOf, screenDir } from '../../shared/storage.ts'
import { addAndEvent, applyEventChanges, eventsPrompt, hasComponent, screensAround, triggerScreen } from './events.ts'
import { registerChangeRouting } from './route.ts'
import { findNewScreen } from './new-screen.ts'
import type { NewScreen } from './new-screen.ts'
import { asksForApplication, followUser, modelAsked, screenCount } from './asked.ts'
import { askChosenModel, followChosenModel, useFreeModal } from '../../shared/model.ts'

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
  /** After generating or adding components, ask the model once more for their prop values (options, placeholder ...). */
  fillProps: boolean
  /** Base folder. Files go below it by key, see shared/storage.ts: .../AFGK/<application>/AFK/<screen>/AFVK/v1/humantoai/. */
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
  fillProps: Schema.boolean().default(true),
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
  if (!useFreeModal()) return askChosenModel(messages, { tool: 'humantoai', signal, timeoutMs: config.timeoutMs, attempts: config.maxAttempts })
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
interface ExecCtx { signal: AbortSignal, agent?: unknown }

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
  const filled = value as { values?: Change[], valuesNote?: string }
  const { planNote } = value as { planNote?: string }
  if (planNote) notes.push(planNote)
  if (filled.values?.length) notes.push(`Property values set:\n${describeChanges(filled.values)}\n`)
  if (filled.valuesNote) notes.push(`Property values were left at their defaults (${filled.valuesNote}); humantoai_props can set them later.`)
  if (v.reused) notes.push(`This application already exists (folder "${String(v.application)}"), so its saved file is reused: no model call and no new file. To rebuild it from scratch, call again with regenerate=true.`)
  if (v.regenerated) notes.push(`Rebuilt the existing application "${String(v.application)}" and replaced its saved file (no extra file was created).`)
  for (const [k, labels] of Object.entries(v.extendedGroups ?? {})) notes.push(`Added ${labels.map(l => `"${l}"`).join(', ')} to the existing group "${k}".`)
  if (v.addedGroups?.length) notes.push(`Added new group(s): ${v.addedGroups.join(', ')}.`)
  if ((v.extendedGroups || v.addedGroups) && !v.reused && !v.regenerated) notes.push('Everything else is unchanged (same nodeIds, types and names).')
  return [{
    type: 'text' as const,
    text: `${notes.length ? `${notes.join(' ')}\n` : ''}humantoai result saved to ${String(v.filePath)} (${String(groups.length)} groups, ${String(controls)} controls: `
      + `${groups.map(([k, g]) => `${k}=${String(g.children?.length ?? 0)}`).join(', ')}).\n\n`
      + `Next: call skeleton_maker_generate with filePath = "${String(v.filePath)}" (the path string only; do not paste the JSON).`,
  }]
}

export function apply(ctx: Context, config: Config) {
  followChosenModel(ctx)
  registerChangeRouting(ctx, config.tempDir)
  const userSaid = followUser(ctx)

  /**
   * The humantoai file a change goes to. A small model sometimes makes up a "filePath" (the right folder, a wrong file
   * name, or the screen's skeleton file): such a path still says which screen is meant, so that screen's own file is used.
   */
  function targetFile(args: { filePath?: string, application?: string, screen?: string }): string {
    const given = args.filePath
    const path = given?.trim().replace(/^["']|["']$/g, '') ?? ''
    const place = path.startsWith('{') ? undefined : placeOf(path || undefined)
    const lost = place && (!existsSync(path) || basename(dirname(path)) !== 'humantoai') ? place : undefined
    if (given && !lost) return given
    return findLatestHumantoaiFile(config.tempDir, lost?.application ?? args.application, lost?.screen ?? args.screen)
  }
  /** A saved screen to change in place; save() also updates its skeleton when that one is current. */
  function openScreen(file: string) {
    const source = loadExisting(file).source ?? file
    const screen = JSON.parse(readFileSync(source, 'utf8')) as unknown
    const skeleton = join(dirname(dirname(source)), 'skeleton_maker', basename(source))
    // An older skeleton is out of date (components were added): leave it, skeleton_maker rebuilds it with the changes.
    const current = existsSync(skeleton) && statSync(skeleton).mtimeMs >= statSync(source).mtimeMs
    const save = (): void => {
      writeFileSync(source, JSON.stringify(screen, null, 2))
      if (!current) return
      const tree = JSON.parse(readFileSync(skeleton, 'utf8')) as unknown
      copyToSkeleton(screen, tree)
      const look = themeOf(screen)
      if (look) applyTheme(tree, screen, look)
      writeFileSync(skeleton, JSON.stringify(tree, null, 2)) // after the screen, so it stays the newer file
    }
    return { source, screen, save, skeletonPath: current ? skeleton : undefined }
  }

  /** The model's classes for a screen; a reply that is not usable is asked for once more. */
  async function chooseClasses(messages: Messages, parts: Part[], mayClear: boolean, model: string | undefined, signal: AbortSignal): Promise<Styles> {
    let problem = ''
    for (let round = 1; round <= 2; round++) {
      const raw = await complete(config, model ?? config.model, messages, signal)
      try {
        const styles = parseStyles(JSON.parse(extractJsonObject(raw)), parts, mayClear)
        if (Object.keys(styles.classes).length) return styles
        problem = 'named none of the ids with a usable class'
      } catch { problem = 'was not valid JSON' }
      messages = [...messages, { role: 'assistant', content: raw }, { role: 'user', content: `That reply ${problem}. Reply with only the JSON object.` }]
    }
    throw new Error(`the model's reply ${problem}`)
  }

  /** The skeleton a screen was built into, when there is one: what its parts look like now. */
  const builtTree = (skeletonPath: string | undefined): unknown =>
    (skeletonPath ? JSON.parse(readFileSync(skeletonPath, 'utf8')) as unknown : undefined)

  /** One model call for prop values; a reply that is not JSON is asked for once more. Writes them onto `screen`. */
  async function setValues(screen: unknown, request: string, onlyIds: Set<string> | undefined, model: string | undefined, signal: AbortSignal) {
    // Without onlyIds this is the user's own change request: offer every prop of every component and group.
    const everyProp = onlyIds === undefined
    const components = componentsOf(screen, onlyIds, everyProp)
    const conversation: ChatMessage[] = [{ role: 'user', content: fillPrompt(components, request, everyProp) }]
    for (let round = 1; ; round++) {
      const raw = await complete(config, model ?? config.model, conversation, signal)
      try {
        const reply: unknown = JSON.parse(extractJsonObject(raw))
        return applyValues(screen, reply)
      } catch (cause) {
        if (round >= 2) throw new Error(`the model's answer was not valid JSON: ${cause instanceof Error ? cause.message : String(cause)}`)
        conversation.push({ role: 'assistant', content: raw }, { role: 'user', content: 'Reply with the JSON object only.' })
      }
    }
  }

  /** One model round-trip loop. `existing` set = ADD MODE (merge into that application), else a brand-new screen. */
  async function generate(args: GenerateArgs, exec: ExecCtx, existing?: Existing, replaceFile?: { file: string, folder: string }) {
    const targetModel = modelAsked(args.model, userSaid(exec)) ?? config.model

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
          // The application is the AFGK, the screen the AFK; a one-screen application's screen carries its name.
          const application = appSlug(args.application ?? args.prompt)
          const appDir = existing?.appDir ?? screenDir(config.tempDir, application, args.screen ? appSlug(args.screen) : application)
          const dir = join(appDir, 'humantoai')
          mkdirSync(dir, { recursive: true })
          filePath = join(dir, `${runIdOf(screen)}.json`)
        }
        writeFileSync(filePath, JSON.stringify(screen, null, 2))
        // Second step: values for the (new) components. The screen is already saved, so a failure here is only a note.
        let values: { values?: Change[], valuesNote?: string } = {}
        if (config.fillProps) {
          const known = new Set(existing ? componentsOf(existing.screen).map(c => c.nodeId) : [])
          const fresh = componentsOf(screen).filter(c => !known.has(c.nodeId))
          if (worthFilling(fresh, args.prompt)) {
            try {
              const filled = await setValues(screen, args.prompt, new Set(fresh.map(c => c.nodeId)), modelAsked(args.model, userSaid(exec)), exec.signal)
              if (filled.changes.length) {
                writeFileSync(filePath, JSON.stringify(screen, null, 2))
                values = { values: filled.changes }
              }
            } catch (cause) {
              if (exec.signal.aborted) throw cause
              values = { valuesNote: (cause instanceof Error ? cause.message : String(cause)).slice(0, 200) }
            }
          }
        }
        return merged
          ? { ...screen, ...values, filePath, addedGroups: merged.addedKeys, extendedGroups: merged.extended }
          : { ...screen, ...values, filePath, ...(replaceFile ? { regenerated: true, application: replaceFile.folder } : {}) }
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
    const dir = join(screenDir(config.tempDir, appSlug(application), appSlug(screen)), 'humantoai')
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

  /**
   * The chat model sometimes answers "build X application" with humantoai_generate instead of humantoai_build_app.
   * The application still gets its plan.json, and the screen goes into that application's folder.
   */
  async function planFirst(args: GenerateArgs, sentence: string, signal: AbortSignal): Promise<{ args: GenerateArgs, note: string }> {
    const named = requestedApp(sentence)
    try {
      const { plan, wanted } = await ensurePlan(sentence, false, args.model, signal)
      // "Voter ID Dashboard" is the plan's "Voter Dashboard": compare without the application's own words
      const own = new Set(appSlug(plan.application).split('_'))
      const short = (name: string): string => appSlug(name).split('_').filter(w => !own.has(w)).join('_')
      const all = wanted.length ? pickScreens(plan, wanted).screens : plan.screens
      const hit = args.screen
        ? plan.screens.find(s => s.slug === appSlug(args.screen!)) ?? plan.screens.find(s => short(s.name) !== '' && short(s.name) === short(args.screen!))
        : undefined
      const screen = hit ?? (args.screen ? undefined : all.find(s => s.mvp) ?? all[0])
      let name = screen?.name ?? args.screen
      if (!screen && args.screen) savePlan(config.tempDir, withScreens(plan, [args.screen]))
      name ??= `${plan.application} Dashboard`
      return {
        args: { ...args, application: plan.application, screen: name, prompt: `${name} screen of the ${plan.application}${screen?.purpose ? `: ${screen.purpose}` : ''}` },
        note: `The application's screen list is saved to ${planFile(config.tempDir, plan.slug)}. Only the screen "${name}" is built by this call.`,
      }
    } catch (cause) {
      if (signal.aborted) throw cause
      // The screen is still wanted: build it, in the application's folder, and say the list is missing.
      return {
        args: { ...args, ...(named ? { application: named, screen: args.screen ?? `${named} Dashboard` } : {}) },
        note: `plan.json could not be made: ${(cause instanceof Error ? cause.message : String(cause)).slice(0, 200)}`,
      }
    }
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
        description: 'Only for ONE screen of a multi-screen application: the screen\'s name (e.g. "Employee Dashboard"). It is saved under AFGK/<application>/AFK/<screen>/. Used with "application".',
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
    async execute(given, exec) {
      let args: GenerateArgs = { ...given, ...(given.model ? { model: modelAsked(given.model, userSaid(exec)) } : {}) }
      let note: string | undefined
      const sentence = userSaid(exec) // none when another tool calls this one
      const fresh = sentence ? findNewScreen(config.tempDir, sentence, args) : undefined
      if (fresh) return newScreen(fresh, args.model, exec)
      if (sentence && asksForApplication(sentence)) ({ args, note } = await planFirst(args, sentence, exec.signal))
      const noted = <T extends object>(result: T): T => (note ? { ...result, planNote: note } : result)
      // One set of files per application: if it was already built, work with that file instead of making another.
      if (args.screen && !args.application) throw new Error('humantoai_generate: "screen" needs "application" (the application the screen belongs to).')
      const found = args.screen ? findScreenFile(args.application!, args.screen) : findExistingApp(config.tempDir, args.prompt)
      if (found && !args.regenerate) {
        return noted({ ...loadExisting(found.file).screen, filePath: found.file, reused: true, application: found.folder })
      }
      return noted(await generate(args, exec, undefined, found ? { file: found.file, folder: found.folder } : undefined))
    },
  }))

  /** A screen of its own in an existing application: its own folder, never merged into another screen. */
  async function newScreen(found: NewScreen, model: string | undefined, exec: ExecCtx) {
    const args: GenerateArgs = { prompt: found.prompt, application: found.application, screen: found.screen, ...(model ? { model } : {}) }
    const built = findScreenFile(found.application, found.screen)
    const result = built
      ? { ...loadExisting(built.file).screen, filePath: built.file, reused: true, application: built.folder }
      : await generate(args, exec)
    return { ...result, planNote: found.note }
  }

  ctx.tools.register(defineTool({
    name: 'humantoai_add',
    description:
      'NOT for a new screen ("i need a new screen ...", "add another screen"): use humantoai_generate with "application" and "screen" for that. '
      + 'ADD component(s) to the application the user is ALREADY working on (the one just generated), e.g. "add a back button near '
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
    async execute(args, exec) {
      const fresh = findNewScreen(config.tempDir, userSaid(exec) ?? args.prompt, args)
      if (fresh) return newScreen(fresh, modelAsked(args.model, userSaid(exec)), exec)
      return generate(args, exec, loadExisting(targetFile(args)))
    },
  }))
  ctx.tools.register(defineTool({
    name: 'humantoai_beautify',
    description:
      'IMPROVE THE LOOK of a screen that is already built. Use it for "give better UI", "make it look good", "improve the design", '
      + '"style this screen", "make it dark / green". An AI model designs the screen (cards, colours, headings, inputs, buttons) and the '
      + 'new preview is created: no further tool calls are needed. Components, sizes and positions do not change. '
      + 'For the look of particular components use humantoai_style.',
    parameters: {
      prompt: { type: 'string', required: true, description: 'What the user said, e.g. "give better UI" or "better UI in green, dark".' },
      application: { type: 'string', description: 'Optional application name. Omit to use the screen built most recently.' },
      screen: { type: 'string', description: 'Optional screen name, for an application with several screens. With "application".' },
      allScreens: { type: 'boolean', description: 'true = style every built screen of "application".' },
      accent: { type: 'string', description: `Optional main colour: ${ACCENTS.join(', ')}. Default: taken from the prompt, else indigo.` },
      remove: { type: 'boolean', description: 'true = take the theme off again (classes set by hand stay).' },
      filePath: { type: 'string', description: 'Optional exact humantoai file. Normally omitted.' },
      model: { type: 'string', description: 'Optional model name override.' },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => {
        const v = value as { theme?: string, screens?: Array<{ screen: string, styled?: number, previewUrl?: string, error?: string, note?: string }>, untouched?: string[] }
        const lines = (v.screens ?? []).map(r => (r.error
          ? `- ${r.screen}: failed (${r.error.slice(0, 200)})`
          : `- ${r.screen}: ${String(r.styled)} elements styled${r.previewUrl ? ` -> ${r.previewUrl}` : ''}${r.note ? ` (${r.note})` : ''}`))
        const rest = v.untouched?.length
          ? `\nNOT changed (say so; call again with allScreens=true to style them too): ${v.untouched.join(', ')}`
          : ''
        return [{ type: 'text', text: `${String(v.theme)}:\n${lines.join('\n')}${rest}\nGive the user only the links above, exactly as written.` }]
      },
    },
    async execute(args, exec) {
      let files: string[]
      if (args.allScreens) {
        if (!args.application) throw new Error('humantoai_beautify: allScreens needs "application".')
        files = listScreens(config.tempDir, appSlug(args.application))
          .flatMap(at => findScreenFile(args.application!, at.screen)?.file ?? [])
        if (!files.length) throw new Error(`humantoai_beautify: no built screens under ${applicationDir(config.tempDir, appSlug(args.application))}.`)
      } else files = [targetFile(args)]

      const theme = args.remove ? null : themeFrom(args.prompt, args.accent)
      const screens: Array<Record<string, unknown>> = []
      for (const file of files) {
        if (exec.signal.aborted) throw new Error('humantoai_beautify: cancelled')
        const opened = openScreen(file)
        const screenName = placeOf(opened.source)?.screen ?? basename(dirname(dirname(opened.source)))
        try {
          // Remember the choice on the screen itself: skeleton_maker re-applies it after later changes.
          const saved = opened.screen as Record<string, unknown>
          let look: Theme | null = theme
          let note: string | undefined
          if (theme) {
            const parts = styleParts(opened.screen, builtTree(opened.skeletonPath))
            try {
              const styles = await chooseClasses(designMessages(parts, args.prompt, theme), parts, false, modelAsked(args.model, userSaid(exec)), exec.signal)
              look = { ...theme, classes: styles.classes }
              note = `designed by the AI model${styles.left.length ? `; left out as they change size or position: ${styles.left.slice(0, 12).join(' ')}` : ''}`
            } catch (cause) {
              if (exec.signal.aborted) throw cause
              note = `the AI design failed, so the ready-made theme was used: ${(cause instanceof Error ? cause.message : String(cause)).slice(0, 300)}`
            }
          }
          if (look) saved.uiTheme = look
          else delete saved.uiTheme
          writeFileSync(opened.source, JSON.stringify(saved, null, 2))
          // Out of date or never built: build the skeleton first, then style it.
          const skeleton = opened.skeletonPath
            ?? String((await step('skeleton_maker_generate', { filePath: opened.source }, exec.signal)).filePath)
          const tree = JSON.parse(readFileSync(skeleton, 'utf8')) as unknown
          const styled = applyTheme(tree, opened.screen, look)
          writeFileSync(skeleton, JSON.stringify(tree, null, 2))
          const body = await step('uf_body_new_generate', { filePath: skeleton }, exec.signal)
          const pv = await step('uf_preview_new_generate', { nodedata: body.filePath, prompt: args.prompt }, exec.signal)
          screens.push({ screen: screenName, styled, ...(note ? { note } : {}), ...(pv.previewUrl ? { previewUrl: pv.previewUrl } : {}) })
        } catch (cause) {
          if (exec.signal.aborted) throw cause
          screens.push({ screen: screenName, error: cause instanceof Error ? cause.message : String(cause) })
        }
      }
      // Name the screens left alone, so the answer cannot claim the whole application was restyled.
      const application = placeOf(files[0])?.application
      const done = new Set(screens.map(r => r.screen))
      const untouched = args.allScreens || !application
        ? []
        : listScreens(config.tempDir, application).map(at => at.screen).filter(name => !done.has(name))
      return { theme: theme ? `Theme applied (${theme.accent}${theme.dark ? ', dark' : ''})` : 'Theme removed', screens, untouched }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'humantoai_style',
    description:
      'NEVER use this to align, arrange or move components ("same line", "same row", "same column", "side by side"): '
      + 'call skeleton_maker_edit for that, it changes the grid numbers. This tool only '
      + 'CHANGE THE LOOK (colours, text, borders, corners, shadow) of a component, a group or the whole screen of a screen that already exists, '
      + 'e.g. "make the Save button red with round corners" or "give the Save button !bg-red-400". Always pass the user\'s words as "prompt". '
      + 'Pass "classNames" ONLY when the user typed Tailwind classes: they are set exactly as typed ("!" is added). Never make classes up: '
      + 'leave "classNames" out and an AI model chooses them from "prompt". Nothing else changes. For "give better UI" use humantoai_beautify. '
      + 'Width and height classes (w-*, h-*, min-*, max-*) are ignored, and on groups / the screen also flex, grid and gap: '
      + 'the grid decides size and position (change them with skeleton_maker_edit). '
      + 'Then run uf_body_new_generate with the returned "skeletonPath", then uf_preview_new_generate (file paths only).',
    parameters: {
      prompt: { type: 'string', description: 'What the user said, e.g. "make the Save button red".' },
      component: { type: 'string', description: 'Label or name of the component or group, e.g. "Save" or "formgroup"; "screen" for the whole screen. Needed with "classNames".' },
      classNames: { type: 'string', description: 'Only Tailwind classes the user typed, e.g. "!bg-red-400 rounded-xl". Empty string removes the classes of "component".' },
      add: { type: 'boolean', description: 'With "classNames": true = add to the classes it already has. Default: replace them.' },
      model: { type: 'string', description: 'Optional model name override.' },
      application: { type: 'string', description: 'Optional application name. Omit to use the one built most recently.' },
      screen: { type: 'string', description: 'Optional screen name, for an application with several screens. With "application".' },
      filePath: { type: 'string', description: 'Optional exact humantoai file. Normally omitted.' },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => {
        const v = value as { filePath?: string, skeletonPath?: string, styled?: string[] }
        const next = v.skeletonPath
          ? `Next: call uf_body_new_generate with filePath = "${v.skeletonPath}", then uf_preview_new_generate with the filePath it returns.`
          : `Next: call skeleton_maker_generate with filePath = "${String(v.filePath)}", then uf_body_new_generate and uf_preview_new_generate.`
        return [{ type: 'text', text: `Classes set:\n${(v.styled ?? []).join('\n')}\n${next}` }]
      },
    },
    async execute(args, exec) {
      const file = openScreen(targetFile(args))
      const words = args.prompt?.trim() ?? ''
      // Classes count as typed when the sentence holds them; else the chat model made them up from a description.
      const said = words.toLowerCase()
      const mayClear = /\b(remove|reset|clear|undo|default|original|take (off|away))\b/i.test(words)
      const listed = args.classNames?.split(/\s+/).filter(Boolean)
      const typed = listed !== undefined && (!words || (listed.length === 0
        ? mayClear
        : listed.every(c => /-|^!?(rounded|shadow|border|underline|italic|uppercase|lowercase|capitalize|truncate)$/.test(c)
          && said.includes(c.replace(/!/g, '').toLowerCase()))))
      let styled: string[]
      if (typed) {
        if (!args.component) throw new Error('humantoai_style: "classNames" needs "component".')
        styled = setClassNames(file.screen, args.component, args.classNames!, args.add === true)
      } else {
        if (!words) throw new Error('humantoai_style: pass the user\'s words as "prompt", or typed classes as "classNames" with "component".')
        const parts = styleParts(file.screen, builtTree(file.skeletonPath))
        const styles = await chooseClasses(changeMessages(parts, words, args.component), parts, mayClear, modelAsked(args.model, userSaid(exec)), exec.signal)
          .catch((cause: unknown) => { throw new Error(`humantoai_style: nothing was changed, ${cause instanceof Error ? cause.message : String(cause)}`) })
        styled = addStyles(file.screen, parts, styles, (had, added) => [...kept(had, added), ...added])
        if (styles.left.length) styled.push(`(left out, the grid decides size and position: ${styles.left.slice(0, 12).join(' ')})`)
      }
      exec.signal.throwIfAborted()
      file.save()
      return { filePath: file.source, styled, ...(file.skeletonPath ? { skeletonPath: file.skeletonPath } : {}) }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'humantoai_props',
    description:
      'SET ANY PROPERTY of any component or group on a screen that already exists (button style, icon, pin, disabled, options, '
      + 'table settings, chart title, tooltip ...), e.g. "make Gender multi select with options male, female, '
      + 'other", "disable the Remarks text area", "add a tooltip on Save", "set the volume slider from 0 to 50", "progress theme danger at 80". '
      + 'Pass the user\'s words as-is in "prompt". No component is added, removed or moved. Then run uf_body_new_generate with the returned '
      + '"skeletonPath", then uf_preview_new_generate (file paths only). To ADD components use humantoai_add; for size/position use skeleton_maker_edit.',
    parameters: {
      prompt: { type: 'string', required: true, description: 'The property change, exactly as the user said it.' },
      application: { type: 'string', description: 'Optional application name. Omit to use the one built most recently.' },
      screen: { type: 'string', description: 'Optional screen name, for an application with several screens. With "application".' },
      filePath: { type: 'string', description: 'Optional exact humantoai file. Normally omitted.' },
      model: { type: 'string', description: 'Optional model name override.' },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => {
        const v = value as { filePath?: string, skeletonPath?: string, values?: Change[], ignored?: string[] }
        const next = v.skeletonPath
          ? `Next: call uf_body_new_generate with filePath = "${v.skeletonPath}", then uf_preview_new_generate with the filePath it returns.`
          : `Next: call skeleton_maker_generate with filePath = "${String(v.filePath)}", then uf_body_new_generate and uf_preview_new_generate.`
        return [{
          type: 'text',
          text: v.values?.length
            ? `Property values set in ${String(v.filePath)}:\n${describeChanges(v.values)}${v.ignored?.length ? `\nNot applicable, ignored: ${v.ignored.join(', ')}.` : ''}\n${next}`
            : `Nothing was changed${v.ignored?.length ? ` (not applicable: ${v.ignored.join(', ')})` : ''}. Name the component and the property to change.`,
        }]
      },
    },
    async execute(args, exec) {
      const file = openScreen(targetFile(args))
      const { changes, ignored } = await setValues(file.screen, args.prompt, undefined, modelAsked(args.model, userSaid(exec)), exec.signal)
      if (changes.length) file.save()
      return { filePath: file.source, values: changes, ignored, ...(file.skeletonPath ? { skeletonPath: file.skeletonPath } : {}) }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'humantoai_events',
    description:
      'SET WHAT HAPPENS on an event of a screen that already exists, e.g. "when Save is clicked, save the form and show a success message", '
      + '"when Submit is clicked in Create Form, open the Register Voter screen as a modal", "go to the View Status screen on Cancel", '
      + '"ask to confirm before Clear empties the form", "hide the Remarks box when Submit is clicked", "close the popup on Cancel", '
      + '"remove the click action of Save". Pass the user\'s words as-is in "prompt". If the sentence also asks to add the button first '
      + '("add a Get button near Save, when I click it open ..."), this tool adds it too: do not call humantoai_add for it. Creates the new '
      + 'preview itself: no further tool calls are needed. The preview shows the screen but does not run click actions.',
    parameters: {
      prompt: { type: 'string', required: true, description: 'What should happen, exactly as the user said it.' },
      application: { type: 'string', description: 'Optional application name. Omit to use the screen built most recently.' },
      screen: { type: 'string', description: 'Optional screen name: the screen holding the button or field, NOT a screen to be opened. With "application".' },
      filePath: { type: 'string', description: 'Optional exact humantoai file. Normally omitted.' },
      model: { type: 'string', description: 'Optional model name override.' },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => {
        const v = value as { changes?: string[], ignored?: string[], previewUrl?: string }
        const skipped = v.ignored?.length ? `\nNOT done (tell the user):\n${v.ignored.map(i => `- ${i}`).join('\n')}` : ''
        const text = v.changes?.length
          ? `Done:\n${v.changes.map(c => `- ${c}`).join('\n')}${skipped}${v.previewUrl ? `\nPreview: ${v.previewUrl}\nGive the user only this link, exactly as written. Say that the preview does not run click actions; they work in the real build.` : ''}`
          : `Nothing was changed. Name the component, the event and what should happen.${skipped}`
        return [{ type: 'text', text }]
      },
    },
    async execute(args, exec) {
      let found = targetFile(args)
      // "in Create Form, ..." names the screen to change, whatever else was passed
      const here = found === args.filePath ? undefined : triggerScreen(args.prompt, screensAround(config.tempDir, found))
      // the screen found in the list may still be in an older version: carry it into the working one
      const application = here && placeOf(here.file)?.application
      if (here && application) found = join(screenDir(config.tempDir, application, here.name), 'humantoai', basename(here.file))
      let file = openScreen(found)
      let request = args.prompt
      // "add a Get button ..., when I click it ...": a button that is not there yet is added first
      const wish = addAndEvent(args.prompt)
      const added = wish !== undefined && !hasComponent(file.screen, wish.name)
      if (added) {
        await step('humantoai_add', { prompt: wish.add, filePath: file.source }, exec.signal)
        file = openScreen(file.source)
        request = `${wish.event} (that is the ${wish.name} ${wish.kind})`
      }
      const screens = screensAround(config.tempDir, file.source).filter(s => s.folder !== dirname(dirname(resolve(file.source))))
      let changes: string[] = []
      let ignored: string[] = []
      try {
        const conversation: ChatMessage[] = [{ role: 'user', content: eventsPrompt(file.screen, request, screens) }]
        let reply: unknown
        for (let round = 1; reply === undefined; round++) {
          const raw = await complete(config, modelAsked(args.model, userSaid(exec)) ?? config.model, conversation, exec.signal)
          try {
            reply = JSON.parse(extractJsonObject(raw)) as unknown
          } catch (cause) {
            if (round >= 2) throw new Error(`humantoai_events: the model's answer was not valid JSON: ${cause instanceof Error ? cause.message : String(cause)}`)
            conversation.push({ role: 'assistant', content: raw }, { role: 'user', content: 'Reply with the JSON object only.' })
          }
        }
        ;({ changes, ignored } = applyEventChanges(file.screen, reply, request, screens))
      } catch (cause) {
        // the component is already saved: it still gets its preview, and the failed part is reported
        if (!added || exec.signal.aborted) throw cause
        ignored = [`the event, ask for it again: ${(cause instanceof Error ? cause.message : String(cause)).slice(0, 200)}`]
      }
      if (added) changes.unshift(`Added the ${wish.name} ${wish.kind}`)
      if (!changes.length) return { changes, ignored }
      exec.signal.throwIfAborted()
      file.save()
      // Out of date or never built: build the skeleton first.
      const skeleton = file.skeletonPath ?? String((await step('skeleton_maker_generate', { filePath: file.source }, exec.signal)).filePath)
      const body = await step('uf_body_new_generate', { filePath: skeleton }, exec.signal)
      const pv = await step('uf_preview_new_generate', { nodedata: body.filePath, prompt: args.prompt }, exec.signal)
      return { changes, ignored, ...(pv.previewUrl ? { previewUrl: pv.previewUrl } : {}) }
    },
  }))

  // --- multi-screen applications: plan the screens, then build each one into its own AFK folder ---------------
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

  /**
   * Screens the sentence lists are the screens: nothing else is planned or built. With no names, the planner lists
   * what the application needs. "wanted" is that list, empty when the request has no names.
   */
  async function ensurePlan(request: string, replan: boolean | undefined, model: string | undefined, signal: AbortSignal, asked: string[] = []): Promise<{ plan: AppPlan, reused: boolean, wanted: string[] }> {
    const app = requestedApp(request)
    const existing = replan ? undefined : findPlan(config.tempDir, app ?? request)
    // the caller's own list counts only for an application that has no plan yet
    const said = namedScreens(request)
    const wanted = said.length ? said : existing ? [] : asked
    if (wanted.length) {
      const base: AppPlan = existing
        ?? (app ? { application: app, slug: appSlug(app), screens: [], listed: true } : { ...await planApplication(request, model, signal), screens: [], listed: true })
      const plan = withScreens(base, wanted)
      if (plan.screens.length) savePlan(config.tempDir, plan)
      return { plan, reused: Boolean(existing), wanted }
    }
    if (existing && !existing.listed) return { plan: existing, reused: true, wanted }
    const planned = await planApplication(request, model, signal)
    // so far the application had only the screens the user listed: keep those and add the rest
    const plan = existing ? { ...withScreens(existing, []), listed: false, screens: [...existing.screens, ...planned.screens.filter(p => !existing.screens.some(s => s.slug === p.slug))] } : planned
    // Planning the same application again keeps its folder: a saved plan of that name is replaced, never duplicated.
    savePlan(config.tempDir, plan)
    return { plan, reused: false, wanted }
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
      + 'My Reimbursements, Approval Dashboard, Admin Dashboard ... (usually 12-20). Saves the plan as plan.json in the application\'s folder and returns it; '
      + 'nothing is built yet. A plan that already exists is reused.',
    parameters: {
      prompt: { type: 'string', required: true, description: 'The application request exactly as the user said it, e.g. "build Reimbursement application".' },
      replan: { type: 'boolean', description: 'Only when the user asks for a new screen list. Default false: a saved plan is reused.' },
      model: { type: 'string', description: 'Optional model name override.' },
    },
    output: { schema: { type: 'json' }, render: planRender },
    async execute(args, exec) {
      const { plan, reused } = await ensurePlan(args.prompt, args.replan, modelAsked(args.model, userSaid(exec)), exec.signal)
      return { ...plan, planFile: planFile(config.tempDir, plan.slug), reused }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'humantoai_build_app',
    description:
      'BUILD A WHOLE APPLICATION, one folder per screen. Use it for "build Reimbursement application" (a multi-screen application), not for a single screen. '
      + 'When the request lists screens ("... with Dashboard, Add Student and Report screens") ONLY those are built; the tool reads the names from "prompt" itself. '
      + 'Otherwise it plans the screens (or reuses the saved plan), then for each screen runs humantoai -> skeleton_maker -> uf_body_new -> uf_preview_new, saving to '
      + 'the application\'s key folder (.../AFGK/<application>/AFK/<screen>/AFVK/v1/{humantoai,skeleton_maker,uf_body_new,uf_preview_new}/<uuid>.json). Screens that are already built are reused, so running it '
      + 'again continues where it stopped. "screens" builds only the named screens; "mvpOnly" builds just the minimum set. A screen that fails does not stop the others. '
      + 'To change one screen afterwards use humantoai_add / skeleton_maker_edit with "application" and "screen".',
    parameters: {
      prompt: { type: 'string', required: true, description: 'The application request exactly as the user said it, e.g. "build Reimbursement application".' },
      screens: { type: 'array', items: { type: 'string' }, description: 'Optional: build only these screens, by name (e.g. ["Employee Dashboard"]). Not needed when "prompt" already lists them. Default: every planned screen.' },
      mvpOnly: { type: 'boolean', description: 'Optional: only the minimum set of screens (marked * in the plan).' },
      replan: { type: 'boolean', description: 'Only when the user asks for a new screen list.' },
      regenerate: { type: 'boolean', description: 'Only when the user asks to rebuild screens that already exist.' },
      model: { type: 'string', description: 'Optional model name override.' },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => {
        const v = value as { application?: string, folder?: string, results?: Array<{ screen: string, ok: boolean, failedAt?: string, error?: string, previewUrl?: string, folder?: string, reused?: boolean }>, unknown?: string[], builtIn?: string[], notBuilt?: string[], onlyListed?: boolean, onlyCount?: number }
        const rs = v.results ?? []
        const lines = rs.map(r => (r.ok
          ? `OK   ${r.screen}${r.reused ? ' (already built)' : ''}${r.previewUrl ? ` -> ${r.previewUrl}` : ''}`
          : `FAIL ${r.screen} (at ${String(r.failedAt)}): ${String(r.error).slice(0, 200)}`))
        const bad = rs.filter(r => !r.ok).length
        return [{
          type: 'text' as const,
          text: `Application "${String(v.application)}": ${String(rs.length - bad)} of ${String(rs.length)} screens built under ${String(v.folder)}.\n${lines.join('\n')}`
            + `${v.onlyListed ? '\nOnly the screens named in the request were built. Do not build others unless the user asks.' : ''}`
            + `${v.onlyCount === undefined ? '' : `\nThe user asked for ${String(v.onlyCount)} screen(s) only. Do not build others unless the user asks.`}`
            + `${v.builtIn?.length ? `\nSkipped (built into every application): ${v.builtIn.join(', ')}.` : ''}`
            + `${v.unknown?.length ? `\nNot in the plan: ${v.unknown.join(', ')}.` : ''}`
            + `${v.notBuilt?.length ? `\nPlanned but not built this time: ${v.notBuilt.join(', ')} (call again with "screens" to build them).` : ''}`
            + `${bad ? '\nRun it again to retry the failed screens; finished ones are reused.' : ''}`,
        }]
      },
    },
    async execute(args, exec) {
      const model = modelAsked(args.model, userSaid(exec))
      // The chat model shortens requests: what the user typed about this application still counts.
      const sentence = userSaid(exec)
      const app = (text: string): string => (requestedApp(text) ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
      const own = sentence && (!app(sentence) || app(sentence) === app(args.prompt)) ? sentence : undefined
      const request = own && namedScreens(own).length && !namedScreens(args.prompt).length ? own : args.prompt
      // "a new screen in this application" builds that one screen, not a new or a whole application
      const fresh = sentence ? findNewScreen(config.tempDir, sentence) : undefined
      const { plan, wanted } = fresh ? { plan: fresh.plan, wanted: [fresh.screen] } : await ensurePlan(request, args.replan, model, exec.signal, args.screens)
      const picked = wanted.length ? pickScreens(plan, wanted) : pickScreens(plan, args.screens, args.mvpOnly)
      const { unknown, builtIn } = picked
      // "with only one screen": the first of the plan's main screens. Screens the user named are not cut.
      const count = namedScreens(request).length ? undefined : screenCount(own ?? args.prompt) ?? screenCount(args.prompt)
      const limited = count !== undefined && picked.screens.length > count
      const screens = limited ? [...picked.screens].sort((a, b) => Number(b.mvp) - Number(a.mvp)).slice(0, count) : picked.screens
      if (!screens.length) throw new Error(`humantoai_build_app: nothing to build${unknown.length ? ` (not in the plan: ${unknown.join(', ')})` : ''}${builtIn.length ? ` (${builtIn.join(', ')} is built into every application and is never generated)` : ''}.`)
      const results: Array<Record<string, unknown>> = []
      for (const screen of screens) {
        if (exec.signal.aborted) throw new Error('humantoai_build_app: cancelled')
        let at = 'humantoai_generate'
        try {
          const regenerate = args.regenerate === true ? { regenerate: true } : {}
          const hum = await step('humantoai_generate', {
            prompt: `${screen.name} screen of the ${plan.application}${screen.purpose ? `: ${screen.purpose}` : ''}`,
            application: plan.application,
            screen: screen.name,
            ...(model ? { model } : {}),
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
        folder: applicationDir(config.tempDir, plan.slug),
        planFile: planFile(config.tempDir, plan.slug),
        results,
        unknown,
        builtIn,
        // not offered when the user listed or counted the screens: the chat model would go on and build them
        notBuilt: wanted.length || count !== undefined ? [] : plan.screens.filter(s => !doneSlugs.has(s.slug)).map(s => s.name),
        ...(wanted.length ? { onlyListed: true } : {}),
        ...(!wanted.length && count !== undefined ? { onlyCount: count } : {}),
      }
    },
  }))
}
