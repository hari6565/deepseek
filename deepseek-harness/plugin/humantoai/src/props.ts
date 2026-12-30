// Prop VALUES for components and groups that already exist. The catalogs give every node the same defaults; this
// module asks the model for the values that fit the user's request and each component's name, keeps only
// what is legal, and stores them on the component:
//   { ..., "props": { "multiSelect": true, "options": [{ "save": "male", "display": "MALE" }] },
//          "commonprops": { "needTooltip": true, "title": "...", "placement": "top" } }
// skeleton_maker passes both through and uf_body_new writes them into elementInfo / grid.commonprops.
//
// The rules below follow the node documentation hints (screenShotsWithExtraData/*/extra-hints).

import { readFileSync } from 'node:fs'
import { blockedClasses, importantClasses } from '../../uf_body_new/src/builders/important.ts'
import { checkValue, fieldsOf, findField, itemKeys } from '../../uf_body_new/src/builders/prop-fields.ts'
import type { Field } from '../../uf_body_new/src/builders/prop-fields.ts'
import { CATALOG_ELEMENT_INFO } from '../../uf_body_new/src/templates/catalog-element-info.ts'

export interface Component {
  nodeId: string
  nodeType: string
  nodeLabel: string
  nodeName: string
  group: string
  props?: Record<string, unknown>
  commonprops?: Record<string, unknown>
}

type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)

const text = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 200) : undefined)
const bool = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined)
const oneOf = (list: string[], v: unknown): string | undefined => (typeof v === 'string' && list.includes(v.trim().toLowerCase()) ? v.trim().toLowerCase() : undefined)

const propsOf = (type: string): unknown[] => CATALOG_ELEMENT_INFO[type]?.props ?? []

/** Dropdown and combobox: static options always fit the name, saved in lowercase and shown in uppercase. */
const OPTIONS_RULE = 'options: unless the user wants them from data (dynamic), ALWAYS give 2-8 realistic choices for what the name means on this screen, "save" lowercase and "display" uppercase, e.g. for gender [{"save":"male","display":"MALE"},{"save":"female","display":"FEMALE"}]'

/** Types filled right after generating (the ones with documentation hints), with what to set on each. */
const RULES: Record<string, string> = {
  checkbox: 'content (text beside the box), disabled, checked, checkedValue and uncheckedValue (short strings sent when ticked / unticked, fitting the name, e.g. "married" / "unmarried")',
  combobox: `${OPTIONS_RULE}; multiSelect (then isArray must be true); isArray; selectFirstRecord; disabled; hasParent (only usable after a parent combobox has a value)`,
  dropdown: `${OPTIONS_RULE}; multiSelect (then isArray must be true); isArray; selectFirstRecord; disabled`,
  progress: 'theme ("default","success","warning","danger","info","misc"), staticValue (0-100, the fixed percentage shown)',
  slider: 'min, max, step (numbers that fit the name; step > 0 and no larger than max - min), marks, showValue, tooltipDisplay, validationState, disabled',
  textarea: 'placeholder (short hint fitting the name), disabled, readOnly, pin (corner style, only if asked)',
}

const ALIGNABLE = new Set(['textinput', 'textarea', 'text_to_speech', 'speech_to_text'])
const PLACEMENTS = ['bottom-start', 'bottom', 'bottom-end', 'top-start', 'top', 'top-end', 'right-start', 'right', 'right-end', 'left-start', 'left', 'left-end']

/** Every control of a humantoai screen (optionally only the given ids), and its groups when `withGroups`. */
export function componentsOf(screen: unknown, onlyIds?: Set<string>, withGroups = false): Component[] {
  const groups = isObj(screen) && isObj(screen.children) ? screen.children : {}
  return Object.entries(groups).flatMap(([group, g]) => {
    if (!isObj(g)) return []
    const controls = (Array.isArray(g.children) ? g.children : [])
      .filter((c): c is Json => isObj(c) && typeof c.nodeId === 'string' && typeof c.nodeType === 'string')
      .filter(c => !onlyIds || onlyIds.has(String(c.nodeId)))
      .map(c => ({ ...(c as unknown as Component), group }))
    if (!withGroups || typeof g.nodeId !== 'string') return controls
    // A group's props are those of its kind (table, dynamicactions, ...).
    return [{ ...(g as unknown as Component), nodeType: String(g.nodeGroupType ?? 'group'), nodeLabel: String(g.nodeName ?? group), group }, ...controls]
  })
}

/** Right after generating: is there anything worth a model call? */
export function worthFilling(components: Component[], request: string): boolean {
  return components.some(c => c.nodeType in RULES) || /tool ?tip|align/i.test(request)
}

/** The "_description" texts of the property catalog, to tell the model what each prop does. */
function descriptionsOf(type: string): Map<string, string> {
  try {
    const file = new URL(`../../uf_props_edit/catalog/props/${type}.json`, import.meta.url)
    const { props } = JSON.parse(readFileSync(file, 'utf8')) as { props?: Array<{ name?: string, _description?: string }> }
    return new Map((props ?? []).flatMap(p => (p.name && p._description ? [[p.name, p._description.slice(0, 90)] as const] : [])))
  } catch {
    return new Map()
  }
}

function describeField(f: Field, about: Map<string, string>): string {
  const shape = f.kind === 'list'
    ? `list of {${itemKeys(f).join(', ')}}`
    : f.options ? `one of ${f.options.join('|')}` : f.kind
  return `    ${f.path}: ${shape}${about.has(f.path) ? ` - ${about.get(f.path)!}` : ''}`
}

/**
 * The model's instructions. `everyProp` (an explicit change request) lists every prop of every type on the
 * screen; otherwise (right after generating) only the documented content of the hinted types.
 */
export function fillPrompt(components: Component[], request: string, everyProp = false): string {
  const types = [...new Set(components.map(c => c.nodeType))]
  const byType = everyProp
    ? types.map((t) => {
        const about = descriptionsOf(t)
        const lines = fieldsOf(propsOf(t)).map(f => describeField(f, about))
        return lines.length ? `- ${t}:\n${lines.join('\n')}` : ''
      }).filter(Boolean)
    : types.filter(t => t in RULES).map(t => `- ${t}: ${RULES[t]!}`)
  return `You set property VALUES for components of a UI screen.

User request: ${request}

Components (id | type | label | current values):
${components.map(c => `${c.nodeId} | ${c.nodeType} | ${c.nodeLabel} | ${JSON.stringify({ ...c.props, ...c.commonprops })}`).join('\n')}

Properties you may set, by type:
${byType.join('\n') || '- (no type specific properties here)'}
headerText (a heading shown next to a component) and headerPosition ("left","top","right","bottom"): only if the user asks for a heading.
Any component: needTooltip (bool) with title (tooltip text fitting the component, e.g. "Data will be saved" for a Save button) and placement (one of ${PLACEMENTS.join(', ')}). Only when the user asks for tooltips.
textinput, textarea, text_to_speech, speech_to_text only: contentAlign ("left","center","right"), only when the user asks.

${everyProp
    ? 'Change ONLY what the user asked for.'
    : "Set what the user asked for, plus obvious content that fits a component's name (options, checkbox text and values, placeholder, slider range). Leave everything else out."}

Reply with ONE JSON object and nothing else:
{"components":[{"id":"<id>","props":{...}}]}
Put contentAlign, needTooltip, title and placement inside "props" too. Use only ids and property names from the lists.`
}

/** Keeps the rules of the documentation true for the merged values of one component. */
function settle(type: string, props: Json, added: Json): void {
  const on = (name: string, value: unknown): void => { if (findField(propsOf(type), name)) props[name] = value }
  if ((added.headerText !== undefined || added.headerPosition !== undefined || added['enableHeaderText.content'] !== undefined) && added.enableHeaderText !== false) on('enableHeaderText', true)
  if ((added.options !== undefined || added['static.staticProps'] !== undefined || added.staticValue !== undefined) && added.static !== false) {
    on('static', true)
    if (props.dynamic !== undefined) on('dynamic', false)
  }
  if (added.dynamic === true) { on('static', false); on('dynamic', true) }
  if (props.multiSelect === true) on('isArray', true)
  // both belong to the search popup, which only the search button opens
  if (added.enableSearchPopupBlur === true || added.closePopupOnSearch === true) on('search', true)
  if (type === 'progress' && typeof props.staticValue === 'number') props.staticValue = Math.min(100, Math.max(0, props.staticValue))
  if (type === 'slider') {
    for (const key of ['min', 'max', 'step']) if (props[key] !== undefined && !Number.isFinite(Number(props[key]))) delete props[key]
    const min = Number(props.min ?? 0)
    const max = Number(props.max ?? 100)
    if (min >= max) { delete props.min; delete props.max; delete props.step }
    else if (props.step !== undefined && (Number(props.step) <= 0 || Number(props.step) > max - min)) delete props.step
  }
}

export interface Change { nodeId: string, label: string, set: Json }

/** Validates the model's reply against the catalog and writes the legal values onto the screen (in place). */
export function applyValues(screen: unknown, reply: unknown): { changes: Change[], ignored: string[] } {
  const groups = isObj(screen) && isObj(screen.children) ? screen.children : {}
  const nodes = new Map<string, { node: Json, type: string, label: string }>()
  for (const [key, g] of Object.entries(groups)) {
    if (!isObj(g)) continue
    nodes.set(String(g.nodeId), { node: g, type: String(g.nodeGroupType ?? 'group'), label: String(g.nodeName ?? key) })
    if (Array.isArray(g.children)) for (const c of g.children) if (isObj(c)) nodes.set(String(c.nodeId), { node: c, type: String(c.nodeType), label: String(c.nodeLabel) })
  }
  const list = isObj(reply) && Array.isArray(reply.components) ? reply.components : []
  const changes: Change[] = []
  const ignored: string[] = []
  for (const entry of list) {
    if (!isObj(entry) || !isObj(entry.props)) continue
    const target = nodes.get(String(entry.id))
    if (!target) { ignored.push(`unknown id ${String(entry.id)}`); continue }
    const { node, type, label } = target
    const added: Json = {}
    const common: Json = {}
    for (const [name, value] of Object.entries(entry.props)) {
      let ok: unknown
      if (name === 'needTooltip') ok = common[name] = bool(value)
      else if (name === 'tooltipTitle' || (name === 'title' && (!findField(propsOf(type), name) || 'needTooltip' in entry.props || 'placement' in entry.props))) ok = common.title = text(value)
      else if (name === 'placement') ok = common[name] = oneOf(PLACEMENTS, value)
      else if (name === 'contentAlign' && ALIGNABLE.has(type)) ok = common[name] = oneOf(['left', 'center', 'right'], value)
      else {
        const field = findField(propsOf(type), name)
        ok = field && checkValue(field, value)
        if (ok !== undefined) added[name] = ok
      }
      if (ok === undefined) ignored.push(`${label}: ${name}`)
    }
    for (const key of Object.keys(common)) if (common[key] === undefined) delete common[key]
    const had = isObj(node.commonprops) ? node.commonprops : {}
    if (common.title !== undefined && common.needTooltip === undefined) common.needTooltip = true
    if (common.needTooltip === true && common.title === undefined && !had.title) common.title = label
    if (common.needTooltip === true && common.placement === undefined && !had.placement) common.placement = 'top'
    if (!Object.keys(added).length && !Object.keys(common).length) continue
    if (Object.keys(added).length) {
      const props = { ...(isObj(node.props) ? node.props : {}), ...added }
      settle(type, props, added)
      // A value the rules dropped is not reported as set.
      for (const key of Object.keys(added)) {
        if (props[key] === undefined) { ignored.push(`${label}: ${key}`); delete added[key] }
        else added[key] = props[key]
      }
      node.props = props
    }
    if (Object.keys(common).length) node.commonprops = { ...had, ...common }
    if (Object.keys(added).length || Object.keys(common).length) changes.push({ nodeId: String(node.nodeId), label, set: { ...added, ...common } })
  }
  return { changes, ignored }
}

// Characters that would break out of the quoted className in the generated code.
const UNSAFE_CLASS = /["'`\\{}\r\n]/

/**
 * Puts the user's Tailwind classes on the component(s) called `target` (a control first, else a group;
 * "screen" = the whole screen). Returns one line per node; throws when the name matches nothing.
 */
export function setClassNames(screen: unknown, target: string, classes: string, add: boolean): string[] {
  const typed = classes.trim().replace(/^["']|["']$/g, '')
  if (UNSAFE_CLASS.test(typed)) throw new Error('humantoai_style: class names cannot contain quotes, braces, backslashes or line breaks.')
  if (!isObj(screen) || !isObj(screen.children)) throw new Error('humantoai_style: this is not a humantoai screen file.')
  const key = (v: unknown): string => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const wanted = key(target)
  const groups = Object.values(screen.children).filter(isObj)
  const controls = groups.flatMap(g => (Array.isArray(g.children) ? g.children.filter(isObj) : []))
  const matches = (n: Json): boolean => n.nodeId === target || key(n.nodeLabel) === wanted || key(n.nodeName) === wanted
  let found: Json[] = wanted === 'screen' || wanted === 'root' ? [screen] : controls.filter(matches)
  if (!found.length) found = groups.filter(matches)
  if (!found.length) {
    throw new Error(`humantoai_style: nothing is called "${target}". Components: ${controls.map(c => String(c.nodeLabel)).join(', ')}. Groups: ${groups.map(g => String(g.nodeName)).join(', ')}.`)
  }
  // flex / grid classes on a group are an attempt to line components up: the grid numbers do that, not CSS.
  // Refuse the whole call, so it cannot be reported as done when nothing moved.
  const arranging = typed.split(/\s+/).filter(c => /^!?(inline-)?(flex|grid)(-|$)/.test(c.split(':').pop() ?? ''))
  if (arranging.length && found.some(n => n === screen || groups.includes(n))) {
    throw new Error(`humantoai_style: nothing was changed. ${arranging.join(' ')} cannot arrange components here. `
      + 'To put components in the same row or column, call skeleton_maker_edit with the user\'s own words as "prompt" '
      + '(it sets the grid row/column values). Do not add classes for this.')
  }
  return found.map((node) => {
    const container = node === screen || groups.includes(node)
    const value = importantClasses(typed, container)
    // Nothing but blocked classes: stop, or replacing with an empty list would wipe the classes it has.
    if (!value && blockedClasses(typed, container).length) {
      throw new Error('humantoai_style: width, height and layout come from the grid, not from classes. Use skeleton_maker_edit to resize or move.')
    }
    const next = add ? [...new Set(`${importantClasses(node.classNames, container)} ${value}`.split(/\s+/).filter(Boolean))].join(' ') : value
    node.classNames = next
    const left = blockedClasses(typed, container)
    const note = left.length ? ` (left out, the grid decides width, height and layout: ${left.join(' ')})` : ''
    return `- ${node === screen ? 'screen' : String(node.nodeLabel ?? node.nodeName)}: ${next || '(classes removed)'}${note}`
  })
}

/** Copies the screen's values onto the same nodes of a built skeleton (matched by id). */
export function copyToSkeleton(screen: unknown, skeleton: unknown): void {
  const byId = new Map<string, Json>(componentsOf(screen).map(c => [c.nodeId, c as unknown as Json]))
  if (isObj(screen)) {
    byId.set('root', screen)
    if (isObj(screen.children)) for (const g of Object.values(screen.children)) if (isObj(g)) byId.set(String(g.nodeId), g)
  }
  const visit = (n: unknown): void => {
    if (!isObj(n)) return
    const source = byId.get(String(n.nodeId))
    if (source?.props) n.props = source.props
    if (source?.commonprops) n.commonprops = source.commonprops
    if (source?.events) n.events = source.events
    if (typeof source?.classNames === 'string' && isObj(n.grid)) n.grid.classNames = source.classNames
    if (Array.isArray(n.children)) n.children.forEach(visit)
  }
  if (isObj(skeleton) && Array.isArray(skeleton.nodeTree)) skeleton.nodeTree.forEach(visit)
}

const shown = (v: unknown): string => (Array.isArray(v)
  ? v.map(item => String(isObj(item) ? Object.values(item)[0] : item)).join('/')
  : String(v))

export function describeChanges(changes: Change[]): string {
  return changes.map(c => `- ${c.label}: ${Object.entries(c.set).map(([k, v]) => `${k}=${shown(v)}`).join(', ')}`).join('\n')
}
