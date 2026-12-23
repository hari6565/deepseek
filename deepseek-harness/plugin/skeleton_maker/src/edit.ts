import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { alignNodes, parseAlign } from './align.ts'
import type { AlignRequest } from './align.ts'
import { checkTree } from './build.ts'
import type { GridPos, NodeTreeResult, SkeletonNode } from './build.ts'
import { complete, parseJson } from './layout-ai.ts'
import type { ChatMessage, LayoutConfig } from './layout-ai.ts'

// Edit an ALREADY BUILT screen from a plain-language instruction ("edit the Receipt Upload width little bit
// small"). The layout model only decides the new grid numbers for the components the instruction names; this
// file finds the nodes, validates the numbers, applies them, and moves whatever sits below when a height changes.
// Ids, names, types, labels, mapper and events are never touched.

type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)

/** One layout edit, remembered in the skeleton file so it survives a re-layout of the group it sits in. */
export interface SavedEdit { node: string, columnStart: number, columnEnd: number, rows: number, align?: AlignRequest }

export interface LoadedSkeleton {
  result: NodeTreeResult
  source: string
  /** Edits made with skeleton_maker_edit, newest per component. */
  edits: SavedEdit[]
}

const isSavedEdit = (e: unknown): e is SavedEdit => isObj(e) && typeof e.node === 'string'
  && typeof e.columnStart === 'number' && typeof e.columnEnd === 'number' && typeof e.rows === 'number'

/** Read a skeleton_maker file ({ nodeTree: [ root ] }). */
export function loadSkeleton(path: string): LoadedSkeleton {
  const clean = path.trim().replace(/^["']|["']$/g, '')
  if (!existsSync(clean)) throw new Error(`skeleton_maker_edit: no such file: ${clean}`)
  let parsed: unknown
  try { parsed = JSON.parse(readFileSync(clean, 'utf8')) } catch (cause) {
    throw new Error(`skeleton_maker_edit: ${clean} is not valid JSON (${cause instanceof Error ? cause.message : String(cause)}).`)
  }
  const tree = isObj(parsed) ? parsed.nodeTree : undefined
  if (!Array.isArray(tree) || tree.length !== 1 || !isObj(tree[0]) || !Array.isArray(tree[0].children)) {
    throw new Error(`skeleton_maker_edit: ${clean} is not a skeleton_maker file (expected { "nodeTree": [ <root with children> ] }).`)
  }
  const edits = Array.isArray(parsed.layoutEdits) ? parsed.layoutEdits.filter(isSavedEdit) : []
  return { result: { nodeTree: tree as SkeletonNode[] }, source: clean, edits }
}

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

/** The screen to edit: the one named, else the one whose skeleton file was written most recently. */
export function findLatestSkeletonFile(tempDir: string, application?: string, screen?: string): string {
  if (!existsSync(tempDir)) throw new Error(`skeleton_maker_edit: nothing has been generated yet (no folder ${tempDir}).`)
  const found = newestStageFile(tempDir, 'skeleton_maker', application, screen)
  if (!found) {
    const what = [application, screen].filter(Boolean).join(' / ')
    throw new Error(what
      ? `skeleton_maker_edit: no skeleton found for "${what}" under ${tempDir}. Build it first with skeleton_maker_generate.`
      : `skeleton_maker_edit: no skeleton_maker file found under ${tempDir}. Run skeleton_maker_generate first.`)
  }
  return found
}

// --- what the model may edit ----------------------------------------------------

interface Target {
  handle: number
  node: SkeletonNode
  parent: SkeletonNode
  /** A top-level group box, not a control. */
  container: boolean
  /** The label drawn above this control (a separate node that must stay aligned with it). */
  companion?: SkeletonNode
  groupName: string
}

const pos = (v: unknown): GridPos | undefined => {
  if (!isObj(v)) return undefined
  const { start, end } = v
  return typeof start === 'number' && typeof end === 'number' ? { start, end } : undefined
}
const colOf = (n: SkeletonNode): GridPos | undefined => pos(n.grid.column)
const rowOf = (n: SkeletonNode): GridPos | undefined => pos(n.grid.row)

/** Every group and every positioned control; a label that belongs to the control after it is folded into that control. */
export function targetsOf(tree: SkeletonNode): Target[] {
  const out: Target[] = []
  for (const group of tree.children ?? []) {
    if (!colOf(group) || !rowOf(group)) continue
    out.push({ handle: out.length + 1, node: group, parent: tree, container: true, groupName: group.nodeName })
    if (group.nodeGroupType === 'table') continue // table columns have no grid of their own
    const kids = group.children ?? []
    kids.forEach((kid, i) => {
      if (!colOf(kid) || !rowOf(kid)) return
      const next = kids[i + 1]
      // companion label: a label node named "<control>label" sitting right before its control
      const isCompanion = kid.nodeType === 'label' && next !== undefined && next.nodeType !== 'label'
        && kid.nodeName === `${next.nodeName}label`
      if (isCompanion) return
      const prev = kids[i - 1]
      const companion = prev !== undefined && prev.nodeType === 'label' && prev.nodeName === `${kid.nodeName}label` ? prev : undefined
      out.push({ handle: out.length + 1, node: kid, parent: group, container: false, ...(companion ? { companion } : {}), groupName: group.nodeName })
    })
  }
  return out
}

function describe(targets: Target[]): string {
  return targets.map((t) => {
    const c = colOf(t.node) as GridPos
    const r = rowOf(t.node) as GridPos
    const label = t.node.nodeLabel || t.node.nodeName
    const what = t.container ? `GROUP "${t.node.nodeName}"` : `${t.node.nodeType} "${label}"${t.companion ? ' (+its label above)' : ''} in group "${t.groupName}"`
    return `${String(t.handle)}: ${what} | columns ${String(c.start)}-${String(c.end)} (width ${String(c.end! - c.start!)}) | rows ${String(r.start)}-${String(r.end)} (height ${String(r.end! - r.start!)})`
  }).join('\n')
}

export const EDIT_SYSTEM_PROMPT = `You are the UI layout editor of a low-code screen builder. A screen is already built; the user asks for a SMALL change to how some component is laid out. You never add, remove, rename or retype components: you only change where a component sits or how big it is, by giving new grid numbers.

GRID
- Every group is a container with 24 columns (grid lines 1 to 25). A control sits between two grid lines: "columnStart" (first line) and "columnEnd" (the line it stops BEFORE). Width = columnEnd - columnStart.
- Controls inside a group may use lines 2 to 24 (columnStart >= 2, columnEnd <= 24, width >= 2). A GROUP itself may use lines 1 to 25.
- Rows are 4px tall units. "rows" is a component's height in those units (>= 2).
- Components in the same row sit side by side; they must not overlap each other.

HOW TO EDIT
- Find the component(s) the user names (match the label, ignoring case and spacing). Change ONLY what was asked; return only components that change.
- Keep the left edge (columnStart) the same when the user only asks for a narrower/wider component, unless they ask to center it or move it. "center" = equal empty columns on both sides inside lines 2..24.
- How much: "a little bit / slightly / a bit" = about 10-20% of the CURRENT width (at least 2 columns, rounded); "smaller / narrower / reduce" with no amount = about 25%; "much / a lot / half" = 40-50%. "bigger / wider / increase" is the same scale upward but never beyond line 24 (or 25 for a group). Heights use the same scale on "rows".
- A control that shows "(+its label above)" moves together with its label automatically: give the numbers for the control only.
- Never make a component overlap a neighbour in its row: if you widen it, stay clear of the next component.

OUTPUT -- ONLY one JSON object, no prose, no markdown fences:
{"edits":[{"node":<number from the list>,"columnStart":<n>,"columnEnd":<n>,"rows":<n>}],"summary":"<one short sentence of what you changed>"}
Include only the fields that change (columnStart/columnEnd together; rows alone is fine). If the instruction does not match any component, reply {"edits":[],"problem":"<why>"}.`

export interface AppliedEdit {
  node: string
  label: string
  group: string
  before: { columnStart: number, columnEnd: number, rows: number, rowStart?: number }
  after: { columnStart: number, columnEnd: number, rows: number, rowStart?: number }
  /** Set when the component was part of a "same row / same column" instruction. */
  align?: AlignRequest
}

export interface EditOutcome {
  result: NodeTreeResult
  applied: AppliedEdit[]
  summary: string
}

export interface Resolved {
  target: Target
  columnStart?: number
  columnEnd?: number
  rows?: number
}

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v)

/** Check the model's edits against the grid rules; returns what to apply or a list of problems. */
function resolveEdits(targets: Target[], raw: unknown): { edits: Resolved[], errors: string[] } {
  const errors: string[] = []
  const edits: Resolved[] = []
  const list = isObj(raw) && Array.isArray(raw.edits) ? raw.edits : undefined
  if (!list) return { edits, errors: ['the reply must be {"edits":[...],"summary":"..."}'] }
  const seen = new Set<number>()
  list.forEach((e: unknown, i) => {
    const at = `edit ${String(i)}`
    if (!isObj(e) || !isInt(e.node)) { errors.push(`${at}: "node" must be a number from the list`); return }
    const target = targets.find(t => t.handle === e.node)
    if (!target) { errors.push(`${at}: there is no component number ${String(e.node)}`); return }
    if (seen.has(target.handle)) { errors.push(`${at}: component ${String(target.handle)} appears twice`); return }
    seen.add(target.handle)
    const cur = colOf(target.node) as GridPos
    const curRows = rowOf(target.node) as GridPos
    const start = e.columnStart === undefined ? cur.start! : e.columnStart
    const end = e.columnEnd === undefined ? cur.end! : e.columnEnd
    const rows = e.rows === undefined ? undefined : e.rows
    if (!isInt(start) || !isInt(end)) { errors.push(`${at}: columnStart/columnEnd must be whole numbers`); return }
    if (rows !== undefined && (!isInt(rows) || rows < 2 || rows > 400)) { errors.push(`${at}: rows must be a whole number from 2 to 400`); return }
    const lo = target.container ? 1 : 2
    const hi = target.container ? 25 : 24
    const minWidth = target.container ? 6 : 2
    if (start < lo || end > hi) errors.push(`${at}: columns ${String(start)}-${String(end)} are outside ${String(lo)}-${String(hi)} for ${target.container ? 'a group' : 'a control'}`)
    else if (end - start < minWidth) errors.push(`${at}: width ${String(end - start)} is below the minimum ${String(minWidth)}`)
    else if (start === cur.start && end === cur.end && (rows === undefined || rows === curRows.end! - curRows.start!)) errors.push(`${at}: nothing changes for component ${String(target.handle)}`)
    else edits.push({ target, columnStart: start, columnEnd: end, ...(rows !== undefined ? { rows } : {}) })
  })
  return { edits, errors }
}

/** Apply validated edits to a deep copy. A height change pushes everything below it (in the group, then the groups below) by the same amount. */
export function applyEdits(result: NodeTreeResult, edits: Resolved[]): { result: NodeTreeResult, applied: AppliedEdit[] } {
  const copy = structuredClone(result)
  const byId = new Map<string, SkeletonNode>()
  const index = (n: SkeletonNode): void => { byId.set(n.nodeId, n); n.children?.forEach(index) }
  copy.nodeTree.forEach(index)
  const root = copy.nodeTree[0]
  const applied: AppliedEdit[] = []

  for (const edit of edits) {
    const node = byId.get(edit.target.node.nodeId)!
    const parent = byId.get(edit.target.parent.nodeId)!
    const col = node.grid.column as GridPos
    const row = node.grid.row as GridPos
    const before = { columnStart: col.start!, columnEnd: col.end!, rows: row.end! - row.start! }
    col.start = edit.columnStart!
    col.end = edit.columnEnd!
    // the label above a control follows its control's columns
    const companion = edit.target.companion ? byId.get(edit.target.companion.nodeId) : undefined
    if (companion) {
      const cc = companion.grid.column as GridPos
      cc.start = edit.columnStart!
      cc.end = edit.columnEnd!
    }
    if (edit.rows !== undefined) {
      const oldEnd = row.end!
      const delta = edit.rows - (row.end! - row.start!)
      row.end = row.start! + edit.rows
      if (delta !== 0) {
        if (edit.target.container) {
          // a whole group got taller/shorter: shift the groups below it
          for (const sib of root.children ?? []) {
            const r = rowOf(sib)
            if (sib !== node && r && r.start! >= oldEnd) { (sib.grid.row as GridPos).start! += delta; (sib.grid.row as GridPos).end! += delta }
          }
        } else {
          // shift what is below this control inside its group, grow the group, then shift the groups below it
          for (const sib of parent.children ?? []) {
            const r = rowOf(sib)
            if (sib !== node && r && r.start! >= oldEnd) { (sib.grid.row as GridPos).start! += delta; (sib.grid.row as GridPos).end! += delta }
          }
          const pr = parent.grid.row as GridPos
          const parentOldEnd = pr.end!
          pr.end! += delta
          for (const sib of root.children ?? []) {
            const r = rowOf(sib)
            if (sib !== parent && r && r.start! >= parentOldEnd) { (sib.grid.row as GridPos).start! += delta; (sib.grid.row as GridPos).end! += delta }
          }
        }
      }
    }
    applied.push({
      node: node.nodeName,
      label: node.nodeLabel || node.nodeName,
      group: edit.target.groupName,
      before,
      after: { columnStart: col.start, columnEnd: col.end, rows: row.end! - row.start! },
    })
  }
  return { result: copy, applied }
}

/**
 * Ask the model for the edits, validate them (grid rules + no new overlaps), and apply them.
 * Mistakes go back to the model for up to `maxRepairAttempts` corrections; there is no silent fallback for an edit.
 */
export async function editSkeleton(cfg: LayoutConfig, loaded: LoadedSkeleton, instruction: string, signal: AbortSignal): Promise<EditOutcome> {
  const root = loaded.result.nodeTree[0]
  const targets = targetsOf(root)
  if (targets.length === 0) throw new Error('skeleton_maker_edit: the screen has no positioned components to edit.')
  // "same row / same column" is computed exactly, without the model (it cannot move rows)
  const align = parseAlign(instruction, root)
  if (align) {
    const aligned = alignNodes(loaded.result, align)
    return { ...aligned, summary: `placed ${String(align.nodes.length)} components in the same ${align.mode}` }
  }
  const baseline = new Set(checkTree(loaded.result))
  const conversation: ChatMessage[] = [
    { role: 'system', content: EDIT_SYSTEM_PROMPT },
    { role: 'user', content: `Components of the screen (number: what | current columns | current rows):\n${describe(targets)}\n\nInstruction: ${instruction}\n\nReply with the JSON object only.` },
  ]
  const rounds = Math.max(0, Math.floor(cfg.maxRepairAttempts)) + 1
  let lastProblem = ''
  for (let round = 1; round <= rounds; round++) {
    const raw = await complete(cfg, conversation, signal)
    let parsed: unknown
    try { parsed = parseJson(raw) } catch (cause) {
      lastProblem = `the reply was not valid JSON (${cause instanceof Error ? cause.message : String(cause)})`
      conversation.push({ role: 'assistant', content: raw }, { role: 'user', content: `${lastProblem}. Reply again with the JSON object only.` })
      continue
    }
    if (isObj(parsed) && Array.isArray(parsed.edits) && parsed.edits.length === 0) {
      const why = typeof parsed.problem === 'string' ? parsed.problem : 'no matching component'
      throw new Error(`skeleton_maker_edit: could not apply "${instruction}": ${why}`)
    }
    const { edits, errors } = resolveEdits(targets, parsed)
    let problems = errors
    if (errors.length === 0) {
      const applied = applyEdits(loaded.result, edits)
      const fresh = checkTree(applied.result).filter(p => !baseline.has(p))
      if (fresh.length === 0) {
        const summary = isObj(parsed) && typeof parsed.summary === 'string' ? parsed.summary : ''
        return { result: applied.result, applied: applied.applied, summary }
      }
      problems = fresh
    }
    lastProblem = problems.slice(0, 6).join('; ')
    if (round < rounds) {
      conversation.push(
        { role: 'assistant', content: raw },
        { role: 'user', content: `That edit is not valid:\n- ${problems.slice(0, 8).join('\n- ')}\nReply again with the corrected JSON object only.` },
      )
    }
  }
  throw new Error(`skeleton_maker_edit: the layout model could not produce a valid edit for "${instruction}": ${lastProblem}`)
}

/** A stable id for the edited file: same screen + same result = same uuid, a different edit = a new one. */
export function editedRunId(result: NodeTreeResult): string {
  const bytes = createHash('sha1').update('layout-edit|').update(JSON.stringify(result)).digest().subarray(0, 16)
  bytes[6] = (bytes[6] & 0x0f) | 0x50
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const h = bytes.toString('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** The edit list after one more skeleton_maker_edit: the newest edit per component wins. */
export function mergeSavedEdits(previous: SavedEdit[], applied: AppliedEdit[]): SavedEdit[] {
  const next = new Map(previous.map(e => [e.node, e]))
  for (const a of applied) {
    next.set(a.node, { node: a.node, columnStart: a.after.columnStart, columnEnd: a.after.columnEnd, rows: a.after.rows, ...(a.align ? { align: a.align } : {}) })
  }
  return [...next.values()]
}
