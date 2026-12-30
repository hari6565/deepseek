// One rule set for every prop shape in the node catalog, so any prop of any node can be set by a simple name:
//   "disabled": true                     a prop
//   "enableHeaderText.content": "Title"  a field under a conditional prop (setting it switches the prop on)
//   "items": [{ "value": "m", "content": "Male" }]   a list; each entry only names the fields of one item

type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)

export type Kind = 'boolean' | 'text' | 'number' | 'select' | 'multiselect' | 'list'

export interface Field {
  path: string
  /** The catalog object holding "value" (or "items" for a list). */
  node: Json
  kind: Kind
  options?: string[]
  /** Setting this field also sets the conditional prop it lives under. */
  activates?: { prop: Json, value: unknown }
}

const optionsOf = (list: unknown): string[] | undefined =>
  (Array.isArray(list) && list.length ? list.map(o => String(isObj(o) ? o.key ?? o.value ?? o.label : o)) : undefined)

function kindOf(node: Json): Kind {
  const type = String(node._type ?? '')
  if (type === 'boolean' || type === 'conditionalBoolean') return 'boolean'
  if (type === 'number' || type === 'range') return 'number'
  if (type === 'array' || type === 'arraySelect') return 'list'
  if (type === 'multiSelect') return 'multiselect'
  if ((type === 'select' || type === 'conditionalSelect') && optionsOf(node.selectionList)) return 'select'
  return 'text' // text, string, color, iconsearch, resourceSelector, conditionalIconSearch ...
}

const fieldOf = (path: string, node: Json, activates?: Field['activates']): Field => {
  const kind = kindOf(node)
  const options = kind === 'select' || kind === 'multiselect' ? optionsOf(node.selectionList) : undefined
  return { path, node, kind, ...(options ? { options } : {}), ...(activates ? { activates } : {}) }
}

/** Every settable field of a catalog prop list. */
export function fieldsOf(props: unknown[]): Field[] {
  const fields: Field[] = []
  for (const prop of props) {
    if (!isObj(prop)) continue
    if (typeof prop.name !== 'string') { // e.g. timeline: { "keyValue": { ... } }
      for (const [key, node] of Object.entries(prop)) if (isObj(node) && node._type) fields.push(fieldOf(key, node))
      continue
    }
    fields.push(fieldOf(prop.name, prop))
    const sub = isObj(prop.subSelection) ? prop.subSelection : {}
    const onFor = (branch: string): unknown => (prop._type === 'conditionalBoolean' ? branch === '_true' : branch)
    for (const [branch, content] of Object.entries(sub)) {
      if (!isObj(content)) continue
      if (content._type) { // a field directly under the prop (iconDisplay, fromResourceLibrary)
        const select = prop._type === 'conditionalSelect'
        fields.push(fieldOf(`${prop.name}.${branch}`, content, select ? { prop, value: branch } : undefined))
        continue
      }
      for (const [key, node] of Object.entries(content)) {
        if (isObj(node) && node._type) fields.push(fieldOf(`${prop.name}.${key}`, node, { prop, value: onFor(branch) }))
      }
    }
  }
  return fields
}

/** Short names used by saved screens and by people. */
const ALIASES: Record<string, string[]> = {
  options: ['static.staticProps', 'items', 'static.content'],
  staticValue: ['static.value'],
  headerText: ['enableHeaderText.content'],
  headerPosition: ['enableHeaderText.position'],
  footerText: ['enableFooterText.content'],
  footerPosition: ['enableFooterText.position'],
}

export function findField(props: unknown[], name: string): Field | undefined {
  const fields = fieldsOf(props)
  for (const path of [name, ...(ALIASES[name] ?? [])]) {
    const hit = fields.find(f => f.path === path)
    if (hit) return hit
  }
  return undefined
}

// --- list items ---------------------------------------------------------------

/** The named parts of one list item: wrapped ({value:{fields}}), field objects, or plain values. */
function itemParts(template: Json): Record<string, Json> {
  const inner = template._type === 'object' && isObj(template.value) ? template.value : template
  return Object.fromEntries(Object.entries(inner).map(([key, v]) => [
    key,
    isObj(v) && v._type ? v : { _type: typeof v === 'boolean' ? 'boolean' : typeof v === 'number' ? 'number' : 'text', value: v },
  ]))
}

const templateOf = (field: Field): Json | undefined => (Array.isArray(field.node.items) && isObj(field.node.items[0]) ? field.node.items[0] : undefined)

/** Names of the fields one item of a list takes, e.g. ["value", "content"]. */
export function itemKeys(field: Field): string[] {
  const template = templateOf(field)
  return template ? Object.keys(itemParts(template)) : []
}

/** { save, display } / { value, label } from earlier versions and from people -> the item's own field names. */
function renamed(entry: Json, keys: string[]): Json {
  if (keys.includes('text') && keys.includes('value') && entry.text === undefined) { // combobox / dropdown static options
    const save = entry.save ?? entry.value
    return { text: save, value: entry.display ?? entry.label ?? entry.content ?? save }
  }
  const out: Json = { ...entry }
  const take = (key: string, ...from: string[]): void => {
    if (keys.includes(key) && out[key] === undefined) out[key] = from.map(f => entry[f]).find(v => v !== undefined)
  }
  take('value', 'save', 'text', 'key')
  take('content', 'display', 'label')
  take('title', 'label', 'display', 'value')
  return out
}

/** The value as the field accepts it, or undefined when it is not legal. */
export function checkValue(field: Field, raw: unknown): unknown {
  const match = (v: unknown): string | undefined => field.options?.find(o => o.toLowerCase() === String(v).trim().toLowerCase())
  if (field.kind === 'boolean') return typeof raw === 'boolean' ? raw : undefined
  if (field.kind === 'number') {
    const n = typeof raw === 'string' && raw.trim() ? Number(raw) : raw
    if (typeof n !== 'number' || !Number.isFinite(n)) return undefined
    const lo = typeof field.node.minValue === 'number' ? field.node.minValue : -Infinity
    const hi = typeof field.node.maxValue === 'number' ? field.node.maxValue : Infinity
    return Math.min(hi, Math.max(lo, n))
  }
  if (field.kind === 'select') return typeof raw === 'string' ? match(raw) : undefined
  if (field.kind === 'multiselect') {
    const list = (Array.isArray(raw) ? raw : [raw]).flatMap(v => (field.options ? match(v) ?? [] : String(v)))
    return list.length ? list : undefined
  }
  if (field.kind === 'text') {
    if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw)
    return typeof raw === 'string' && raw.trim() ? raw.trim().slice(0, 500) : undefined
  }
  const template = templateOf(field)
  if (!template || !Array.isArray(raw)) return undefined
  const parts = itemParts(template)
  const keys = Object.keys(parts)
  const list = raw.slice(0, 100).flatMap((entry) => {
    // A bare string fills every text field of the item.
    const source = isObj(entry)
      ? renamed(entry, keys)
      : Object.fromEntries(keys.filter(k => kindOf(parts[k]!) === 'text').map(k => [k, entry]))
    const item: Json = {}
    for (const key of keys) {
      if (source[key] === undefined) continue
      const ok = checkValue(fieldOf(key, parts[key]!), source[key])
      if (ok !== undefined) item[key] = ok
    }
    return Object.keys(item).length ? [item] : []
  })
  return list.length ? list : undefined
}

/** Builds one catalog item from the template and the given values. */
function buildItem(template: Json, values: Json): Json {
  const item = JSON.parse(JSON.stringify(template)) as Json
  const inner = item._type === 'object' && isObj(item.value) ? item.value : item
  for (const [key, part] of Object.entries(itemParts(template))) {
    const given = values[key]
    const slot = inner[key]
    if (isObj(slot) && slot._type) {
      if (kindOf(part) === 'list') {
        const nested = checkValue(fieldOf(key, slot), given)
        if (nested !== undefined) writeValue(fieldOf(key, slot), nested)
      } else slot.value = given ?? (kindOf(part) === 'boolean' ? false : kindOf(part) === 'number' ? 0 : '')
    } else inner[key] = given ?? (typeof slot === 'boolean' ? false : '')
  }
  return item
}

/** Writes an already checked value into the catalog object (and switches on the conditional prop above it). */
export function writeValue(field: Field, value: unknown): void {
  if (field.activates) field.activates.prop.value = field.activates.value
  if (field.kind === 'list') {
    const template = templateOf(field)
    const values = checkValue(field, value)
    if (template && Array.isArray(values)) field.node.items = (values as Json[]).map(v => buildItem(template, v))
  } else field.node.value = value
}
