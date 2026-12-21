import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { GROUP_KINDS } from './catalog.ts'
import { appSlug } from './enrich.ts'
import type { EnrichedChild, EnrichedGroup, EnrichedScreen } from './enrich.ts'

// "Add components" mode: the user already has a generated application (a humantoai file) and wants
// MORE components in it. The model is asked for the new components only; they are enriched like any
// other result and appended as NEW groups. Everything that was already in the file -- groups, their
// children, and every nodeId / nodeType / nodeName -- is carried over byte for byte.

type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)

export interface Existing {
  screen: EnrichedScreen
  /** Path the screen was read from, when it came from a file. */
  source?: string
  /** <tempDir>/<application> folder, when the file sits in <application>/humantoai/<uuid>.json. */
  appDir?: string
}

/** Check the shape skeleton_maker needs; throws with a specific reason instead of failing later. */
function assertEnriched(value: unknown, where: string): EnrichedScreen {
  if (!isObj(value) || !isObj(value.children)) {
    throw new Error(`humantoai: ${where} is not a humantoai result (expected { nodeId:"root", ..., children:{ <group>: {...} } }).`)
  }
  for (const [key, group] of Object.entries(value.children)) {
    if (!isObj(group) || typeof group.nodeId !== 'string' || !Array.isArray(group.children)) {
      throw new Error(`humantoai: ${where}: group "${key}" is not an enriched group (needs nodeId and a children array). Was it made by an older humantoai?`)
    }
    for (const child of group.children as unknown[]) {
      if (!isObj(child) || typeof child.nodeId !== 'string' || typeof child.nodeType !== 'string' || typeof child.nodeName !== 'string') {
        throw new Error(`humantoai: ${where}: group "${key}" has a child without nodeId/nodeType/nodeName.`)
      }
    }
  }
  return value as unknown as EnrichedScreen
}

/**
 * Load the application to extend. `input` is the path of a humantoai file (preferred), a JSON string,
 * or the result object itself. The `{ filePath }` wrapper that humantoai_generate returns is accepted too.
 */
export function loadExisting(input: unknown): Existing {
  let value: unknown = input
  let source: string | undefined
  for (let hop = 0; hop < 4; hop++) {
    if (typeof value === 'string') {
      const text = value.trim().replace(/^["']|["']$/g, '')
      if (text.startsWith('{')) {
        try { value = JSON.parse(text) } catch (cause) {
          throw new Error(`humantoai: "filePath" looks like JSON but does not parse (${cause instanceof Error ? cause.message : String(cause)}). Pass the path of the saved humantoai file instead.`)
        }
        continue
      }
      if (!existsSync(text)) throw new Error(`humantoai: no such file: ${text}`)
      source = text
      try { value = JSON.parse(readFileSync(text, 'utf8')) } catch (cause) {
        throw new Error(`humantoai: ${text} is not valid JSON (${cause instanceof Error ? cause.message : String(cause)}).`)
      }
      continue
    }
    if (isObj(value) && !isObj(value.children) && typeof value.filePath === 'string') {
      value = value.filePath
      continue
    }
    break
  }
  const screen = assertEnriched(value, source ?? 'the "filePath" value')
  // <app>/humantoai/<uuid>.json -> <app>
  const appDir = source && basename(dirname(source)).toLowerCase() === 'humantoai' ? dirname(dirname(source)) : undefined
  return { screen, source, appDir }
}

const labelOf = (c: Json): string => (typeof c.nodeLabel === 'string' ? c.nodeLabel : String(c.nodeName))
const norm = (v: string): string => v.toLowerCase().replace(/[^a-z0-9]/g, '')

/**
 * The newest "<stage>/*.json" under tempDir, for an application (and optionally one of its screens).
 * Folders are "<app>/<stage>" (a single screen) or "<app>/<screen>/<stage>" (an application with several screens).
 * Names are matched as slugs: an exact folder name beats a loose one ("student dashboard screen" -> student_dashboard).
 */
function newestStageFile(tempDir: string, stage: string, application?: string, screen?: string): string | undefined {
  const slug = (v: string): string => v.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  const wantApp = application ? slug(application) : undefined
  const wantScreen = screen ? slug(screen) : undefined
  const loose = (a: string, b: string): boolean => a.includes(b) || b.includes(a)
  const subdirs = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
    .filter(e => e.isDirectory() && !e.name.startsWith('_') && !e.name.startsWith('.')).map(e => e.name)
  let best: { path: string, score: number, mtime: number } | undefined
  const consider = (segs: string[]): void => {
    const dir = join(tempDir, ...segs, stage)
    if (!existsSync(dir)) return
    let score = 1
    if (wantApp) {
      const s = Math.max(...segs.map(seg => (seg === wantApp ? 3 : loose(seg, wantApp) ? 1 : 0)))
      if (s === 0) return
      score += s
    }
    if (wantScreen) {
      const last = segs[segs.length - 1]
      if (segs.length < 2) return
      const s = last === wantScreen ? 3 : loose(last, wantScreen) ? 1 : 0
      if (s === 0) return
      score += s
    }
    for (const f of readdirSync(dir)) {
      if (!f.toLowerCase().endsWith('.json')) continue
      const path = join(dir, f)
      const mtime = statSync(path).mtimeMs
      if (!best || score > best.score || (score === best.score && mtime > best.mtime)) best = { path, score, mtime }
    }
  }
  for (const app of subdirs(tempDir)) {
    consider([app])
    for (const sub of subdirs(join(tempDir, app))) consider([app, sub])
  }
  return best?.path
}

/**
 * Which application (and screen) is the user working on? With a name, that one; without, the one whose humantoai file
 * was written most recently -- i.e. the one just generated or extended. Returns the newest file's path.
 */
export function findLatestHumantoaiFile(tempDir: string, application?: string, screen?: string): string {
  if (!existsSync(tempDir)) throw new Error(`humantoai: nothing has been generated yet (no folder ${tempDir}). Run humantoai_generate first.`)
  const found = newestStageFile(tempDir, 'humantoai', application, screen)
  if (!found) {
    const what = [application, screen].filter(Boolean).join(' / ')
    throw new Error(what
      ? `humantoai: no generated screen matches "${what}" under ${tempDir}. Generate it first with humantoai_generate, or pass its humantoai file as "filePath".`
      : `humantoai: no humantoai file found under ${tempDir}. Run humantoai_generate first.`)
  }
  return found
}

/** The user message for add mode: what already exists (so nothing is repeated) and what to add. */
export function addModePrompt(existing: EnrichedScreen, request: string): string {
  const lines = Object.entries(existing.children).map(([key, group]) => {
    const kind = typeof group.nodeGroupType === 'string' ? ` (${group.nodeGroupType})` : ''
    const kids = (group.children as unknown as Json[]).map(c => `${labelOf(c)} [${String(c.nodeType)}]`).join(', ')
    return `- ${key}${kind}: ${kids}`
  })
  return [
    'ADD MODE. The application below ALREADY EXISTS and must not be redone or changed.',
    'Existing groups and components:',
    ...lines,
    '',
    `Request: ${request}`,
    '',
    'Reply with the usual JSON object, but containing ONLY the NEW components the request asks for:',
    '- Add exactly the components the request names, nothing more. "a back button" = one button. Do not add titles, extra fields, or anything unrequested. (The "5 to 25 components" rule does not apply here.)',
    '- Never repeat an existing component.',
    '- PLACEMENT. If the request puts the component in or next to something that exists (e.g. "next to the Cancel Settlement button"), '
      + 'use the key of THAT EXISTING group as the group key, list only the new component(s) in its "children", and add "after": "<label of the existing component it goes after>" '
      + '(or "before"). Example: {"type":"root","name":"root","children":{"actiongroup":{"type":"group","name":"actiongroup","after":"Cancel Settlement","children":["Back as a button type"]}}}.',
    '- If the request gives no place, put the new component(s) in a NEW group with a new key that is not used above (e.g. "newgroup").',
    'Respond with the JSON object only.',
  ].join('\n')
}

export interface Placement { after?: string, before?: string }

/** "after"/"before" hints the model put on its groups, keyed like normalizeScreen keys (lowercase letters/digits). */
export function extractPlacements(parsed: unknown): Record<string, Placement> {
  const out: Record<string, Placement> = {}
  if (!isObj(parsed) || !isObj(parsed.children)) return out
  for (const [rawKey, g] of Object.entries(parsed.children)) {
    if (!isObj(g)) continue
    const p: Placement = {}
    if (typeof g.after === 'string' && g.after.trim()) p.after = g.after
    if (typeof g.before === 'string' && g.before.trim()) p.before = g.before
    if (p.after || p.before) out[norm(rawKey)] = p
  }
  return out
}

export interface Merged {
  screen: EnrichedScreen
  /** Keys of the groups that were appended, in order. */
  addedKeys: string[]
  /** Existing groups that received new children: key -> labels of the children added. */
  extended: Record<string, string[]>
}

function findIndex(kids: EnrichedChild[], ref: string): number {
  const r = norm(ref)
  return kids.findIndex(k => norm(k.nodeLabel) === r || norm(k.nodeName) === r)
}

/** Can these controls live in this existing group? (a table takes only columns, an action bar only buttons) */
function fits(group: EnrichedGroup, kids: EnrichedChild[]): boolean {
  const only = group.nodeGroupType ? GROUP_KINDS[group.nodeGroupType]?.only : undefined
  if (only && kids.some(k => k.nodeType !== only)) return false
  return group.nodeGroupType === 'table' || !kids.some(k => k.nodeType === 'column')
}

/**
 * Merge what the model returned into the application.
 *  - A group key that already exists (and the controls fit it): the new controls are inserted into that
 *    group, after/before the component named in the placement hint, else at the end. The group keeps its own
 *    nodeId/nodeType/nodeName and every existing child object is reused untouched.
 *  - Any other group is appended as a NEW group (key suffixed "2", "3", ... if taken).
 * Existing nodeIds / nodeTypes / nodeNames are never altered.
 */
export function mergeAdditions(existing: EnrichedScreen, added: EnrichedScreen, placements: Record<string, Placement> = {}): Merged {
  const children: EnrichedScreen['children'] = { ...existing.children }
  const addedKeys: string[] = []
  const extended: Record<string, string[]> = {}
  const usedIds = new Set<string>()
  for (const g of Object.values(existing.children)) {
    usedIds.add(g.nodeId)
    for (const c of g.children) usedIds.add(c.nodeId)
  }
  const claim = (ids: string[]): void => {
    for (const id of ids) {
      // ids are random UUIDs, so a clash is practically impossible; refuse rather than corrupt the tree.
      if (usedIds.has(id)) throw new Error(`humantoai: generated node id ${id} already exists in the application; try again.`)
      usedIds.add(id)
    }
  }
  for (const [rawKey, group] of Object.entries(added.children)) {
    const current = children[rawKey]
    if (current && fits(current, group.children)) {
      claim(group.children.map(c => c.nodeId))
      const kids = [...current.children]
      const taken = new Set(kids.map(k => k.nodeName))
      const fresh = group.children.map((c) => {
        let name = c.nodeName
        for (let n = 2; taken.has(name); n++) name = `${c.nodeName}${String(n)}`
        taken.add(name)
        return name === c.nodeName ? c : { ...c, nodeName: name }
      })
      const place = placements[rawKey]
      const afterAt = place?.after ? findIndex(kids, place.after) : -1
      const beforeAt = place?.before ? findIndex(kids, place.before) : -1
      const at = afterAt >= 0 ? afterAt + 1 : beforeAt >= 0 ? beforeAt : kids.length
      kids.splice(at, 0, ...fresh)
      children[rawKey] = { ...current, children: kids }
      extended[rawKey] = fresh.map(c => c.nodeLabel)
      continue
    }
    let key = rawKey
    for (let n = 2; key in children; n++) key = `${rawKey}${String(n)}`
    claim([group.nodeId, ...group.children.map(c => c.nodeId)])
    children[key] = key === rawKey ? group : { ...group, nodeName: key }
    addedKeys.push(key)
  }
  return { screen: { ...existing, children }, addedKeys, extended }
}
