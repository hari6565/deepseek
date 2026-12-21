import { checkTree } from './build.ts'
import type { GridPos, NodeTreeResult, SkeletonNode } from './build.ts'
import { applyEdits, targetsOf } from './edit.ts'
import type { SavedEdit } from './edit.ts'

// Keeps what the user already has when a screen is built again after components were added (humantoai_add).
//  - A group whose components are the same as before is copied from the old skeleton as it is: every size and
//    position, including those from skeleton_maker_edit. Only its top row moves, if a group above it got taller.
//  - A group that gained or lost components takes the fresh layout; the saved edits of its components are replayed
//    on top of it (an edit that would now overlap something is dropped and reported).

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
  mRoot.children = chosen
  let result: NodeTreeResult = merged
  if (checkTree(result).some(p => !baseline.has(p))) {
    return { result: fresh, report: { kept: [], relaid: newGroups.map(g => g.nodeName), replayed: [], dropped: [], note: 'merged layout failed the self-check; used the new layout' } }
  }

  // Replay saved edits on the groups that were laid out again.
  const relaid = new Set(report.relaid)
  for (const e of savedEdits) {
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
  return { result, report }
}
