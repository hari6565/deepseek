import { createHash, randomUUID } from 'node:crypto'
import type { Screen } from './catalog.ts'

// Turns the model's compact screen ("Name as a <type> type" strings) into the richer
// humantoai result every consumer receives: each group and control gets its own
// nodeId / nodeName / nodeLabel plus empty mapper and events slots to fill in later.
//
//   { nodeId:"root", nodeType:"root", nodeName:"root", children:{
//       <groupkey>: { nodeId, nodeType:"group", nodeName, [nodeGroupType], mapper:[], events:{},
//                     children:[ { nodeId, nodeType, nodeLabel, nodeName, mapper:[], events:{} }, ... ] } } }
//
// Naming mirrors skeleton_maker/src/build.ts so a control keeps the same nodeName and
// nodeId end to end (skeleton_maker reuses them instead of inventing new ones).

export interface EnrichedChild {
  nodeId: string
  nodeType: string
  nodeLabel: string
  nodeName: string
  mapper: unknown[]
  events: Record<string, never>
}

export interface EnrichedGroup {
  nodeId: string
  nodeType: 'group'
  nodeName: string
  nodeGroupType?: string
  mapper: unknown[]
  events: Record<string, never>
  children: EnrichedChild[]
}

export interface EnrichedScreen {
  nodeId: 'root'
  nodeType: 'root'
  nodeName: 'root'
  children: Record<string, EnrichedGroup>
}

const CHILD_RE = /^\s*(.+?)\s+as\s+(?:a|an)\s+(.+?)\s+type\s*$/i

const freshId = (): string => randomUUID().replace(/-/g, '')
/** "Date_of_birth" -> "Date Of Birth" */
const toWords = (name: string): string =>
  name.split('_').filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
/** "Date_of_birth" -> "dateofbirth" */
const toKey = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]/g, '')

export function enrichScreen(screen: Screen): EnrichedScreen {
  const children: Record<string, EnrichedGroup> = {}
  for (const [key, group] of Object.entries(screen.children)) {
    const kids: EnrichedChild[] = group.children.map((line, index) => {
      const m = CHILD_RE.exec(line)
      if (!m) throw new Error(`humantoai: cannot enrich "${line}" (expected "Name as a <type> type").`)
      const field = m[1].trim()
      const type = m[2].trim().toLowerCase()
      const k = toKey(field)
      // A label gets "label" appended, and the first text of a group is its "headline"
      // (the same two rules skeleton_maker applies).
      const nodeName = type === 'label' ? `${k}label` : type === 'text' && index === 0 ? 'headline' : k
      return { nodeId: freshId(), nodeType: type, nodeLabel: toWords(field), nodeName, mapper: [], events: {} }
    })
    children[key] = {
      nodeId: freshId(),
      nodeType: 'group',
      nodeName: group.name,
      ...(group.nodeGroupType ? { nodeGroupType: group.nodeGroupType } : {}),
      mapper: [],
      events: {},
      children: kids,
    }
  }
  return { nodeId: 'root', nodeType: 'root', nodeName: 'root', children }
}

/**
 * One id for a whole run (humantoai -> skeleton_maker -> uf_body_new): a UUID derived from the
 * node ids in the humantoai result, so every plugin names its saved file the same way without
 * passing anything extra. Same result in = same id out; humantoai and skeleton_maker both compute it.
 */
export function runIdFromNodeIds(ids: string[]): string {
  const bytes = createHash('sha1').update(ids.join('|')).digest().subarray(0, 16)
  bytes[6] = (bytes[6] & 0x0f) | 0x50
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const h = bytes.toString('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** The run id for an enriched screen: its group and control ids, in order. */
export function runIdOf(screen: EnrichedScreen): string {
  return runIdFromNodeIds(Object.values(screen.children).flatMap(g => [g.nodeId, ...g.children.map(c => c.nodeId)]))
}

/**
 * Folder name for an application, from the user's request:
 * "User Registration Form" -> "user_registration_form". Every plugin's files for that
 * application live under <tempDir>/<slug>/{humantoai,skeleton_maker,uf_body_new}/.
 */
export function appSlug(request: string): string {
  const slug = request.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60).replace(/_+$/g, '')
  return slug || 'untitled'
}
