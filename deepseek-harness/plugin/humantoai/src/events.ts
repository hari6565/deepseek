/**
 * "When Save is clicked, save the form and show a message": the model turns the sentence into handler choices,
 * which are checked against what each component offers and stored on the screen as `events.flows`.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'
import { listScreens, placeOf } from '../../shared/storage.ts'
import { eventGuide } from './event-docs.ts'
import { BRANCHES, MAX_ACTIONS, SCREEN_HANDLERS, UNSUPPORTED, flowsOf, kindOf, offeredFor, paramsOf } from '../../uf_body_new/src/builders/events.ts'
import type { Action, Flows } from '../../uf_body_new/src/builders/events.ts'

/** Another screen of the same application, which a handler can open. */
export interface ScreenRef { name: string, id: string }
export interface ScreenFile extends ScreenRef { folder: string, file: string }

/** Every screen of the application "file" belongs to; none for a file outside the storage structure. */
export function screensAround(tempDir: string, file: string): ScreenFile[] {
  const here = placeOf(file)
  if (!here) return []
  const out: ScreenFile[] = []
  for (const { screen, dir } of listScreens(tempDir, here.application)) {
    const stage = join(dir, 'humantoai')
    if (!existsSync(stage)) continue
    const newest = readdirSync(stage).filter(f => f.endsWith('.json')).map(f => join(stage, f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0]
    // the screen's own id: stable across edits, as its file keeps its name
    if (newest) out.push({ name: screen, id: basename(newest, '.json').replace(/-/g, ''), folder: dir, file: newest })
  }
  return out
}

/** "... in Create Form ...", with or without quotes around the name. */
export const namedScreen = (request: string, name: string): boolean =>
  new RegExp(`\\b(?:in|on|from)\\s+(?:the\\s+)?["'“‘]?${name.split(/[^a-z0-9]+/i).filter(Boolean).join('[\\s_-]*')}\\b`, 'i').test(request)

/** The screen the request says it is about: "... the Submit button in Create Form ...". */
export function triggerScreen<T extends ScreenRef>(request: string, screens: T[]): T | undefined {
  return screens.find(s => namedScreen(request, s.name))
}

/** "add a Get button near Save, and when I click it open ...": what to add, and what should happen. */
export interface AddAndEvent { add: string, event: string, name: string, kind: string }

const NEW_PART = /\b(?:add|insert|create|put|place|need|want)\b\s+(?:(?:to|add|a|an|one|the|new|another)\s+)*["“']?([^"“”'\n,.]{1,40}?)["”']?\s+(button|field|textbox|text box|textarea|input|dropdown|checkbox|switch|link|icon)\b/i
/** "add a click event to the Save button" adds no button. */
const NOT_A_NAME = /\b(event|action|click|handler|toast|message|confirm\w*|tooltip|validation|to|on|for|in|of)\b/i

export function addAndEvent(request: string): AddAndEvent | undefined {
  const at = request.search(/\b(when|whenever|after|once|on\s+(the\s+)?click)\b/i)
  if (at <= 0) return undefined
  const add = request.slice(0, at).replace(/[\s,.;]*(\b(and|also|then)\b)?[\s,.;]*$/i, '').trim()
  const found = NEW_PART.exec(add)
  const name = found?.[1]?.trim()
  if (!name || NOT_A_NAME.test(name)) return undefined
  return { add, event: request.slice(at).trim(), name, kind: found![2]!.toLowerCase() }
}

/** Is a component of that name already on the screen? Then there is nothing to add. */
export const hasComponent = (screen: unknown, name: string): boolean =>
  partsOf(screen).some(p => [p.name, p.label].some(v => key(v) === key(name)))

type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)

interface Part { id: string, type: string, name: string, label: string, group: boolean, node: Json }

/** Every group and control of the screen, as the saved objects themselves (not copies), so choices can be written onto them. */
function partsOf(screen: unknown): Part[] {
  const groups = isObj(screen) && isObj(screen.children) ? Object.entries(screen.children) : []
  const part = (node: Json, type: string, fallback: string, group: boolean): Part => ({
    id: String(node.nodeId), type, name: String(node.nodeName ?? fallback), label: String(node.nodeLabel ?? node.nodeName ?? fallback), group, node,
  })
  return groups.flatMap(([name, g]) => (isObj(g)
    ? [part(g, kindOf({ nodeType: 'group', nodeGroupType: String(g.nodeGroupType ?? '') }), name, true), ...(Array.isArray(g.children) ? g.children : []).filter(isObj).filter(c => typeof c.nodeId === 'string').map(c => part(c, String(c.nodeType), '', false))]
    : []))
}

const key = (v: unknown): string => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')

/** A component named by the model: "Save", "save_button", "the Save button" all mean the Save button. */
function find(parts: Part[], wanted: unknown, fits: (p: Part) => boolean = () => true): Part | undefined {
  const k = key(wanted)
  if (!k) return undefined
  const names = (p: Part): string[] => [p.name, p.label, `${p.label}${p.type}`, `${p.name}${p.type}`].map(key)
  const hits = parts.filter(p => names(p).includes(k))
  return hits.find(fits) ?? hits[0]
}

const OUTCOMES: Record<string, [string, string]> = { confirmMsg: ['on confirm', 'on cancel'], hasDataHandler: ['with data', 'without data'] }

const describe = (action: Action, parts: Part[]): string => {
  const to = action.screen ? ` -> ${action.screen.name} screen`
    : action.remote ? ` -> ${action.remote.name} on ${action.remote.screen}`
      : action.target ? ` -> ${parts.find(p => p.id === action.target)?.label ?? '?'}` : ''
  const words = Object.values(action.params ?? {}).filter(v => typeof v === 'string')
  const text = words.length ? ` (${words.join(', ')})` : ''
  const branch = (name: string, list?: Action[]): string => (list?.length ? ` [${name}: ${list.map(a => describe(a, parts)).join(', ')}]` : '')
  const [first, second] = OUTCOMES[action.handler] ?? ['', '']
  return `${action.handler}${to}${text}${branch(first, action.then)}${branch(second, action.else)}`
}

/** What each handler does, for the model. "(target)" acts on another component, "(screen)" opens another screen. */
const MEANING: Record<string, string> = {
  saveHandler: 'saves the record', eventEmitter: 'sends to the process flow: approve, reject, submit (params.status)',
  infoMsg: 'shows a toast message', confirmMsg: 'asks first; "then" runs on Confirm, "else" on Cancel',
  hasDataHandler: 'after saveHandler/eventEmitter: "then" runs if the server returned data, "else" if not',
  clearHandler: '(target) empties values', refreshElement: '(target) loads its data again', refreshScreen: 'reloads the whole page',
  closeHandler: 'closes the popup the screen is in', pushToRedisHandler: 'keeps the data in Redis (draft)',
  disableElement: '(target) unusable but visible', enableElement: '(target) usable again',
  hideElement: '(target) removes one control from view', showElement: '(target) shows a hidden control',
  showArtifact: '(screen) goes to a screen as a full page: dashboard, list, report',
  showArtifactAsModal: '(screen) opens a screen in a modal for a short task: add, edit, view details',
  showComponentAsPopup: '(target) opens one group of this screen as a popup',
  activateTab: '(target) switches a tab group to a tab (params.tabName)',
  copyFormData: '(target) copies data or the server response into the target', bindTran: '(target) fills a group from the clicked table row',
  getFormData: '(target) reads a group\'s values into this component', copyDropdownData: '(target) writes a column of the chosen option into a field',
  copySourceValue: 'first half of a dependent list: passes this value on', getSourceValue: '(target) second half: filters this list by the value of the target',
  setValueToMemory: 'remembers a value for later (params.memory)', getValueFromMemory: 'fills in a remembered value (params.memory)',
  filterValueFromMemory: 'searches with remembered values before a table loads',
  setSearchFilters: '(target) filters a table by chosen values',
  filterEventemitter: '(target) filters a chart or table by this choice',
  selectFirstRecord: '(target) selects the first row', resetSelection: '(target) unselects all rows', goNext: '(target) next record', goPrevious: '(target) previous record',
  saveSessionData: 'keeps this entry and lets the user add more', previousSessionData: 'shows the previous kept entry', nextSessionData: 'shows the next kept entry',
  scanHandler: '(target) scans documents into a viewer', setFileName: '(target) writes uploaded file names into a field',
  handleImageChange: '(target) separate form values per image', handleDocumentChange: '(target) separate form values per document', exportData: '(target) downloads a table: Excel, CSV, PDF',
  getSelectedImage: '(target) includes the shown image or document in a save', clearSelectedImage: '(target) removes the shown document',
  nextImage: '(target) shows the next image', previousImage: '(target) shows the previous image',
  triggerButtonClick: '(target) runs a button\'s click actions', triggerElement: '(target) fires a component\'s own event',
  triggerExternalButtonClick: '(target) runs a button on ANOTHER screen; also give "screen"', setEventEmitterData: '(target) writes the server answer into a field',
}

export function eventsPrompt(screen: unknown, request: string, screens: ScreenRef[] = []): string {
  const parts = partsOf(screen)
  const events = new Map<string, string[]>()
  const usable = new Set<string>()
  for (const p of parts) {
    const offered = offeredFor(p.type)
    if (!Object.keys(offered).length) continue
    events.set(p.type, Object.keys(offered))
    for (const e of Object.values(offered)) for (const h of [...e.rise, ...e.riseListen]) usable.add(h)
  }
  const named = (list: Action[]): Json[] => list.map(a => ({
    handler: a.handler,
    ...(a.target ? { target: parts.find(p => p.id === a.target)?.name } : {}),
    ...(a.screen ? { screen: a.screen.name } : {}),
    ...(a.remote ? { target: a.remote.name, screen: a.remote.screen } : {}),
    ...(a.params ? { params: a.params } : {}),
    ...(a.then ? { then: named(a.then) } : {}),
    ...(a.else ? { else: named(a.else) } : {}),
  }))
  const components = parts.map((p) => {
    const flows = flowsOf(p.node)
    return {
      name: p.name, label: p.label, type: p.type,
      ...(Object.keys(flows).length ? { current: Object.fromEntries(Object.entries(flows).map(([e, list]) => [e, named(list)])) } : {}),
    }
  })
  const settings = Object.fromEntries([...usable].filter(h => paramsOf(h).length).map(h => [h, paramsOf(h)]))
  return `You configure what happens on events of a screen. Components:
${JSON.stringify(components)}

Events of each component type:
${JSON.stringify(Object.fromEntries(events))}
A click is onClick, a changed value onChange (or onUpdate), a table row click onRowClick, opening onLoad. A dropdown is picked with onClick.

Handlers. Those marked (target) need "target": a component name. Those marked (screen) need "screen": a screen name. The others take neither.
${[...usable].map(h => `- ${h}: ${MEANING[h] ?? ''}`).join('\n')}

Settings ("params") some handlers take:
${JSON.stringify(settings)}

A button holds no data: to empty or reload the form, use clearHandler / refreshElement with "target": the group's name.
"hide" removes from view, "disable" keeps it visible. "clear" empties, "refresh" loads again.
selectFirstRecord and resetSelection target a table; bindTran, exportData, goNext, goPrevious and showComponentAsPopup target a group.
To open a screen when the request does not say how: adding or editing means showArtifactAsModal, a dashboard or list means showArtifact.
Other screens of this application: ${screens.length ? screens.map(s => s.name).join(', ') : 'none'}.

${eventGuide(request)}

User request: ${request}

Reply with JSON only, in this shape (replace every <...>):
{"changes":[{"component":"<component name>","event":"<event name>","add":[{"handler":"<handler name>","params":{"<param name>":"<value>"},"target":"<component name>","screen":"<screen name>","then":[<handlers>],"else":[<handlers>]}]}],"unsupported":["<any part of the request no handler above can do>"]}
"add" lists ONLY the handlers the request asks for, in the order they run; the current ones stay. Copy text the user put in quotes exactly.
Only when the user asks to remove or replace something, also give "remove": ["<handler name>", ...] or "remove": "all".
Never remove anything because part of the request is unsupported.`
}

/** The model's text is written into generated code inside quotes, which these characters would break or show escaped. */
const clean = (v: string): string => v.replace(/[\r\n\t]+/g, ' ').replace(/'/g, '’').replace(/"/g, '”').replace(/&/g, 'and').replace(/[<>\\`]/g, '').trim().slice(0, 300)

function paramsFrom(handler: string, raw: unknown): Record<string, unknown> | undefined {
  if (!isObj(raw)) return undefined
  const out: Record<string, unknown> = {}
  for (const field of paramsOf(handler)) {
    const v = raw[field.name]
    if (typeof v === 'boolean') out[field.name] = v
    else if (typeof v === 'string' && v.trim() && (!field.options || field.options.includes(v))) out[field.name] = clean(v)
  }
  return Object.keys(out).length ? out : undefined
}

/** Groups the code service refuses to disable or enable. */
const NOT_DISABLED = ['table', 'dynamictable', 'subscreen', 'dynamicactions', 'grouparray', 'hierarchymapper', 'pivottable', 'tabs', 'tab_header', 'tabs_group']
const isTable = (t: Part): boolean => t.group && t.type === 'table'

/** What a handler can act on. These are the code service's own rules: one broken rule and the whole screen fails to build. */
const TARGETS: Record<string, [(t: Part) => boolean, string]> = {
  hideElement: [t => !t.group, 'works on one control, not a group'],
  showElement: [t => !t.group, 'works on one control, not a group'],
  disableElement: [t => !(t.group && NOT_DISABLED.includes(t.type)), 'works on a field or a plain group, not a table or a row of buttons'],
  enableElement: [t => !(t.group && NOT_DISABLED.includes(t.type)), 'works on a field or a plain group, not a table or a row of buttons'],
  triggerButtonClick: [t => t.type === 'button', 'can only click a button'],
  // the controls whose generated code listens for it
  triggerElement: [t => ['button', 'textinput', 'dropdown', 'combobox'].includes(t.type), 'works on a button, text input, dropdown or combobox'],
  showComponentAsPopup: [t => t.group && t.type === 'group', 'opens a whole plain group, not one control or a table'],
  selectFirstRecord: [isTable, 'needs a table'],
  resetSelection: [isTable, 'needs a table'],
  goNext: [t => t.group, 'needs a table or a group'],
  goPrevious: [t => t.group, 'needs a table or a group'],
  exportData: [t => t.group, 'needs a table or a group'],
  bindTran: [t => t.group, 'fills a group, not one control'],
  activateTab: [t => t.type === 'tab_group', 'needs a tab group, which these screens do not have'],
  scanHandler: [t => t.type === 'documentviewer', 'needs a document viewer'],
  getSourceValue: [t => t.group || t.type === 'dropdown' || t.type === 'combobox', 'needs a dropdown or combobox to read from'],
}

/** A button on another screen of the application: the named screen's, else the one screen that has it. */
function remoteButton(screens: ScreenRef[], screen: unknown, wantedName: unknown): Action['remote'] {
  const asked = key(screen).replace(/(screen|v1)$/, '')
  const hits: NonNullable<Action['remote']>[] = []
  for (const s of screens) {
    const file = (s as Partial<ScreenFile>).file
    if (!file || (asked && key(s.name) !== asked)) continue
    const tree = JSON.parse(readFileSync(file, 'utf8')) as unknown
    const parts = partsOf(tree)
    const button = find(parts.filter(p => p.type === 'button'), wantedName)
    const group = button && parts.find(p => p.group && (p.node.children as Json[] | undefined)?.includes(button.node))
    if (button && group) hits.push({ screen: s.name, groupId: group.id, group: group.name, id: button.id, name: button.name, type: 'button' })
  }
  return hits.length === 1 ? hits[0] : undefined
}

/** The words that ask for each handler. A small model adds handlers nobody asked for. */
const ASKED: Record<string, RegExp> = {
  infoMsg: /toast|message|msg|notif|alert|show|display|say|tell|pop ?up/i,
  confirmMsg: /confirm|ask|sure|prompt|verify/i,
  saveHandler: /\bsav(e|es|ed|ing)\b|\bstore\b/i,
  eventEmitter: /submit|approv|reject|emit|forward|send|\bapi\b|process ?flow|workflow/i,
  hasDataHandler: /returns?\b|returned|response|otherwise|only (if|when)|fails?\b/i,
  pushToRedisHandler: /redis|draft|cache/i,
  clearHandler: /clear|empt|reset|wipe|erase/i,
  refreshElement: /refresh|reload/i,
  refreshScreen: /refresh|reload/i,
  closeHandler: /close|dismiss|exit/i,
  hideElement: /\bhid(e|es|den|ing)?\b|invisible|disappear/i,
  showElement: /unhide|visible|appear|show|display|reveal/i,
  disableElement: /disabl|gr[ae]y|lock|read.?only|inactive|unusable/i,
  enableElement: /enabl|activat|unlock|usable/i,
  showArtifactAsModal: /modal|pop ?up|dialog|window|overlay|open|add|edit|view|detail/i,
  showArtifact: /open|go(es)? ?to|\brout(e|es|ed|ing)\b|navigat|redirect|move|show|take|switch|load|display|back/i,
  showComponentAsPopup: /modal|pop ?up|dialog|window|overlay/i,
  activateTab: /\btabs?\b/i,
  copyFormData: /copy|fill|bind|transfer|move|pass|send|put|same as/i,
  bindTran: /\brows?\b|detail|\bbind/i,
  getFormData: /load|get|fetch|read|collect|merge/i,
  copyDropdownData: /fill|copy|set|populate|write|put/i,
  copySourceValue: /depend|based on|according to/i,
  getSourceValue: /depend|based on|according to/i,
  setValueToMemory: /remember|memory|another screen|for later/i,
  getValueFromMemory: /remember|memory/i,
  filterValueFromMemory: /remember|memory|stored/i,
  setSearchFilters: /filter|search/i,
  filterEventemitter: /filter/i,
  selectFirstRecord: /first/i,
  resetSelection: /unselect|deselect|selection|uncheck/i,
  goNext: /next|forward/i,
  goPrevious: /previous|back|prior/i,
  saveSessionData: /session|add more|another (entry|one)|keep (this|the|each) entry/i,
  previousSessionData: /(previous|earlier)[\w ]{0,20}(entry|entries|session|stored|kept)/i,
  nextSessionData: /(next|later)[\w ]{0,20}(entry|entries|session|stored|kept)/i,
  scanHandler: /scan/i,
  setFileName: /file ?names?/i,
  handleImageChange: /(each|per|every) image/i,
  handleDocumentChange: /(each|per|every) document/i,
  exportData: /export|download|excel|csv|pdf|xlsx/i,
  getSelectedImage: /image|document|file|picture/i,
  clearSelectedImage: /remove|delete|clear/i,
  nextImage: /next/i,
  previousImage: /previous|back|prior/i,
  triggerButtonClick: /click|press|trigger|\brun\b|\bdoes\b/i,
  triggerElement: /fire|click|event|trigger|\brun\b/i,
  triggerExternalButtonClick: /click|press|trigger|reload|\brun\b|search/i,
  setEventEmitterData: /answer|response|result|server|write|put/i,
}
const AS_MODAL = /modal|pop ?up|dialog/i
const QUOTED = /["“]([^"“”]{2,})["”]/g

/** What the request asks to happen: without quoted text, the screen's name and the "when I click X" that names the trigger. */
function wanted(request: string, source: Part): string {
  const label = [source.label, source.name].map(v => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[\s_]+/g, '[\\s_]*')).join('|')
  const it = `(?:${label})(?:\\s+(?:button|field|box))?`
  return request
    .replace(QUOTED, ' ')
    .replace(/\b(?:in|on)\s+(?:the\s+)?[\w ]{0,40}?\s+screen\b/gi, ' ')
    .replace(new RegExp(`\\b(?:click(?:s|ing|ed)?|press(?:es|ing|ed)?|chang(?:e|es|ing))\\s+(?:on\\s+)?(?:the\\s+)?${it}`, 'gi'), ' ')
    .replace(new RegExp(`${it}\\s+(?:is\\s+)?(?:click(?:ed)?|press(?:ed)?|chang(?:es|ed))\\b`, 'gi'), ' ')
    .replace(new RegExp(`(?:${label})\\s+button`, 'gi'), ' ')
}

/** Words people use for a kind of component, beside its own label. */
const KIND_WORDS: Record<string, string[]> = {
  table: ['table', 'row', 'record', 'grid', 'list'], documentviewer: ['viewer', 'document', 'file', 'image'], image: ['image', 'picture'],
  barchart: ['chart', 'graph'], linechart: ['chart', 'graph'], piechart: ['chart', 'graph'], tab_group: ['tab'], advancesearch: ['search'],
}
const GENERIC = ['group', 'button', 'field', 'textinput', 'input', 'label']

function mentions(request: string, target: Part): boolean {
  const text = key(request)
  const words = [target.label, target.name, ...target.label.split(/[^A-Za-z0-9]+|(?<=[a-z])(?=[A-Z])/), ...target.name.split(/[_\s]+/)]
    .map(key).filter(w => w.length >= 3 && !GENERIC.includes(w)).map(w => w.replace(/s$/, ''))
  return words.some(w => text.includes(w)) || (KIND_WORDS[target.type] ?? []).some(w => text.includes(w))
    || (target.group && /form|group|field|section|everything|all|screen|detail|data/i.test(request))
}

function asked(request: string, handler: string, source: Part, target: Part | undefined): boolean {
  if (!ASKED[handler]?.test(wanted(request, source))) return false
  if (!target) return true
  // nothing can show, enable or click the very component that was just used
  if (target.id === source.id && /^(showElement|enableElement|triggerButtonClick)$/.test(handler)) return false
  return mentions(request, target)
}

/** The settings that come from the screen or the request itself, not from the model. */
function fill(handler: string, params: Record<string, unknown>, request: string, parts: Part[]): Record<string, unknown> {
  if (/SessionData$/.test(handler)) params.availableGroups = parts.filter(p => p.group && fields(p) > 0).map(p => p.id)
  // a text input listens for onChange and onBlur; the builder picks the event of the other controls
  if (handler === 'triggerElement' && /\bblur|focus (is )?lost|leav(e|es|ing) the field/i.test(request)) params.targetEvent = 'onBlur'
  if (handler === 'exportData') {
    const formats = ([['PDF', /pdf/i], ['CSV', /csv/i], ['XLSX', /excel|xlsx/i]] as const).filter(([, said]) => said.test(request)).map(([name]) => name)
    if (formats.length) params.exportFormat = formats
    else if (typeof params.exportFormat === 'string') params.exportFormat = [params.exportFormat]
  }
  return params
}

/** Text in quotes is the message, word for word, when there is one message it can belong to. */
function useQuoted(added: Action[], request: string): void {
  const quotes = [...request.matchAll(QUOTED)]
  if (quotes.length !== 1) return
  const all = (list: Action[]): Action[] => list.flatMap(a => [a, ...all(a.then ?? []), ...all(a.else ?? [])])
  const messages = all(added).filter(a => a.handler === 'infoMsg')
  const [action, field] = messages.length
    ? [messages.length === 1 ? messages[0] : undefined, 'message']
    : [all(added).find(a => a.handler === 'confirmMsg'), 'content']
  if (action) action.params = { ...action.params, [field as string]: clean(quotes[0]![1]!) }
}

const REMOVAL = /\b(remove|removing|delete|unset|stop|no longer|don'?t|do not|instead|replace|without)\b/i
const same = (a: Action, b: Action): boolean => a.handler === b.handler && a.target === b.target && a.screen?.name === b.screen?.name && a.remote?.id === b.remote?.id

const fields = (group: Part): number => ((group.node.children ?? []) as Json[]).filter(c => c.nodeType !== 'button').length

/** New handlers go after the current ones; one that is already there is updated in place instead of running twice. */
function merge(current: Action[], added: Action[]): Action[] {
  let out = [...current]
  for (const action of added) {
    if (action.handler === 'confirmMsg') {
      // what now waits for the answer must not also run straight away; asked with nothing to run, all of it waits
      const then = action.then?.length ? action.then : out.filter(a => a.handler !== 'confirmMsg')
      const earlier = out.find(a => a.handler === 'confirmMsg')
      out = out.filter(a => a.handler !== 'confirmMsg' && !then.some(t => same(t, a)))
      out.push({ ...action, then: merge(earlier?.then ?? [], then) })
      continue
    }
    const at = out.findIndex(a => same(a, action))
    if (at < 0) out.push(action)
    else out[at] = action
  }
  return out.slice(0, MAX_ACTIONS)
}

/** Writes the model's choices onto the screen. Anything a component does not offer is left out and reported. */
export function applyEventChanges(screen: unknown, reply: unknown, request: string, screens: ScreenRef[] = []): { changes: string[], ignored: string[] } {
  const parts = partsOf(screen)
  const changes: string[] = []
  const ignored: string[] = []
  const list = isObj(reply) && Array.isArray(reply.changes) ? reply.changes : []
  for (const change of list) {
    if (!isObj(change)) continue
    const asking = String(change.event ?? '')
    const part = find(parts, change.component, p => Object.keys(offeredFor(p.type)).some(e => key(e) === key(asking)))
    if (!part) { ignored.push(`no component called "${String(change.component)}"`); continue }
    const offered = offeredFor(part.type)
    const event = Object.keys(offered).find(e => key(e) === key(asking))
    if (!event) {
      ignored.push(`${part.label}: a ${part.type} has no "${asking}" event (it has: ${Object.keys(offered).join(', ') || 'none'})`)
      continue
    }
    const where = `${part.label} ${event}`

    const read = (raw: unknown): Action[] => {
      const out: Action[] = []
      const full = (): boolean => {
        if (out.length < MAX_ACTIONS) return false
        ignored.push(`${where}: at most ${String(MAX_ACTIONS)} handlers in a row`)
        return true
      }
      const leftOut = (what: string): void => { ignored.push(`${where}: ${what} left out, the request does not ask for it`) }
      for (const item of Array.isArray(raw) ? raw : []) {
        if (!isObj(item)) continue
        let handler = String(item.handler ?? '')
        // "as modal" in the request settles it, whichever of the two the model picked
        if (handler === 'showArtifact' && AS_MODAL.test(request)) handler = 'showArtifactAsModal'
        const aimed = key(item.screen ?? item.target).replace(/(screen|v1)$/, '')
        // a "modal" of something that is a group of this screen, not a screen: the group pops up
        if (handler === 'showArtifactAsModal' && !screens.some(s => key(s.name) === aimed) && find(parts, item.target ?? item.screen)?.group) {
          handler = 'showComponentAsPopup'
          item.target ??= item.screen
          delete item.screen
        }
        if (UNSUPPORTED.includes(handler)) { ignored.push(`${where}: ${handler} is no longer in the event documents`); continue }
        const rise = offered[event]!.rise.includes(handler)
        const listen = offered[event]!.riseListen.includes(handler)
        if (!rise && !listen) { ignored.push(`${where}: ${handler} is not available here`); continue }
        const given = paramsFrom(handler, item.params)

        if (SCREEN_HANDLERS.includes(handler)) {
          const to = screens.find(s => key(s.name) === aimed)
          if (!to) { ignored.push(`${where}: ${handler} found no screen called "${String(item.screen ?? item.target ?? '')}" (screens: ${screens.map(s => s.name).join(', ') || 'none'})`); continue }
          if (!ASKED[handler]!.test(wanted(request, part)) || !key(request).includes(key(to.name))) { leftOut(`opening ${to.name}`); continue }
          if (full()) break
          out.push({ handler, screen: { name: to.name, id: to.id }, ...(given ? { params: given } : {}) })
          continue
        }

        let target: Part | undefined
        const onOtherScreen = handler === 'triggerExternalButtonClick'
        if (onOtherScreen) {
          const remote = remoteButton(screens, item.screen, item.target)
          if (!remote) { ignored.push(`${where}: ${handler} found no button "${String(item.target ?? '')}" on another screen`); continue }
          if (!ASKED[handler]!.test(wanted(request, part))) { leftOut(`${handler} on ${remote.name}`); continue }
          if (full()) break
          out.push({ handler, remote })
          continue
        }
        if (item.target !== undefined && item.target !== null && item.target !== '') {
          target = find(parts, item.target, p => p.id !== part.id)
          if (!target) { ignored.push(`${where}: ${handler} has no component called "${String(item.target)}" to act on`); continue }
        }
        const named = target // the target the model gave; one chosen here needs no mention in the request
        // a button has nothing of its own to clear or reload: what is meant is the form it sits in
        if (!target && part.type === 'button' && listen && (handler === 'clearHandler' || handler === 'refreshElement')) {
          // the group with the most fields; a button usually sits in a row of buttons
          target = parts.filter(p => p.group).sort((x, y) => fields(y) - fields(x))[0]
        }
        // a handler aimed at the component itself is the "rise" form of it
        if (target?.id === part.id && rise) target = undefined
        if (target && !listen) { ignored.push(`${where}: ${handler} takes no target`); target = undefined }
        if (!target && !rise) { ignored.push(`${where}: ${handler} needs a target component`); continue }
        const rule = target ? TARGETS[handler] : undefined
        if (rule && !rule[0](target!)) { ignored.push(`${where}: ${handler} ${rule[1]}`); continue }
        if (full()) break
        if (!asked(request, handler, part, named && target)) { leftOut(`${handler}${target ? ` on ${target.label}` : ''}`); continue }
        const params = fill(handler, { ...given }, request, parts)
        if (/SessionData$/.test(handler) && !(params.availableGroups as string[]).length) { ignored.push(`${where}: ${handler} needs a group with fields`); continue }
        // what is remembered needs a name: a field's own, else one the request gives
        if (/ValueToMemory|ValueFromMemory/.test(handler) && handler !== 'filterValueFromMemory' && part.type === 'button' && !params.memory) {
          ignored.push(`${where}: ${handler} needs to know which value to remember`)
          continue
        }
        out.push({
          handler,
          ...(target ? { target: target.id } : {}),
          ...(Object.keys(params).length ? { params } : {}),
          ...(BRANCHES[handler] ? { then: read(item.then), else: read(item.else) } : {}),
        })
      }
      return out
    }

    /** The handlers whose place matters: an image is taken before the save; a server answer is checked after one. */
    const inOrder = (actions: Action[]): Action[] => {
      const saves = (x: Action): boolean => x.handler === 'saveHandler' || x.handler === 'eventEmitter'
      const out = [...actions]
      const image = out.findIndex(x => x.handler === 'getSelectedImage')
      const save = out.findIndex(saves)
      if (save >= 0 && image > save) out.splice(save, 0, ...out.splice(image, 1))
      return out.filter((x, i) => {
        if (x.handler !== 'hasDataHandler' || out.slice(0, i).some(saves)) return true
        ignored.push(`${where}: hasDataHandler needs a save or submit before it`)
        return false
      })
    }

    // Nothing listed after a confirmation waits for the answer, so it belongs to the Confirm branch.
    const waitForConfirm = (actions: Action[]): Action[] => {
      const at = actions.findIndex(a => a.handler === 'confirmMsg')
      if (at < 0) return actions
      const confirm = actions[at]!
      return [...actions.slice(0, at), { ...confirm, then: waitForConfirm(inOrder([...(confirm.then ?? []), ...actions.slice(at + 1)])) }]
    }

    const flows: Flows = { ...flowsOf(part.node) }
    const before = flows[event] ?? []
    let kept = before
    if (change.remove === 'all' || (Array.isArray(change.remove) && change.remove.length)) {
      // A small model drops things it was not asked to drop: the request itself has to say so.
      if (!REMOVAL.test(request)) ignored.push(`${where}: nothing removed, the request did not ask for it`)
      else kept = change.remove === 'all' ? [] : before.filter(a => !(change.remove as unknown[]).includes(a.handler))
    }
    const added = read(change.add)
    useQuoted(added, request)
    if (!added.length && kept.length === before.length) continue
    const merged = merge(kept, added)
    // under a confirmation the save is inside its Confirm branch, and so is what checks it
    const actions = waitForConfirm(merged.some(x => x.handler === 'confirmMsg') ? merged : inOrder(merged))
    if (actions.length) flows[event] = actions
    else delete flows[event]
    part.node.events = { ...(isObj(part.node.events) ? part.node.events : {}), flows }
    changes.push(actions.length ? `${where}: ${actions.map(a => describe(a, parts)).join(', then ')}` : `${where}: handlers removed`)
  }
  if (isObj(reply) && Array.isArray(reply.unsupported)) {
    for (const u of reply.unsupported) if (typeof u === 'string' && u.trim()) ignored.push(`not supported: ${u.trim().slice(0, 200)}`)
  }
  return { changes, ignored }
}
