// The look of a built skeleton. A ready-made Tailwind theme by component type and role, with the classes a model
// chose for "give better UI" on top of it (saved on the screen, see ai-style.ts), and the user's own classes on top
// of both. Applying it again is the same every time. uf_body_new adds "!" to every class.
//
// Where the generated components take a class (checked in the preview app): buttons, text inputs, text areas and
// table headers get it on the element itself AND on its wrappers, so classes here only change colour, radius,
// ring and shadow (never border width or padding on those). Dropdown, combobox and date picker only get it on a
// wrapper, so their field is reached with [&_...] selectors.
//
// The app scales its base font with the window, so rem sizes (text-xl, rounded-lg) come out tiny, and label and
// button text sits in a <span> with its own size: sizes use clamp()/px and spans are told to inherit.

import { importantClasses } from '../../uf_body_new/src/builders/important.ts'
import { maxFontPx } from '../../uf_body_new/src/builders/text-variant.ts'

type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)

export const ACCENTS = ['indigo', 'blue', 'emerald', 'violet', 'rose', 'amber', 'teal', 'slate'] as const
export type Accent = (typeof ACCENTS)[number]
export interface Theme {
  accent: Accent
  dark: boolean
  /** What the model chose, by node id. A node without an entry has the ready-made theme. */
  classes?: Record<string, string>
}

const COLOR_WORDS: Array<[RegExp, Accent]> = [
  [/\bindigo\b/i, 'indigo'], [/\bblue\b/i, 'blue'], [/\b(green|emerald)\b/i, 'emerald'], [/\b(purple|violet)\b/i, 'violet'],
  [/\b(red|rose|pink)\b/i, 'rose'], [/\b(orange|amber|yellow)\b/i, 'amber'], [/\bteal\b/i, 'teal'], [/\b(gr[ae]y|black|slate|neutral)\b/i, 'slate'],
]

/** "give better UI in green, dark mode" -> { accent: 'emerald', dark: true }. */
export function themeFrom(request: string, accent?: string): Theme {
  const asked = `${accent ?? ''} ${request}`
  return { accent: COLOR_WORDS.find(([word]) => word.test(asked))?.[1] ?? 'indigo', dark: /\bdark\b/i.test(asked) }
}

const BODY = 'text-[clamp(12px,0.9vw,15px)]'
const INHERIT = '[&_span]:text-[length:inherit]'
const SECONDARY = /cancel|back|reset|clear|close|export|download|view|previous|see |detail|search|filter|refresh|print/i
const DANGER = /delete|remove|reject|deactivate|revoke|block/i
const GOOD = /approve|accept|confirm/i

function classesFor(node: Json, theme: Theme, heading: unknown): string {
  const { accent: a, dark } = theme
  const type = String(node.nodeType)
  const words = `${String(node.nodeLabel ?? '')} ${String(node.nodeName ?? '')}`
  const strong = dark ? 'text-slate-100' : 'text-slate-900'
  const soft = dark ? 'text-slate-300' : 'text-slate-600'
  const panel = dark ? 'bg-slate-800' : 'bg-white'
  const line = dark ? 'border-slate-700' : 'border-slate-200'
  const fieldBg = dark ? 'bg-slate-900' : 'bg-white'
  const fieldBorder = dark ? 'border-slate-600' : 'border-slate-300'
  const fieldText = dark ? 'text-slate-100' : 'text-slate-800'
  const field = (at: string): string => [`rounded-[10px]`, BODY, fieldBorder, fieldBg, fieldText, `shadow-sm`].map(c => at + c).join(' ')
  const isTitle = /title|heading|headline/i.test(words)

  if (type === 'Canvas') return dark ? 'bg-slate-900 text-slate-100' : 'bg-slate-100'
  if (type === 'group') {
    const card = `${panel} rounded-[14px] border ${line} shadow-sm`
    return node.nodeGroupType === 'table'
      ? `${card} [&_thead]:${dark ? 'bg-slate-700' : 'bg-slate-50'} [&_th]:${soft} [&_table]:${panel} [&_td]:${fieldText} [&_table_*]:text-[length:clamp(11px,0.8vw,14px)]`
      : card
  }
  if (type === 'label' || type === 'text') {
    // One node is the screen's heading (see headingOf); other titles are section headings; the rest are field captions.
    // A "text" is sized by its variant, which uf_body_new fits to the grid box: only colour it. A heading label
    // must fit its rows too.
    const max = Math.min(30, maxFontPx(node as Parameters<typeof maxFontPx>[0]) ?? 30)
    const size = type === 'text'
      ? strong
      : node === heading
        ? `text-[clamp(${String(Math.min(20, max))}px,1.8vw,${String(max)}px)] font-bold ${strong}`
        : isTitle ? `text-[clamp(14px,1.1vw,18px)] font-semibold ${strong}` : `${BODY} font-semibold ${soft}`
    return `bg-transparent justify-start text-left ${size} ${INHERIT}`
  }
  if (type === 'button') {
    const shape = `rounded-[10px] ${BODY} ${INHERIT} font-semibold shadow-sm transition-colors`
    if (DANGER.test(words)) return `${shape} bg-red-600 text-white hover:bg-red-700`
    if (GOOD.test(words)) return `${shape} bg-emerald-600 text-white hover:bg-emerald-700`
    if (SECONDARY.test(words)) return `${shape} ${panel} ${dark ? 'text-slate-200' : 'text-slate-700'} ring-1 ring-inset ${dark ? 'ring-slate-600' : 'ring-slate-300'}`
    return `${shape} bg-${a}-600 text-white hover:bg-${a}-700`
  }
  if (type === 'textinput' || type === 'textarea' || type === 'pininput') return `${field('')} focus:border-${a}-500 focus:ring-2 focus:ring-${a}-200`
  if (type === 'dropdown' || type === 'combobox') return `${field('[&_input]:')} [&_input:focus]:border-${a}-500`
  if (type === 'datepicker' || type === 'timepicker' || type === 'dateandtime') return `${field('[&_[role=button]]:')} ${INHERIT}`
  if (type === 'card') return `${panel} rounded-[14px] ${BODY} [&_*]:text-[length:inherit] ${line} shadow-sm ${fieldText}`
  if (type === 'checkbox' || type === 'radiogroup' || type === 'radio' || type === 'radiobutton' || type === 'switch') return `[&_span]:${soft} [&_span]:text-[clamp(12px,0.9vw,15px)]`
  if (type === 'avatar' && dark) return 'bg-slate-200'
  if (type === 'timeline' || type === 'list') return `rounded-[14px]`
  return ''
}

/** "bg", "shadow" ...; text colour, size and alignment are three different things. */
const family = (token: string): string => {
  if (/(^|:)!?text-(xs|sm|base|lg|\d?xl|\[(clamp|length|calc|\d|\.))/.test(token)) return 'text-size'
  if (/(^|:)!?text-(left|center|right|justify|start|end)$/.test(token)) return 'text-align'
  const utility = token.replace(/\[[^\]]*\]/g, '[]').split(':').pop()!.replace(/^!?-?/, '')
  return utility.split('-')[0] ?? utility
}
const variants = (token: string): string => token.replace(/!/g, '').slice(0, token.replace(/!/g, '').replace(/\[[^\]]*\]/g, m => '_'.repeat(m.length)).lastIndexOf(':') + 1)

/**
 * The classes of `base` that `over` does not replace. "bg-red-400" replaces every background, hover and field ones
 * too; "hover:bg-red-500" only the hover background.
 */
export function kept(base: string[], over: string[]): string[] {
  return base.filter(b => !over.some(o => family(o) === family(b) && (!variants(o) || variants(o) === variants(b))))
}

/** The classes the user set by hand (humantoai_style), by node id. */
function userClasses(screen: unknown): Map<string, string> {
  const found = new Map<string, string>()
  if (!isObj(screen)) return found
  const add = (id: string, n: Json): void => { if (typeof n.classNames === 'string' && n.classNames.trim()) found.set(id, n.classNames) }
  add('root', screen)
  for (const g of Object.values(isObj(screen.children) ? screen.children : {})) {
    if (!isObj(g)) continue
    add(String(g.nodeId), g)
    for (const c of Array.isArray(g.children) ? g.children : []) if (isObj(c)) add(String(c.nodeId), c)
  }
  return found
}

/** The theme saved on a humantoai screen by humantoai_beautify, so rebuilds and later edits keep the look. */
export function themeOf(screen: unknown): Theme | null {
  const saved = isObj(screen) ? screen.uiTheme : undefined
  if (!isObj(saved)) return null
  const classes = isObj(saved.classes)
    ? Object.fromEntries(Object.entries(saved.classes).filter((e): e is [string, string] => typeof e[1] === 'string'))
    : undefined
  return { accent: ACCENTS.find(a => a === saved.accent) ?? 'indigo', dark: saved.dark === true, ...(classes ? { classes } : {}) }
}

const isText = (n: Json): boolean => n.nodeType === 'label' || n.nodeType === 'text'

/**
 * The node shown as the screen's title: the text that opens the first group, unless it is the caption of the control
 * after it ("Email" above the Email input); failing that, the first text or anything named title / heading.
 */
function headingOf(skeleton: unknown): Json | undefined {
  const list = (n: unknown): Json[] => (isObj(n) && Array.isArray(n.children) ? n.children.filter(isObj) : [])
  const root = isObj(skeleton) && Array.isArray(skeleton.nodeTree) ? skeleton.nodeTree[0] : undefined
  const groups = list(root)
  const [opening, next] = list(groups[0])
  if (opening && isText(opening) && (!next || next.nodeLabel !== opening.nodeLabel)) return opening
  return groups.flatMap(list).find(n => isText(n)
    && (n.nodeType === 'text' || /title|heading|headline/i.test(`${String(n.nodeLabel ?? '')} ${String(n.nodeName ?? '')}`)))
}

/**
 * Styles every node of a skeleton tree (in place). Classes the user set by hand stay, and the theme leaves out
 * whatever would compete with them. \`theme\` null removes the theme again. Returns how many nodes are styled.
 */
export function applyTheme(skeleton: unknown, screen: unknown, theme: Theme | null): number {
  const manual = userClasses(screen)
  const heading = headingOf(skeleton)
  let styled = 0
  const visit = (n: unknown): void => {
    if (!isObj(n) || !isObj(n.grid)) return
    const container = n.nodeType === 'Canvas' || n.nodeType === 'group'
    const own = importantClasses(manual.get(String(n.nodeId))).split(' ').filter(Boolean)
    let look: string[] = []
    if (theme) {
      const ready = importantClasses(classesFor(n, theme, heading)).split(' ').filter(Boolean)
      const designed = importantClasses(theme.classes?.[String(n.nodeId)], container).split(' ').filter(Boolean)
      look = [...kept(ready, designed), ...designed]
    }
    const base = kept(look, own)
    n.grid.classNames = [...base, ...own].join(' ')
    if (base.length) styled++
    if (Array.isArray(n.children)) n.children.forEach(visit)
  }
  if (isObj(skeleton) && Array.isArray(skeleton.nodeTree)) skeleton.nodeTree.forEach(visit)
  return styled
}
