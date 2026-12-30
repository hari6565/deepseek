// The model's side of humantoai_beautify and humantoai_style: which parts of a screen there are, what the model is
// asked, and what of its answer is kept. It only ever chooses looks: sizes and positions belong to the grid.

import { importantClasses } from '../../uf_body_new/src/builders/important.ts'

type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)

export interface Part {
  /** Short id used with the model: models mangle 32-character ids. */
  key: string
  nodeId: string
  type: string
  name: string
  group?: string
  /** The classes it has now. */
  now?: string
  /** The screen or a group: it is the grid itself. */
  container: boolean
}

export interface Styles {
  /** By node id. An empty string = take away the classes set before. */
  classes: Record<string, string>
  /** Classes the model chose that would change size or position. */
  left: string[]
}

/** The screen, its groups and their components. `tree` (the built skeleton) says what they look like now. */
export function styleParts(screen: unknown, tree?: unknown): Part[] {
  const current = new Map<string, string>()
  const read = (n: unknown): void => {
    if (!isObj(n)) return
    if (isObj(n.grid) && typeof n.grid.classNames === 'string') current.set(String(n.nodeId), n.grid.classNames)
    if (Array.isArray(n.children)) n.children.forEach(read)
  }
  if (isObj(tree) && Array.isArray(tree.nodeTree)) tree.nodeTree.forEach(read)

  const parts: Part[] = []
  const add = (node: Json, type: string, name: string, container: boolean, group?: string): void => {
    const nodeId = String(node.nodeId)
    const own = typeof node.classNames === 'string' ? node.classNames : ''
    const now = (current.get(nodeId) ?? own).replace(/(^|\s|:)!/g, '$1').trim()
    parts.push({ key: String(parts.length + 1), nodeId, type, name, container, ...(group ? { group } : {}), ...(now ? { now } : {}) })
  }
  if (!isObj(screen)) return parts
  add(screen, 'screen', 'screen', true)
  for (const [key, g] of Object.entries(isObj(screen.children) ? screen.children : {})) {
    if (!isObj(g)) continue
    const group = String(g.nodeName ?? key)
    add(g, g.nodeGroupType ? `${String(g.nodeGroupType)} group` : 'group', group, true)
    for (const c of Array.isArray(g.children) ? g.children : []) {
      if (isObj(c)) add(c, String(c.nodeType), String(c.nodeLabel ?? c.nodeName), false, group)
    }
  }
  return parts
}

/** Puts the model's classes on the humantoai screen, beside the ones set before. One line per part changed. */
export function addStyles(screen: unknown, parts: Part[], styles: Styles, merge: (had: string[], added: string[]) => string[]): string[] {
  const nodes = new Map<string, Json>()
  const visit = (n: unknown): void => {
    if (!isObj(n)) return
    nodes.set(String(n.nodeId), n)
    for (const child of Object.values(isObj(n.children) || Array.isArray(n.children) ? n.children : {})) visit(child)
  }
  visit(screen)
  const changed: string[] = []
  for (const part of parts) {
    const node = nodes.get(part.nodeId)
    const chosen = styles.classes[part.nodeId]
    if (!node || chosen === undefined) continue
    const had = importantClasses(node.classNames, part.container).split(' ').filter(Boolean)
    const added = importantClasses(chosen, part.container).split(' ').filter(Boolean)
    node.classNames = added.length ? merge(had, added).join(' ') : ''
    changed.push(`- ${part.name}: ${String(node.classNames) || '(classes removed)'}`)
  }
  return changed
}

// What a model may choose: colour, text, border, corner, shadow. Anything else could move or resize a component.
const LOOKS = /^(?:bg|text|font|border|rounded|shadow|ring|outline|divide|transition|duration|ease|tracking|leading|uppercase|lowercase|capitalize|normal-case|italic|not-italic|underline|no-underline|decoration|opacity|cursor|placeholder|accent|caret|from|via|to|fill|stroke|justify|antialiased)(?:-|$)/
const UNSAFE = /["'`\\{}]|url\(/i

/** Keeps the classes that only change the look. "border-2" and "justify-*" are refused where they move things. */
export function looksOnly(value: string, container: boolean): { kept: string[], left: string[] } {
  const kept: string[] = []
  const left: string[] = []
  for (const token of value.split(/\s+/).filter(Boolean)) {
    const utility = token.replace(/\[[^\]]*\]/g, '[]').split(':').pop()!.replace(/^!?-?/, '')
    const moves = container ? /^justify(-|$)/.test(utility) : /^border(-[trblxy])?(-(\d+|\[\]))?$/.test(utility) && utility !== 'border'
    if (!UNSAFE.test(token) && LOOKS.test(utility) && !moves) kept.push(token.replace(/^!/, ''))
    else left.push(token)
  }
  return { kept: [...new Set(kept)], left }
}

/** The model's {"styles": {"3": "classes"}} (or just the inner object), limited to the parts it was shown. */
export function parseStyles(reply: unknown, parts: Part[], mayClear: boolean): Styles {
  const listed = isObj(reply) && isObj(reply.styles) ? reply.styles : reply
  const classes: Record<string, string> = {}
  const left = new Set<string>()
  if (!isObj(listed)) return { classes, left: [] }
  for (const part of parts) {
    let value = listed[part.key]
    if (Array.isArray(value)) value = value.join(' ')
    if (typeof value !== 'string') continue
    const checked = looksOnly(value, part.container)
    checked.left.forEach(c => left.add(c))
    if (checked.kept.length) classes[part.nodeId] = checked.kept.join(' ')
    else if (mayClear && !value.trim()) classes[part.nodeId] = ''
  }
  return { classes, left: [...left] }
}

const RULES = `The layout, sizes and positions are fixed by a grid. You choose looks only.
Allowed: background, text and border colours, text size and weight, rounded-, shadow-, ring-, hover: and focus: variants.
Never width, height, padding, margin, flex, grid, gap, position or display classes: they are removed.
Keep text readable: strong contrast between text and its background.
The app scales rem sizes down, so write text sizes as text-[clamp(12px,0.9vw,15px)] (headings up to 30px), never text-xl.
label and button text sits in a span: add [&_span]:text-[length:inherit] when you give one a text size.
Buttons and text inputs pass the classes to their wrappers too: give them colour, corner, ring and shadow only.
dropdown and combobox: style the field with the [&_input]: prefix. datepicker and timepicker: [&_[role=button]]:.
table groups: [&_thead]:, [&_th]:, [&_td]:.
Reply with ONLY a JSON object, no prose: {"styles":{"<id>":"class class ..."}}`

const list = (parts: Part[]): string => JSON.stringify(parts.map(p => ({
  id: p.key, type: p.type, name: p.name, ...(p.group && !p.container ? { group: p.group } : {}), ...(p.now ? { now: p.now } : {}),
})))

export type Messages = Array<{ role: 'system' | 'user' | 'assistant', content: string }>

/** "give better UI": one consistent design for the whole screen. */
export function designMessages(parts: Part[], request: string, theme: { accent: string, dark: boolean }): Messages {
  return [
    {
      role: 'system',
      content: 'You are a UI designer. You style a web screen that is already built, with Tailwind CSS classes.\n'
        + 'Design the whole screen as one consistent theme: screen background, groups as cards, one clear heading, field captions, '
        + 'inputs, and primary, secondary and danger buttons. Give every id.\n' + RULES,
    },
    { role: 'user', content: `Request: ${request}\nMain colour: ${theme.accent}${theme.dark ? ', dark mode' : ''}\nParts of the screen:\n${list(parts)}` },
  ]
}

/** "make the Save button red": only what the request asks for. */
export function changeMessages(parts: Part[], request: string, component?: string): Messages {
  return [
    {
      role: 'system',
      content: 'You change the look of a web screen with Tailwind CSS classes, exactly as the user asks and nothing more.\n'
        + 'Return only the ids the request is about, with the classes to ADD to them: a class replaces the one of the same kind it '
        + 'has now, the others stay. "" takes away everything set on it, only when the user asks to remove or reset.\n' + RULES,
    },
    { role: 'user', content: `Request: ${request}${component ? `\nIt is about: ${component}` : ''}\nParts of the screen:\n${list(parts)}` },
  ]
}
