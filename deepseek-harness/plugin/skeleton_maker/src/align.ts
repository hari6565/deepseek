import { checkTree } from './build.ts'
import type { GridPos, NodeTreeResult, SkeletonNode } from './build.ts'
import { targetsOf } from './edit.ts'
import type { AppliedEdit } from './edit.ts'

// "Put A, B, C in the same row / column". Computed here, not by the model, so it is always exact:
//   same row    -> every named component gets the SAME row.start
//   same column -> every named component gets the SAME column.start
// Components that would then be covered move below, and the group (and the groups under it) follow.

export type AlignMode = 'row' | 'column'
export type AlignSide = 'left' | 'center' | 'right'
export interface AlignRequest { mode: AlignMode, nodes: string[], side?: AlignSide }

const FIRST_COL = 2
const LAST_COL = 24
const GAP_ROWS = 6

const norm = (v: string): string => v.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Like norm, but a plural "s" does not matter either: "Export Reimbursement" names "Export Reimbursements". */
export const loose = (v: string): string => v.toLowerCase().split(/[^a-z0-9]+/)
  .map(w => (w.length > 3 && !w.endsWith('ss') ? w.replace(/s$/, '') : w)).join('')

/** The sentence with the component names taken out, so that "Add User" or "Cost Center" is not read as an instruction. */
export function withoutNames(text: string, labels: string[]): string {
  let rest = text
  for (const label of [...labels].sort((a, b) => b.length - a.length)) {
    const words = label.split(/[^A-Za-z0-9]+/).filter(Boolean).map(w => (w.length > 3 ? `${w.replace(/s$/i, '')}s?` : w))
    if (words.length) rest = rest.replace(new RegExp(words.join('[^A-Za-z0-9]*'), 'gi'), ' ')
  }
  return rest
}

/** "right side", "to the left", "in the center": where in the group the components go. */
function sideOf(text: string): AlignSide | undefined {
  const at = (word: string): boolean => new RegExp(
    `\\b${word}[\\s-]*(side|hand|corner|end|most|align)|\\balign(ed)?\\s+${word}\\b`
    + `|\\b(to|on|in|at|towards?)\\s+(the\\s+)?${word}\\b(?!\\s+of\\s+(?!(the\\s+)?(screen|page|form|group|row)))`, 'i').test(text)
  if (at('right')) return 'right'
  if (at('left')) return 'left'
  return /\bcent(er|re)(ed)?\b|\bin\s+the\s+middle\b/i.test(text) ? 'center' : undefined
}

const ROW_WORDS = /same\s*(line|row)|(one|a|single)\s+(line|row)|horizontal|side\s*by\s*side|\bin\s*line\b/i
const COLUMN_WORDS = /same\s*col(umn)?|(one|a|single)\s+col(umn)?|vertical|one\s+(below|under)\s+(the\s+)?(other|another)|\bstack/i

/** Understands an alignment instruction and which components it names (in the order named). */
export function parseAlign(instruction: string, tree: SkeletonNode): AlignRequest | undefined {
  const mode: AlignMode | undefined = ROW_WORDS.test(instruction) ? 'row' : COLUMN_WORDS.test(instruction) ? 'column' : undefined
  if (!mode) return undefined
  // "in Approval List screen" names the screen, not a component
  const text = loose(instruction.replace(/\b(in|on|of)\s+(the\s+)?[\w ]{1,40}?\s+screen\b/gi, ' '))
  const controls = targetsOf(tree).filter(t => !t.container)
  const keys = controls
    .flatMap(t => [t.node.nodeLabel, t.node.nodeName].map(k => ({ key: loose(k ?? ''), name: t.node.nodeName })))
    .filter(k => k.key.length >= 3)
    .sort((a, b) => b.key.length - a.key.length) // longest first: "amount range" before "amount"
  let rest = text
  const found = new Map<string, number>()
  for (const { key, name } of keys) {
    if (found.has(name)) continue
    const at = rest.indexOf(key)
    if (at < 0) continue
    found.set(name, at)
    rest = `${rest.slice(0, at)}${'#'.repeat(key.length)}${rest.slice(at + key.length)}`
  }
  let nodes = [...found.entries()].sort((a, b) => a[1] - b[1]).map(([name]) => name)
  if (nodes.length < 2 && /buttons/i.test(instruction)) {
    // "all buttons": those of the group named, else of the group that has the most
    const buttons = controls.filter(t => t.node.nodeType === 'button')
    const count = (g: string): number => (norm(instruction).includes(norm(g)) ? 1000 : 0) + buttons.filter(b => b.groupName === g).length
    const best = [...new Set(buttons.map(b => b.groupName))].sort((a, b) => count(b) - count(a))[0]
    nodes = buttons.filter(b => b.groupName === best).map(t => t.node.nodeName)
  }
  if (nodes.length < 2) return undefined
  const labels = controls.filter(t => nodes.includes(t.node.nodeName)).map(t => t.node.nodeLabel || t.node.nodeName)
  const side = sideOf(withoutNames(instruction, labels))
  return { mode, nodes, ...(side ? { side } : {}) }
}

/** First grid column of a block that is `width` columns wide, on the side asked for. */
const sideStart = (side: AlignSide, width: number): number => side === 'left' ? FIRST_COL
  : side === 'right' ? LAST_COL - width : FIRST_COL + Math.floor((LAST_COL - FIRST_COL - width) / 2)

/** A component together with the label drawn above it. */
interface Cell { node: SkeletonNode, companion?: SkeletonNode }

const rowOf = (n: SkeletonNode): GridPos => n.grid.row as GridPos
const colOf = (n: SkeletonNode): GridPos => n.grid.column as GridPos
const top = (c: Cell): number => Math.min(rowOf(c.node).start!, c.companion ? rowOf(c.companion).start! : Infinity)
const bottom = (c: Cell): number => rowOf(c.node).end!
const overlaps = (a: Cell, b: Cell): boolean => top(a) < bottom(b) && top(b) < bottom(a)
  && colOf(a.node).start! < colOf(b.node).end! && colOf(b.node).start! < colOf(a.node).end!

function shift(cell: Cell, delta: number): void {
  for (const n of [cell.node, cell.companion]) {
    if (!n) continue
    rowOf(n).start! += delta
    rowOf(n).end! += delta
  }
}

function setColumns(cell: Cell, start: number, end: number): void {
  for (const n of [cell.node, cell.companion]) {
    if (n) n.grid.column = { start, end }
  }
}

/** Largest vertical hole between the components of a group (at least the normal gap). */
function largestGap(cells: Cell[]): number {
  let reach: number | undefined
  let gap = GAP_ROWS
  for (const c of [...cells].sort((a, b) => top(a) - top(b))) {
    if (reach !== undefined) gap = Math.max(gap, top(c) - reach)
    reach = Math.max(reach ?? 0, bottom(c))
  }
  return gap
}

/** Closes holes left by the moved components, without changing how the others sit relative to each other. */
function compact(cells: Cell[], maxGap: number): void {
  const ordered = [...cells].sort((a, b) => top(a) - top(b))
  let reach: number | undefined
  ordered.forEach((c, i) => {
    if (reach !== undefined && top(c) - reach > maxGap) {
      const up = top(c) - reach - GAP_ROWS
      for (const later of ordered.slice(i)) shift(later, -up)
    }
    reach = Math.max(reach ?? 0, bottom(c))
  })
}

export function alignNodes(result: NodeTreeResult, request: AlignRequest): { result: NodeTreeResult, applied: AppliedEdit[] } {
  const copy = structuredClone(result)
  const root = copy.nodeTree[0]
  const targets = targetsOf(root).filter(t => !t.container)
  const picked = request.nodes.map((name) => {
    const t = targets.find(x => x.node.nodeName === name)
    if (!t) throw new Error(`skeleton_maker_edit: there is no component "${name}" on this screen.`)
    return t
  })
  const group = picked[0].parent
  if (picked.some(t => t.parent !== group)) {
    const where = picked.map(t => `"${t.node.nodeLabel || t.node.nodeName}" is in ${t.groupName}`).join(', ')
    throw new Error(`skeleton_maker_edit: these components are in different groups, and row/column numbers are counted inside each group: ${where}.`)
  }
  const cells: Cell[] = targets.filter(t => t.parent === group).map(t => ({ node: t.node, ...(t.companion ? { companion: t.companion } : {}) }))
  const moving = picked.map(t => cells.find(c => c.node === t.node)!)
  const others = cells.filter(c => !moving.includes(c))
  const state = (c: Cell) => ({ columnStart: colOf(c.node).start!, columnEnd: colOf(c.node).end!, rowStart: rowOf(c.node).start!, rows: rowOf(c.node).end! - rowOf(c.node).start! })
  const before = new Map(cells.map(c => [c, state(c)]))
  const maxGap = largestGap(cells)
  const groupRows = rowOf(group)
  const slack = (groupRows.end! - groupRows.start!) - Math.max(...cells.map(bottom))

  const startTop = Math.min(...moving.map(top))
  if (request.mode === 'row') {
    // the SAME row.start for every control; a label above a control sits just over it
    const rowStart = startTop + Math.max(...moving.map(c => rowOf(c.node).start! - top(c)))
    for (const c of moving) shift(c, rowStart - rowOf(c.node).start!)
    const room = LAST_COL - FIRST_COL
    const gaps = moving.length - 1
    let widths = moving.map(c => colOf(c.node).end! - colOf(c.node).start!)
    if (widths.reduce((a, b) => a + b, 0) + gaps > room) {
      const each = Math.floor((room - gaps) / moving.length)
      if (each < 2) throw new Error(`skeleton_maker_edit: ${String(moving.length)} components do not fit in one row.`)
      widths = widths.map(w => Math.min(w, each))
    }
    const total = widths.reduce((a, b) => a + b, 0) + gaps
    // the side asked for, else where the left-most of them already is
    let col = request.side ? sideStart(request.side, total)
      : Math.max(FIRST_COL, Math.min(Math.min(...moving.map(c => colOf(c.node).start!)), LAST_COL - total))
    moving.forEach((c, i) => {
      setColumns(c, col, col + widths[i])
      col += widths[i] + 1
    })
  } else {
    // the SAME column.start for every control, stacked in the order named
    const left = Math.min(...moving.map(c => colOf(c.node).start!))
    const widest = Math.max(...moving.map(c => colOf(c.node).end! - colOf(c.node).start!))
    const width = Math.min(LAST_COL - (request.side ? FIRST_COL : left), widest)
    const colStart = request.side ? sideStart(request.side, width) : left
    let y = startTop
    for (const c of moving) {
      shift(c, y - top(c))
      setColumns(c, colStart, colStart + width)
      y = bottom(c) + GAP_ROWS
    }
  }

  // whatever is now covered (and everything from there down) moves below the aligned components
  const bandTop = Math.min(...moving.map(top))
  const bandBottom = Math.max(...moving.map(bottom))
  if (others.some(o => moving.some(m => overlaps(o, m)))) {
    const below = others.filter(o => top(o) >= bandTop || moving.some(m => overlaps(o, m)))
    const delta = bandBottom + GAP_ROWS - Math.min(...below.map(top))
    for (const o of below) shift(o, delta)
  }
  compact(cells, maxGap)

  // the group takes the height it now needs; the groups under it move by the same amount
  const oldEnd = groupRows.end!
  const delta = groupRows.start! + Math.max(...cells.map(bottom)) + slack - oldEnd
  if (delta !== 0) {
    const cols = colOf(group)
    groupRows.end = oldEnd + delta
    for (const sib of root.children ?? []) {
      if (sib === group || rowOf(sib).start! < oldEnd) continue
      const c = colOf(sib)
      if (c.start! >= cols.end! || cols.start! >= c.end!) continue // beside, not under
      shift({ node: sib }, delta)
    }
  }

  const baseline = new Set(checkTree(result))
  const fresh = checkTree(copy).filter(p => !baseline.has(p))
  if (fresh.length) throw new Error(`skeleton_maker_edit: could not align without overlapping: ${fresh.slice(0, 3).join('; ')}`)

  const applied: AppliedEdit[] = []
  for (const c of cells) {
    const was = before.get(c)!
    const now = state(c)
    const named = moving.includes(c)
    if (!named && JSON.stringify(was) === JSON.stringify(now)) continue
    applied.push({
      node: c.node.nodeName,
      label: c.node.nodeLabel || c.node.nodeName,
      group: group.nodeName,
      before: was,
      after: now,
      ...(named ? { align: request } : {}),
    })
  }
  return { result: copy, applied }
}
