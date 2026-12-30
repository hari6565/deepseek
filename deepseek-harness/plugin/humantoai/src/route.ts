import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-tools'
import { createUserMessage } from '../../../packages/llm/llm/src/message.ts'
import { listScreens, type SavedScreen } from '../../shared/storage.ts'
import { namedScreen } from './events.ts'

// A small chat model answers "when I click Submit Claim, open ... as a modal" with one question after another, or
// searches its own folder, although the screen tools find the screen and the component themselves. So the plugin
// recognises a change to a built screen, tells the model which call to make, and refuses questions and file searches
// until a screen tool has been called.

/** Tools that only delay the answer. */
const DETOURS = new Set(['ask_user_question', 'glob', 'grep', 'read', 'pwsh', 'bash'])
/** Tools that would build a screen again instead of changing it. */
const REBUILD = new Set(['humantoai_generate', 'humantoai_build_app', 'humantoai_plan', 'skeleton_maker_generate'])
const SCREEN_TOOL = /^(humantoai|skeleton_maker|screenshot_to_ui|uf_)/
/** After this many refusals the model is left alone, so it cannot loop. */
const MAX_REFUSALS = 4

const EVENT = /\b(when|on|after)\b[^.]*\b(click\w*|tap\w*|press\w*|select(s|ed|ing)?|chang(e|es|ed))\b|\b(click\w*|tap\w*|press\w*)\b[^.]*\b(open|show|go|navigate|route|redirect|toast|modal|disable|enable|hide|save|clear|close)\b/i
/** Ways to describe an event without "when I click": a row, a picked option, a remembered value, a file. */
const INDIRECT = /\b(when|after|once)\b[^.]*\b(picks?|chooses?|loads|saving|upload\w*)\b|\brow\b[^.]*\b(click\w*|select\w*)\b|\bclick\w*\b[^.]*\brow\b|\bremember\s+(the|this|that|my)\b|\bremembered\b|\bdepends?\s+on\b|\b(each|every|per)\s+(image|document)\b|\buploaded\s+file\s*names?\b|\bserver\s+(answer|response)\b|\bbefore\s+the\s+final\s+save\b|\bdata\b[^.]*\bfrom\b[^.]*\btable\b/i
const CHANGE = /\b(open|implement|add|remove|delete|move|make|change|edit|set|show|hide|disable|enable|rename|need|want|have to|give|try|style|better|improve|align|increase|reduce|wider|smaller|bigger)\b/i
const QUESTION = /^\s*(what|why|how|where|which|who|is|are|does|did|tell|list|explain)\b/i
const NEW_WORK = /\b(build|generate)\b|\bcreate\b[^.]*\bapplication\b|\bnew\s+screen\b/i
/** "same row / same column" is answered by skeleton_maker itself. */
const ALIGN = /same\s*(line|row|col)/i

export interface ChangeHit { kind: 'event' | 'change', at?: SavedScreen }

const words = (name: string): string => name.split(/[^a-z0-9]+/i).filter(Boolean).join('[\\s_-]*')

/** When two applications have a screen of that name: the one in the sentence, else the one written last. */
function pick(found: SavedScreen[], text: string): SavedScreen | undefined {
  const age = (s: SavedScreen): number => {
    try { return Math.max(0, ...readdirSync(join(s.dir, 'humantoai')).map(f => statSync(join(s.dir, 'humantoai', f)).mtimeMs)) } catch { return 0 }
  }
  const said = (s: SavedScreen): number => (new RegExp(words(s.application), 'i').test(text) ? 1 : 0)
  return [...found].sort((a, b) => said(b) - said(a) || age(b) - age(a))[0]
}

/** Is the sentence a change to a screen that is already built, and which screen? */
export function findChange(tempDir: string, text: string): ChangeHit | undefined {
  const screens = listScreens(tempDir)
  if (!screens.length || QUESTION.test(text) || ALIGN.test(text)) return undefined
  // screen names are taken out first: "Create Form" is a screen, not a request to create
  const rest = screens.reduce((t, s) => t.replace(new RegExp(words(s.screen), 'gi'), 'it'), text)
  if (NEW_WORK.test(rest)) return undefined
  // "in Employee Dashboard ..." names the screen holding the component; "open X screen" names a target
  const here = screens.filter(s => namedScreen(text, s.screen))
  const indirect = INDIRECT.test(rest)
  if (EVENT.test(rest) || indirect) {
    const at = pick(here, text)
    return at || indirect || /\b(button|field|screen|dropdown|checkbox|modal|toast|message|table|row)\b/i.test(rest) ? { kind: 'event', ...(at ? { at } : {}) } : undefined
  }
  const named = here.length ? here : screens.filter(s => new RegExp(`${words(s.screen)}["'”’]?\\s+screen\\b`, 'i').test(text))
  const at = pick(named, text)
  return at && CHANGE.test(rest) ? { kind: 'change', at } : undefined
}

export function reminderFor(hit: ChangeHit, sentence: string): string {
  const args = JSON.stringify({ prompt: sentence, ...(hit.at ? { application: hit.at.application, screen: hit.at.screen } : {}) })
  const rule = 'The tools find the screen, the component and the files themselves: do not ask the user which screen, '
    + 'which ID or which event type, do not search for or read files, and do not pass "filePath".'
  if (hit.kind === 'event') {
    return [
      'This sets what happens on an event of a screen that is already built.',
      rule,
      `Call humantoai_events now with ${args}`,
      'It creates the preview itself. Reply with its result.',
    ].join('\n')
  }
  return [
    'This is a change to a screen that is already built.',
    rule,
    `Call the ONE tool that fits, with ${args}`,
    '- what happens on a click or a selection: humantoai_events',
    '- size or position: skeleton_maker_edit',
    '- add a component: humantoai_add',
    '- a property (options, disabled, tooltip, table settings): humantoai_props',
    '- "better UI", colours: humantoai_beautify',
    '- the look of particular components, or Tailwind classes the user typed: humantoai_style',
    'Then do the next step that tool\'s result names.',
  ].join('\n')
}

export function registerChangeRouting(ctx: Context, tempDir: string): void {
  // per agent: set from the user's request until a screen tool has been called
  const active = new WeakMap<object, { hit: ChangeHit, refused: number }>()

  ctx.on('agent/pre-step', async ({ agent }, next) => {
    const decision = await next()
    if (decision.kind === 'reject') return decision
    const typed = decision.messages.filter(m => m.source.kind === 'user')
    if (!typed.length) return decision // a later step of the same request
    const sentence = typed.flatMap(m => m.content.map(c => (c.type === 'text' ? c.text : ''))).join(' ').trim()
    let hit: ChangeHit | undefined
    try { hit = findChange(tempDir, sentence) } catch { hit = undefined }
    if (!hit) {
      active.delete(agent)
      return decision
    }
    active.set(agent, { hit, refused: 0 })
    return {
      ...decision,
      messages: [
        ...decision.messages,
        createUserMessage({
          content: [{ type: 'text', text: reminderFor(hit, sentence) }],
          source: { kind: 'plugin', plugin: 'humantoai', form: 'instructions' },
        }),
      ],
    }
  })

  ctx.on('tools/pre-execute', (exec, next) => {
    const state = exec.agent ? active.get(exec.agent) : undefined
    if (!exec.agent || !state) return next()
    const { kind } = state.hit
    const wrong = DETOURS.has(exec.name) || REBUILD.has(exec.name) || (kind === 'event' && SCREEN_TOOL.test(exec.name) && exec.name !== 'humantoai_events')
    if (!wrong) {
      if (SCREEN_TOOL.test(exec.name)) active.delete(exec.agent) // from here on the model works with that tool's result
      return next()
    }
    if (++state.refused > MAX_REFUSALS) {
      active.delete(exec.agent)
      return next()
    }
    const call = kind === 'event' ? 'humantoai_events' : 'the screen tool that fits the request'
    return Promise.resolve({
      kind: 'deny' as const,
      reason: `${exec.name} is not needed here. Call ${call} now with the user's sentence as "prompt"`
        + `${state.hit.at ? `, "application": "${state.hit.at.application}", "screen": "${state.hit.at.screen}"` : ''} and no "filePath".`,
    })
  })
}
