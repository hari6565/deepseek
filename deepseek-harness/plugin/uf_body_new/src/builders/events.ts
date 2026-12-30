/**
 * Turns the handlers chosen on a node into UO -> node -> events: "eventSummary" (event -> handler -> success/fail
 * branch or target element, nested by "sequence" numbers), which the code service reads, and the same tree as the
 * event editor draws it: "NDS" (nodes), "NDE" (edges) and "NDP" (handler settings).
 *
 * A node stores the choice as `events: { flows: { onClick: [ { handler, params?, target?, then?, else? } ] } }`,
 * with targets kept as nodeIds so renames do not break them. A handler that opens another screen of the
 * application has `screen: { name, id }` instead of a target.
 */
import { readFileSync } from 'node:fs'
import type { InputNode } from '../types.ts'

export interface Action {
  handler: string
  /** nodeId of the element a riseListen handler acts on. */
  target?: string
  /** showArtifact / showArtifactAsModal: the screen to open (folder name and a stable id). */
  screen?: { name: string, id: string }
  /** triggerExternalButtonClick: a control on another screen. */
  remote?: { screen: string, groupId: string, group: string, id: string, name: string, type: string }
  params?: Record<string, unknown>
  /** confirmMsg: what runs on Confirm / Cancel. hasDataHandler: with data / without. */
  then?: Action[]
  else?: Action[]
}
export type Flows = Record<string, Action[]>

type Json = Record<string, unknown>
const read = (file: string): unknown => JSON.parse(readFileSync(new URL(`../templates/${file}`, import.meta.url), 'utf8'))
const OFFERED = read('events-validation.json') as Record<string, { events: Array<{ name: string, rise: Array<{ key: string }>, riseListen: Array<{ key: string }> }> }>
const PARAMS = read('handler-params.json') as Record<string, Array<Json & { name: string, value?: unknown, selectionList?: string[] }>>

/** Handlers whose target is another screen of the application. */
export const SCREEN_HANDLERS = ['showArtifactAsModal', 'showArtifact']
/** Taken out of the event documents, so they are never generated. */
export const UNSUPPORTED = ['showArtifactAsTab', 'callExternalApi', 'searchFilter', 'bindFileHandler']
/** Handlers with a branch per outcome: [branch name, the Action field holding it], in the order the templates need. */
export const BRANCHES: Record<string, Array<[string, 'then' | 'else']>> = {
  // Cancel ("fail") goes first: the code service's template reads past the end of the list when it comes last.
  confirmMsg: [['fail', 'else'], ['success', 'then']],
  // the other way round: the template takes "fail" only when it follows "success"
  hasDataHandler: [['success', 'then'], ['fail', 'else']],
}
/** Sequences are matched by prefix, so "1.1.1" would also take "1.1.10". */
export const MAX_ACTIONS = 9

/** A group is offered the events of its kind (table, dynamicactions, ...). */
export const kindOf = (node: { nodeType: string, nodeGroupType?: string }): string =>
  (node.nodeType === 'group' ? node.nodeGroupType || 'group' : node.nodeType)

/** Event name -> the supported handlers this kind of node offers for it. */
export function offeredFor(nodeType: string): Record<string, { rise: string[], riseListen: string[] }> {
  const out: Record<string, { rise: string[], riseListen: string[] }> = {}
  for (const e of OFFERED[nodeType.toLowerCase()]?.events ?? []) {
    // some events list only one of the two kinds
    const rise = (e.rise ?? []).map(a => a.key).filter(k => !UNSUPPORTED.includes(k))
    const riseListen = (e.riseListen ?? []).map(a => a.key).filter(k => !UNSUPPORTED.includes(k))
    if (rise.length || riseListen.length) out[e.name] = { rise, riseListen }
  }
  return out
}

/** Rows, pickers and switches with sub-settings are filled in the event editor, not from a sentence. */
const EDITOR_ONLY = ['Filter Conditions', 'needLabel', 'setValue', 'memoryVariables', 'availableGroups', 'controlNamesToClearFilter', 'enableHeaderText']

/** The settings a sentence can give a handler. "title" names a popup's title bar, "memory" the remembered value. */
export function paramsOf(handler: string): Array<{ name: string, options?: string[] }> {
  const out = (PARAMS[handler] ?? []).filter(p => !EDITOR_ONLY.includes(p.name))
    .map(p => ({ name: p.name, ...(p.selectionList?.length ? { options: p.selectionList } : {}) }))
  if (handler === 'showArtifactAsModal' || handler === 'showComponentAsPopup') out.push({ name: 'title' })
  if (handler === 'setValueToMemory' || handler === 'getValueFromMemory') out.push({ name: 'memory' })
  return out
}

export const flowsOf = (node: unknown): Flows => ((node as { events?: { flows?: Flows } } | undefined)?.events?.flows ?? {})

interface Place { node: InputNode, group?: InputNode }

function placesOf(root: InputNode): Map<string, Place> {
  const places = new Map<string, Place>()
  for (const group of root.children ?? []) {
    places.set(group.nodeId, { node: group })
    const visit = (n: InputNode): void => {
      places.set(n.nodeId, { node: n, group })
      n.children?.forEach(visit)
    }
    group.children?.forEach(visit)
  }
  return places
}

/** The handler's settings, shaped as the event editor saves them; "source" is the component the event is on. */
function hlrOf(action: Action, source: InputNode): Json | undefined {
  const fields = PARAMS[action.handler]
  if (!fields) return undefined
  const given = action.params ?? {}
  return {
    params: fields.map((field) => {
      const { template, ...f } = JSON.parse(JSON.stringify(field)) as Json & { name: string, template?: Json }
      if (f.name in given) f.value = given[f.name]
      if (f.name === 'needLabel' && typeof given.title === 'string') {
        f.value = true
        ;((f.subSelection as { _true: { content: Json } })._true.content).value = given.title
      }
      if (f.name === 'memoryVariables') {
        const memory = String(given.memory ?? source.nodeName)
        if (action.handler === 'setValueToMemory') {
          f.items = [{ key: memory, svalue: source.nodeName, isDynamic: true }]
        } else {
          const item = (template ?? {}) as { value?: { key?: Json, isDynamicKey?: Json } }
          f.items = [{ ...item, value: { key: { ...item.value?.key, value: memory }, isDynamicKey: { ...item.value?.isDynamicKey, value: false } } }]
        }
      }
      return f
    }),
  }
}

/** The event triggerElement fires on its target: the one that control's generated code listens for. */
const FIRED: Record<string, string> = { button: 'onClick', dropdown: 'onClick', combobox: 'onChange', textinput: 'onChange' }

/** The eventSummary of one node, or undefined when it has no usable handler. */
export function eventSummary(node: InputNode, root: InputNode, screen: string, ufKey = ''): Json | undefined {
  const places = placesOf(root)
  const offered = offeredFor(kindOf(node))

  const entry = (sequence: string, rest: Json): Json => ({ id: `${node.nodeId}.${sequence}`, sequence, ...rest })

  /** The element a handler acts on, written the way the templates split it: screen|group|control and groupId|controlId. */
  const targetNode = (id: string, sequence: string): Json | undefined => {
    const place = places.get(id)
    if (!place) return undefined
    const { node: to, group } = place
    const name = [screen, ...(group ? [group.nodeName] : []), to.nodeName].join('|')
    const type = group ? to.nodeType : 'group'
    return {
      id: `${group ? `${group.nodeId}|` : ''}${to.nodeId}.${sequence}`, sequence, type, name, label: name, elementType: type,
      groupType: group ? `group|${to.nodeType}` : kindOf(to), key: `${ufKey}|${to.nodeName}`, children: [],
    }
  }

  const version = /:AFVK:([^:]+)/.exec(ufKey)?.[1] ?? 'v1'

  /** A whole screen as the target: its artifact name and key. */
  const screenNode = (to: { name: string, id: string }, sequence: string): Json => ({
    id: `${to.id}.${sequence}`, sequence, type: 'screen', name: `${to.name}.${version}`, label: `${to.name}.${version}|Root`,
    key: ufKey.replace(/:AFK:[^:]*:/, `:AFK:${to.name}:`), elementType: '', groupType: '', children: [],
  })

  /** A control on another screen, named "screen.v1|group|control". */
  const remoteNode = (to: NonNullable<Action['remote']>, sequence: string): Json => {
    const name = `${to.screen}.${version}|${to.group}|${to.name}`
    return {
      id: `${to.groupId}|${to.id}.${sequence}`, sequence, type: to.type, name, label: name, elementType: to.type,
      groupType: `group|${to.type}`, key: `${ufKey.replace(/:AFK:[^:]*:/, `:AFK:${to.screen}:`)}|${to.name}`, children: [],
    }
  }

  const handlers = (actions: Action[], under: string, event: string): Json[] => {
    const out: Json[] = []
    for (const action of actions.slice(0, MAX_ACTIONS)) {
      const sequence = `${under}.${out.length + 1}`
      const listen = action.target !== undefined || action.screen !== undefined || action.remote !== undefined
      if (!offered[event]?.[listen ? 'riseListen' : 'rise'].includes(action.handler)) continue
      const children: Json[] = []
      if (listen) {
        const at = `${sequence}.1`
        const to = action.screen ? screenNode(action.screen, at) : action.remote ? remoteNode(action.remote, at) : targetNode(action.target!, at)
        if (!to) continue // the target was removed from the screen
        children.push(to)
      }
      for (const [i, [name, field]] of (BRANCHES[action.handler] ?? []).entries()) {
        const at = `${sequence}.${i + 1}`
        children.push(entry(at, { type: 'responseNode', name, label: name, children: handlers(action[field] ?? [], at, event) }))
      }
      const hlr = hlrOf(action, node)
      const fired = action.handler === 'triggerElement' && action.target !== undefined
        ? String(action.params?.targetEvent ?? FIRED[places.get(action.target)?.node.nodeType ?? ''] ?? 'onClick')
        : undefined
      out.push(entry(sequence, {
        ...(fired ? { targetEvent: fired } : {}),
        eventContext: listen ? 'riseListen' : 'rise', value: '', type: 'handlerNode', name: action.handler, label: action.handler,
        children, ...(hlr ? { hlr } : {}),
      }))
    }
    return out
  }

  const events: Json[] = []
  for (const [event, actions] of Object.entries(flowsOf(node))) {
    const sequence = `1.${events.length + 1}`
    const children = handlers(actions, sequence, event)
    if (children.length) events.push(entry(sequence, { type: 'eventNode', name: event, label: event, children }))
  }
  return events.length
    ? { id: node.nodeId, type: node.nodeType, name: node.nodeName, label: node.nodeName, sequence: 1, children: events }
    : undefined
}

/** Node sizes as the event editor saves them, and the spacing between columns and levels. */
const SIZE: Record<string, [number, number]> = { controlNode: [55, 26], eventNode: [100, 100], handlerNode: [60, 50], responseNode: [45, 45], screen: [60, 59] }
const COLUMN = 150
const LEVEL = 140

const childrenOf = (n: Json): Json[] => (n.children ?? []) as Json[]

/** Top-down tree: each leaf gets a column, a parent sits centred over its children. Returns top-left positions. */
function layout(summary: Json, typeOf: (n: Json) => string): Map<string, { x: number, y: number }> {
  const centres = new Map<string, { x: number, depth: number, type: string }>()
  let column = 0
  const place = (n: Json, depth: number): number => {
    // success is drawn left of fail, whatever order the sequence numbers have
    const children = [...childrenOf(n)].sort((a, b) => Number(a.name === 'fail') - Number(b.name === 'fail'))
    const xs = children.map(c => place(c, depth + 1))
    const x = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : column++ * COLUMN
    centres.set(String(n.id), { x, depth, type: typeOf(n) })
    return x
  }
  const middle = place(summary, 0)
  return new Map([...centres].map(([id, c]) => [id, { x: c.x - middle - SIZE[c.type]![0] / 2, y: (c.depth - 2) * LEVEL }]))
}

/** The same tree as the event editor stores it: React Flow nodes and edges, and the handler settings by node id. */
export function flowGraph(summary: Json, offeredEvents: unknown[]): { NDS: Json[], NDE: Json[], NDP: Json } {
  const typeOf = (n: Json): string => {
    if (n === summary) return 'controlNode'
    if (n.type === 'eventNode' || n.type === 'handlerNode' || n.type === 'responseNode') return n.type
    return String(n.id).includes('|') ? 'controlNode' : 'screen' // a target: one control, or a whole group
  }
  const positions = layout(summary, typeOf)
  const NDS: Json[] = []
  const NDE: Json[] = []
  const NDP: Json = {}

  const visit = (n: Json, parent?: Json): void => {
    const id = String(n.id)
    const type = typeOf(n)
    const position = positions.get(id)!
    const [width, height] = SIZE[type]!
    const children = childrenOf(n).map(c => String(c.id))
    const sequence = n.sequence
    const at = { position, positionAbsolute: { ...position }, width, height, selected: false, dragging: false }
    const properties = n.hlr ? { nodeId: id, nodeName: n.name, nodeType: type, hlr: n.hlr } : undefined

    if (!parent) {
      NDS.push({ id, type, ...at, data: { nodeId: id, nodeName: n.name, nodeType: n.type, events: offeredEvents, label: n.label, children, sequence, nodeProperty: {} } })
    } else if (type === 'eventNode') {
      NDS.push({ id, type, ...at, className: '_node_1qffi_1', data: { label: n.name, sequence, parent: parent.id, children, nodeProperty: {} } })
    } else if (type === 'handlerNode') {
      NDS.push({
        id, type, label: n.name, eventContext: n.eventContext, ...at,
        data: { label: n.name, eventContext: n.eventContext, value: n.value, sequence, parentId: parent.id, children, ...(properties ? { nodeProperty: properties } : {}) },
      })
      if (properties) NDP[id] = properties
    } else if (type === 'responseNode') {
      NDS.push({ id, type, ...at, data: { label: n.name, responseType: n.name, parentId: parent.id, children, sequence } })
    } else {
      const nodeId = id.split('.')[0]!.split('|').at(-1)
      const nodeName = String(n.name).split('|').at(-1)
      const common = { elementType: n.elementType, groupType: n.groupType, key: n.key }
      NDS.push(type === 'screen'
        ? { id, type, ...common, ...at, data: { label: n.label, sequence, parent: summary.id, children: [], nodeProperty: {}, name: n.name, nodeLabel: '', parentId: parent.id } }
        : { id, type, ...at, name: n.name, ...common, data: { id, sequence, parentId: parent.id, nodeName, name: n.name, nodeId, ...common, nodeType: n.elementType, children: [] } })
    }
    if (parent) NDE.push({ style: { stroke: '#a9a9a9' }, id: `${String(parent.id)}->${id}`, source: parent.id, type: 'straight', target: id, animated: true })
    for (const child of childrenOf(n)) visit(child, n)
  }
  visit(summary)
  return { NDS, NDE, NDP }
}

/** Writes each node's events into the UO bundle, where the code service and the event editor look for them. */
export function applyEvents(uo: Record<string, unknown>, root: InputNode, screen: string): void {
  const places = placesOf(root)
  const ufKey = String((uo.securityData as { afk?: string } | undefined)?.afk ?? '')
  const set = (target: Json, id: unknown): void => {
    const place = places.get(String(id))
    const summary = place ? eventSummary(place.node, root, screen, ufKey) : undefined
    if (!summary) return
    const offered = JSON.parse(JSON.stringify(OFFERED[kindOf(place!.node).toLowerCase()]?.events ?? [])) as unknown[]
    target.events = { ...flowGraph(summary, offered), layoutMode: 'default', dagreDirection: 'TB', eventSummary: summary }
  }
  const visit = (element: Json): void => {
    set(element, element.elementId)
    for (const child of (element.objElements ?? []) as Json[]) visit(child)
  }
  const nodes = (uo as { mappedData?: { artifact?: { node?: Json[] } } }).mappedData?.artifact?.node ?? []
  for (const node of nodes) {
    set(node, node.nodeId)
    for (const element of (node.objElements ?? []) as Json[]) visit(element)
  }
}
