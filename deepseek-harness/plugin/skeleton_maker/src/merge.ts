import { alignNodes } from './align.ts'
import { checkTree } from './build.ts'
import type { GridPos, NodeTreeResult, SkeletonNode } from './build.ts'
import { applyEdits, targetsOf } from './edit.ts'
import type { SavedEdit } from './edit.ts'

// Keeps what the user already has when a screen is built again after components were added (humantoai_add).
//  - A group whose components are the same as before is copied from the old skeleton as it is: every size and
//    position, including those from skeleton_maker_edit. Only its top row moves, if a group above it got taller.
//  - A group that gained or lost components takes the fresh layout; the saved edits of its components are replayed
//    on top of it (an edit that would now overlap something is dropped and reported).
//  - A screen with groups SIDE BY SIDE (built from a screenshot) keeps each group where it is: a changed group
//    keeps its columns and top row, a new group goes to the bottom, and only groups that now collide move down.

const pos = (v: unknown): GridPos | undefined => {
  if (typeof v !== 'object' || v === null) return undefined
  const { start, end } = v as { start?: unknown, end?: unknown }
  return typeof start === 'number' && typeof end === 'number' ? { start, end } : undefined
}

/** The components of a group, without the label nodes skeleton_maker draws above labeled controls (those get new ids on every build). */
function realIds(group: SkeletonNode): string {
  const kids = group.children ?? []
  return kids
    .filter((kid, i) => {
      const next = kids[i + 1]
      return !(kid.nodeType === 'label' && next !== undefined && next.nodeType !== 'label' && kid.nodeName === `${next.nodeName}label`)
    })
    .map(kid => kid.nodeId)
    .join('|')
}

const sharesRows = (a: GridPos, b: GridPos): boolean => a.start! < b.end! && b.start! < a.end!
const sharesColumns = (a: SkeletonNode, b: SkeletonNode): boolean => {
  const x = pos(a.grid.column)
  const y = pos(b.grid.column)
  return !x || !y || (x.start! < y.end! && y.start! < x.end!)
}

/** Do any two groups sit next to each other? */
function isSideBySide(groups: SkeletonNode[]): boolean {
  return groups.some((a, i) => groups.slice(i + 1).some((b) => {
    const x = pos(a.grid.row)
    const y = pos(b.grid.row)
    return x !== undefined && y !== undefined && sharesRows(x, y)
  }))
}

/** Places side-by-side groups where they were; a changed group may get taller and push the ones below it. */
function keepPositions(groups: SkeletonNode[], oldGroups: Map<string, SkeletonNode>): void {
  let bottom = Math.max(1, ...[...oldGroups.values()].map(g => pos(g.grid.row)?.end ?? 1))
  for (const g of groups) {
    const row = g.grid.row as GridPos
    const height = row.end! - row.start!
    const old = oldGroups.get(g.nodeId)
    const oldRow = old && pos(old.grid.row)
    if (old && oldRow) {
      row.start = oldRow.start
      row.end = oldRow.start! + height
      const column = pos(old.grid.column)
      if (column) g.grid.column = { ...column }
    } else {
      row.start = bottom + 2
      row.end = row.start + height
      bottom = row.end
    }
  }
  const placed: SkeletonNode[] = []
  for (const g of [...groups].sort((a, b) => pos(a.grid.row)!.start! - pos(b.grid.row)!.start!)) {
    const row = g.grid.row as GridPos
    const hit = () => placed.find(p => sharesColumns(p, g) && sharesRows(pos(p.grid.row)!, pos(row)!))
    for (let other = hit(); other; other = hit()) {
      const height = row.end! - row.start!
      row.start = pos(other.grid.row)!.end! + 2
      row.end = row.start + height
    }
    placed.push(g)
  }
}

type Valued = SkeletonNode & { props?: unknown, commonprops?: unknown }

/** Kept groups are old copies: give their nodes the current prop values from the fresh build (matched by id). */
function takeValues(merged: SkeletonNode, fresh: SkeletonNode): void {
  const byId = new Map<string, Valued>()
  const index = (n: SkeletonNode): void => { byId.set(n.nodeId, n); n.children?.forEach(index) }
  index(fresh)
  const visit = (n: Valued): void => {
    const now = byId.get(n.nodeId)
    if (now?.props) n.props = now.props
    if (now?.commonprops) n.commonprops = now.commonprops
    n.children?.forEach(visit)
  }
  visit(merged)
}

/** Classes come from the screen file; where it has none, those already in the old skeleton (typed by hand) stay. */
function keepClassNames(merged: SkeletonNode, old: SkeletonNode, fresh: SkeletonNode): void {
  // Companion label nodes get a new id on every build, so they are matched by parent and name.
  const collect = (root: SkeletonNode): Map<string, string> => {
    const found = new Map<string, string>()
    const visit = (n: SkeletonNode, parent: string): void => {
      if (n.grid.classNames) { found.set(n.nodeId, n.grid.classNames); found.set(`${parent}/${n.nodeName}`, n.grid.classNames) }
      n.children?.forEach(child => visit(child, n.nodeName))
    }
    visit(root, '')
    return found
  }
  const before = collect(old)
  const now = collect(fresh)
  const visit = (n: SkeletonNode, parent: string): void => {
    const key = `${parent}/${n.nodeName}`
    const value = now.get(n.nodeId) ?? before.get(n.nodeId) ?? before.get(key)
    if (value) n.grid = { ...n.grid, classNames: value }
    n.children?.forEach(child => visit(child, n.nodeName))
  }
  visit(merged, '')
}

export interface KeepReport {
  /** Groups copied unchanged from the old skeleton. */
  kept: string[]
  /** Groups that took the new layout. */
  relaid: string[]
  replayed: string[]
  dropped: string[]
  note?: string
}

export function keepExistingLayout(
  oldResult: NodeTreeResult,
  fresh: NodeTreeResult,
  savedEdits: SavedEdit[],
): { result: NodeTreeResult, report: KeepReport } {
  const report: KeepReport = { kept: [], relaid: [], replayed: [], dropped: [] }
  const oldRoot = oldResult.nodeTree[0]
  const newRoot = fresh.nodeTree[0]
  const newGroups = newRoot?.children ?? []
  const oldGroups = new Map((oldRoot?.children ?? []).map(g => [g.nodeId, g]))
  const baseline = new Set(checkTree(fresh))
  if (!oldRoot || !newRoot || newGroups.some(g => !pos(g.grid.row) || !pos(g.grid.column))) {
    return { result: fresh, report: { ...report, note: 'old layout could not be matched; used the new layout' } }
  }

  const merged = structuredClone(fresh)
  const mRoot = merged.nodeTree[0]
  const chosen: SkeletonNode[] = []
  newGroups.forEach((g) => {
    const old = oldGroups.get(g.nodeId)
    if (old && pos(old.grid.row) && realIds(old) === realIds(g)) {
      chosen.push(structuredClone(old))
      report.kept.push(g.nodeName)
    } else {
      chosen.push(structuredClone(g))
      report.relaid.push(g.nodeName)
    }
  })
  if (isSideBySide(oldRoot.children ?? [])) keepPositions(chosen, oldGroups)
  else {
    // Re-stack the groups top to bottom with the gaps of the new layout, each keeping its own height.
    let cursor = pos(newGroups[0].grid.row)!.start!
    chosen.forEach((g, i) => {
      const row = g.grid.row as GridPos
      const height = row.end! - row.start!
      row.start = cursor
      row.end = cursor + height
      const next = newGroups[i + 1]
      const gap = next ? pos(next.grid.row)!.start! - pos(newGroups[i].grid.row)!.end! : 0
      cursor = row.end + Math.max(0, gap)
    })
  }
  mRoot.children = chosen
  let result: NodeTreeResult = merged
  if (checkTree(result).some(p => !baseline.has(p))) {
    return { result: fresh, report: { kept: [], relaid: newGroups.map(g => g.nodeName), replayed: [], dropped: [], note: 'merged layout failed the self-check; used the new layout' } }
  }

  // Replay saved edits on the groups that were laid out again.
  const relaid = new Set(report.relaid)
  const aligned = new Set<string>()
  for (const e of savedEdits) {
    if (e.align) continue // alignments are replayed as a whole, below
    const target = targetsOf(result.nodeTree[0]).find(t => t.node.nodeName === e.node)
    if (!target || !relaid.has(target.groupName)) continue
    const cur = pos(target.node.grid.column)!
    const curRows = pos(target.node.grid.row)!
    if (cur.start === e.columnStart && cur.end === e.columnEnd && curRows.end! - curRows.start! === e.rows) continue
    const tryApply = applyEdits(result, [{ target, columnStart: e.columnStart, columnEnd: e.columnEnd, rows: e.rows }])
    if (checkTree(tryApply.result).some(p => !baseline.has(p))) { report.dropped.push(e.node); continue }
    result = tryApply.result
    report.replayed.push(e.node)
  }
  for (const e of savedEdits) {
    if (!e.align) continue
    const key = `${e.align.mode}:${e.align.nodes.join('|')}`
    const target = targetsOf(result.nodeTree[0]).find(t => t.node.nodeName === e.node)
    if (aligned.has(key) || !target || !relaid.has(target.groupName)) continue
    aligned.add(key)
    try {
      result = alignNodes(result, e.align).result
      report.replayed.push(...e.align.nodes)
    } catch { report.dropped.push(...e.align.nodes) }
  }
  takeValues(result.nodeTree[0], newRoot)
  keepClassNames(result.nodeTree[0], oldRoot, newRoot)
  return { result, report }
}
