import { cellHeightOf, GRID } from './build.ts'
import type { Cell, LayoutPlan, Rows } from './build.ts'
import type { Group, ParsedScreen } from './input.ts'
import { askChosenModel, useFreeModal } from '../../shared/model.ts'

// The layout model. Its ONLY job is the arrangement of the controls on the 24-column grid:
// which controls share a row and which columns each one covers. It never sees or changes ids,
// names, types or labels; build.ts turns the arrangement into exact grid coordinates. Anything the
// model gets wrong is caught by validateLayout and, if it cannot be repaired, that group falls back
// to the built-in rule layout.

export interface LayoutConfig {
  apiUrl: string
  apiKey: string
  model: string
  temperature: number
  /** Per model attempt. */
  timeoutMs: number
  maxTokens: number
  maxAttempts: number
  maxRepairAttempts: number
}

export interface LayoutOutcome {
  plan: LayoutPlan
  /** Groups the model arranged. */
  aiGroups: string[]
  /** Groups that use the built-in rule layout, with the reason. */
  ruleGroups: Array<{ group: string, reason: string }>
}

export const LAYOUT_SYSTEM_PROMPT = `You are the UI layout engine of a low-code screen builder. You do NOT choose components: the list of controls is fixed. Your ONLY job is to arrange them on a grid so the screen looks tidy and professional.

GRID
- Each group is a container with 24 columns. Cells may use columns 2 to 23 only: a cell is [item, col, span] where "col" is its first column (>= 2) and "span" its width in columns (>= 2), with col + span <= 24. That is 22 usable columns.
- Rows stack top to bottom. Controls in the same row sit side by side and are top aligned. Within a row list the cells left to right, never overlapping, and leave at least 1 empty column between neighbours.
- Every control (item number) must appear EXACTLY ONCE, and the controls must stay in their original order from top-left to bottom-right (item numbers ascend as you read rows left to right, top to bottom).
- A control marked (+label) is an input that already carries its own label above it; place it as ONE cell.

GOOD LAYOUT
- Headings: label / text / divider / title -> own row, full width: [i, 2, 22]. A title may share a row with a small avatar or icon, e.g. avatar [i,2,4] and title [j,7,17].
- Form fields (textinput, dropdown, datepicker ...): normally TWO per row on a shared pair of columns: [a,2,10] and [b,14,10]. Long content (address, description, notes, comments) and textareas, uploaders, viewers: full width [i,2,22]. If a row would have a single field left over, give it the full width or pair it with a neighbour; do not leave odd gaps.
- Buttons: side by side in ONE row, each 4 to 6 columns wide, same width, left aligned (or right aligned for the primary action bar), e.g. [a,2,5] [b,8,5] [c,14,5].
- KPI cards / tiles: 3 or 4 per row with EQUAL spans filling the width, e.g. four cards [a,2,5] [b,8,5] [c,14,5] [d,20,4]; three cards span 7 each at cols 2, 10, 18.
- Charts: two per row with equal spans (10-11 each), or one full width row if there is a single chart; a lone third chart goes full width.
- Icons / avatars: small (span 3 to 4), in the same row as the heading they belong to.
- Keep the same columns for the same kind of control down the screen so the edges line up; make equal controls in a row equal width.
- Related controls stay close; do not scatter.

OUTPUT -- ONLY one JSON object, no prose, no markdown fences:
{"groups":{"<groupname>":[ [[item,col,span],[item,col,span]], [[item,col,span]] ], ...}}
Each group is a list of rows; each row is a list of [item,col,span] triples. Include EVERY group you are given, using the exact group name.`

/** The user message: every arrangeable group with its numbered controls. */
export function layoutPrompt(screen: ParsedScreen): string {
  const blocks = screen.groups.filter(g => g.kind !== 'table').map((g) => {
    const lines = g.items.map((it, i) => {
      const label = it.label ?? it.name.replace(/_/g, ' ')
      const withLabel = ['textinput', 'textarea', 'richtexteditor', 'pininput', 'combobox', 'dropdown', 'datepicker', 'timepicker', 'dateandtime', 'slider', 'radiogroup', 'documentuploader', 'documentuploadpanel', 'signature'].includes(it.type) ? ' (+label)' : ''
      return `  ${String(i)}: ${it.type}${withLabel} "${label}" [height ${String(cellHeightOf(it))}]`
    })
    return `Group "${g.name}"${g.kind ? ` (${g.kind})` : ''}:\n${lines.join('\n')}`
  })
  const tables = screen.groups.filter(g => g.kind === 'table').map(g => g.name)
  return [
    'Arrange these controls. Groups appear on screen in this order, top to bottom:',
    '',
    blocks.join('\n\n'),
    tables.length ? `\n(Table groups ${tables.map(t => `"${t}"`).join(', ')} are laid out automatically; do not include them.)` : '',
    '\nReply with the JSON object only.',
  ].join('\n')
}

type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)

export interface Validated {
  /** Rows of every group that passed. */
  plan: LayoutPlan
  /** Per group that failed: why (used to ask the model to repair, then as the fallback reason). */
  errors: Record<string, string[]>
}

/** Checks the model's arrangement against everything build.ts relies on. */
export function validateLayout(screen: ParsedScreen, raw: unknown): Validated {
  const plan: LayoutPlan = {}
  const errors: Record<string, string[]> = {}
  const groups = isObj(raw) && isObj(raw.groups) ? raw.groups : undefined
  for (const g of screen.groups) {
    if (g.kind === 'table') continue
    const problems = checkGroup(g, groups?.[g.name])
    if (!groups) errors[g.name] = ['the reply has no "groups" object']
    else if (problems.length) errors[g.name] = problems
    else plan[g.name] = toRows(groups[g.name] as unknown[][][])
  }
  return { plan, errors }
}

const toRows = (raw: unknown[][][]): Rows =>
  raw.map(row => row.map(([index, col, span]): Cell => ({ index: index as number, colStart: col as number, colEnd: (col as number) + (span as number) })))

function checkGroup(g: Group, raw: unknown): string[] {
  const p: string[] = []
  if (raw === undefined) return ['missing: arrange this group too']
  if (!Array.isArray(raw) || raw.length === 0) return ['must be a non-empty list of rows']
  const seen: number[] = []
  raw.forEach((row, r) => {
    const at = `row ${String(r)}`
    if (!Array.isArray(row) || row.length === 0) { p.push(`${at}: must be a non-empty list of [item,col,span]`); return }
    let lastEnd = 0
    row.forEach((cell: unknown, c) => {
      const w = `${at} cell ${String(c)}`
      if (!Array.isArray(cell) || cell.length !== 3 || !cell.every(n => Number.isInteger(n))) { p.push(`${w}: must be [item,col,span] of integers`); return }
      const [item, col, span] = cell as number[]
      if (item < 0 || item >= g.items.length) { p.push(`${w}: item ${String(item)} does not exist (0..${String(g.items.length - 1)})`); return }
      if (col < GRID.colStart) p.push(`${w}: col ${String(col)} < ${String(GRID.colStart)}`)
      if (span < GRID.minSpan) p.push(`${w}: span ${String(span)} < ${String(GRID.minSpan)}`)
      if (col + span > GRID.colEnd) p.push(`${w}: col+span ${String(col + span)} exceeds ${String(GRID.colEnd)}`)
      if (c > 0 && col < lastEnd + 1) p.push(`${w}: overlaps or touches the previous cell (keep 1 empty column; list cells left to right)`)
      lastEnd = col + span
      seen.push(item)
    })
  })
  for (let i = 0; i < g.items.length; i++) {
    const n = seen.filter(x => x === i).length
    if (n !== 1) p.push(`item ${String(i)} (${g.items[i].name}) appears ${String(n)} times; it must appear exactly once`)
  }
  if (p.length === 0 && seen.some((v, i) => i > 0 && v < seen[i - 1])) p.push('items are out of order; keep ascending item numbers reading left to right, top to bottom')
  return p
}

// --- model call ----------------------------------------------------------------

export interface ChatMessage { role: 'system' | 'user' | 'assistant', content: string }
interface ChatResponse { model?: string, choices?: Array<{ finish_reason?: string, message?: { content?: string | null } }> }

const chatUrl = (base: string): string => {
  const t = base.replace(/\/+$/, '')
  return t.endsWith('/chat/completions') ? t : `${t}/chat/completions`
}

/** One model call; each attempt has its own timeout, and timeouts / 429 / 5xx / empty replies are retried. */
export async function complete(cfg: LayoutConfig, messages: ChatMessage[], signal: AbortSignal): Promise<string> {
  if (!useFreeModal()) return askChosenModel(messages, { tool: 'skeleton_maker', signal, timeoutMs: cfg.timeoutMs, attempts: cfg.maxAttempts })
  const endpoint = chatUrl(cfg.apiUrl)
  const maxAttempts = Math.max(1, Math.floor(cfg.maxAttempts))
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const last = attempt === maxAttempts
    const ac = new AbortController()
    const forward = () => ac.abort(signal.reason)
    if (signal.aborted) forward()
    else signal.addEventListener('abort', forward)
    let timedOut = false
    const timer = setTimeout(() => { timedOut = true; ac.abort() }, cfg.timeoutMs)
    const done = () => { clearTimeout(timer); signal.removeEventListener('abort', forward) }
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
        body: JSON.stringify({ model: cfg.model, temperature: cfg.temperature, ...(cfg.maxTokens > 0 ? { max_tokens: cfg.maxTokens } : {}), messages }),
        signal: ac.signal,
      })
      if (!res.ok) {
        if (!last && (res.status === 429 || res.status >= 500)) { await new Promise(r => setTimeout(r, 1500 * attempt)); continue }
        const body = await res.text().catch(() => '')
        throw new Error(`model API responded ${String(res.status)} ${res.statusText}${body ? `: ${body.slice(0, 300)}` : ''}`)
      }
      const data = await res.json() as ChatResponse
      const choice = data.choices?.[0]
      const content = choice?.message?.content
      if (typeof content === 'string' && content.length > 0 && choice?.finish_reason !== 'length') return content
      if (last) throw new Error(`model returned ${choice?.finish_reason === 'length' ? 'a truncated reply' : 'no content'} on all ${String(maxAttempts)} attempts`)
    } catch (cause) {
      if (signal.aborted) throw cause
      if (timedOut) {
        if (!last) continue
        throw new Error(`model "${cfg.model}" did not answer within ${String(cfg.timeoutMs)}ms on any of ${String(maxAttempts)} attempts`)
      }
      throw cause instanceof Error ? cause : new Error(String(cause))
    } finally {
      done()
    }
  }
  throw new Error('unreachable')
}

export function parseJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/, '$1')
  try { return JSON.parse(t) } catch { /* fall through to substring */ }
  const a = t.indexOf('{'), b = t.lastIndexOf('}')
  return JSON.parse(a !== -1 && b > a ? t.slice(a, b + 1) : t)
}

/**
 * Ask the model to arrange the screen. Groups it gets right are used; groups still wrong after the
 * repair rounds fall back to the rule layout. Throws only when no usable answer was obtained at all.
 */
export async function requestLayout(cfg: LayoutConfig, screen: ParsedScreen, signal: AbortSignal): Promise<LayoutOutcome> {
  const arrangeable = screen.groups.filter(g => g.kind !== 'table')
  if (arrangeable.length === 0) return { plan: {}, aiGroups: [], ruleGroups: [] }
  const conversation: ChatMessage[] = [
    { role: 'system', content: LAYOUT_SYSTEM_PROMPT },
    { role: 'user', content: layoutPrompt(screen) },
  ]
  const rounds = Math.max(0, Math.floor(cfg.maxRepairAttempts)) + 1
  let best: Validated | undefined
  let lastProblem = ''
  for (let round = 1; round <= rounds; round++) {
    const raw = await complete(cfg, conversation, signal)
    let parsed: unknown
    try { parsed = parseJson(raw) } catch (cause) {
      lastProblem = `the reply was not valid JSON (${cause instanceof Error ? cause.message : String(cause)})`
      conversation.push({ role: 'assistant', content: raw }, { role: 'user', content: `${lastProblem}. Reply again with the JSON object only.` })
      continue
    }
    const v = validateLayout(screen, parsed)
    // keep the attempt that got the most groups right
    if (!best || Object.keys(v.plan).length >= Object.keys(best.plan).length) best = v
    const bad = Object.entries(v.errors)
    if (bad.length === 0) break
    lastProblem = bad.map(([g, e]) => `${g}: ${e[0]}`).join('; ')
    if (round < rounds) {
      conversation.push(
        { role: 'assistant', content: raw },
        { role: 'user', content: `Fix these problems and reply with the COMPLETE JSON object again:\n${bad.map(([g, e]) => `- group "${g}": ${e.slice(0, 6).join('; ')}`).join('\n')}` },
      )
    }
  }
  if (!best) throw new Error(lastProblem || 'the model gave no usable layout')
  return {
    plan: best.plan,
    aiGroups: Object.keys(best.plan),
    ruleGroups: Object.entries(best.errors).map(([group, e]) => ({ group, reason: e[0] })),
  }
}
