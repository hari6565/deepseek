import { normalizeScreen, NODE_TYPES } from '../../humantoai/src/catalog.ts'
import { enrichScreen } from '../../humantoai/src/enrich.ts'
import type { EnrichedScreen } from '../../humantoai/src/enrich.ts'
import { parseInput } from '../../skeleton_maker/src/input.ts'
import { buildNodeTree } from '../../skeleton_maker/src/build.ts'
import type { NodeTreeResult, SkeletonNode } from '../../skeleton_maker/src/build.ts'

// Turns the model's answer into the two files the rest of the pipeline reads:
//  - the humantoai screen (components with ids), and
//  - the skeleton node tree, with every group and control placed where the screenshot shows it
//    (24 columns, 4px rows), so panels stay side by side.

export interface Box { left: number, top: number, right: number, bottom: number }
interface RawItem { type: string, label: string, labelVisible: boolean, box: Box }
export interface RawGroup { name: string, kind?: 'table', box: Box, items: RawItem[] }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const TYPES = new Set<string>(NODE_TYPES)
/** Names models like to use for controls the harness calls something else. */
const ALIASES: Record<string, string> = {
  input: 'textinput', textfield: 'textinput', search: 'textinput', searchbar: 'textinput', select: 'dropdown',
  date: 'datepicker', daterange: 'datepicker', daterangepicker: 'datepicker', chart: 'barchart', bar_chart: 'barchart',
  line_chart: 'linechart', pie_chart: 'piechart', donutchart: 'piechart', statcard: 'card', stat: 'card',
  tabs: 'radiogroup', segmented: 'radiogroup', toggle: 'switch', heading: 'text', title: 'text', subtitle: 'text',
  badge: 'label', tag: 'label', schedule: 'timeline', gantt: 'timeline', calendar: 'timeline', img: 'image', logo: 'image',
}

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1000, Math.max(0, v)) : undefined)
function boxOf(v: unknown): Box | undefined {
  if (!isObj(v)) return undefined
  const left = num(v.left), top = num(v.top), right = num(v.right), bottom = num(v.bottom)
  if (left === undefined || top === undefined || right === undefined || bottom === undefined) return undefined
  return right > left && bottom > top ? { left, top, right, bottom } : undefined
}
const union = (boxes: Box[]): Box => ({
  left: Math.min(...boxes.map(b => b.left)),
  top: Math.min(...boxes.map(b => b.top)),
  right: Math.max(...boxes.map(b => b.right)),
  bottom: Math.max(...boxes.map(b => b.bottom)),
})

/** Clean the model's answer. Anything unusable is skipped and reported; an empty result is an error. */
export function readGroups(parsed: unknown): { groups: RawGroup[], warnings: string[] } {
  const warnings: string[] = []
  const list = isObj(parsed) && Array.isArray(parsed.groups) ? parsed.groups : undefined
  if (!list) throw new Error('screenshot_to_ui: the model did not return {"groups":[...]}.')
  const groups: RawGroup[] = []
  const used = new Set<string>()
  const keyFor = (name: string): string => {
    const base = name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'section'
    let key = base
    for (let n = 2; used.has(key); n++) key = `${base}${String(n)}`
    used.add(key)
    return key
  }
  for (const g of list) {
    if (!isObj(g) || !Array.isArray(g.components)) continue
    const items: RawItem[] = []
    for (const c of g.components) {
      if (!isObj(c)) continue
      const raw = String(c.type ?? '').trim().toLowerCase()
      const type = TYPES.has(raw) ? raw : ALIASES[raw.replace(/[\s-]+/g, '')]
      const label = String(c.label ?? '').trim()
      if (!type) { warnings.push(`skipped "${label}": unknown type "${raw}"`); continue }
      const box = boxOf(c.box) ?? boxOf(g.box)
      if (!box) { warnings.push(`skipped "${label}": no position`); continue }
      items.push({ type, label: label || type, labelVisible: c.labelVisible === true, box })
    }
    if (!items.length) continue
    const box = boxOf(g.box) ?? union(items.map(i => i.box))
    const name = String(g.name ?? 'section')
    const columns = items.filter(i => i.type === 'column')
    const others = items.filter(i => i.type !== 'column')
    if (columns.length && (g.kind === 'table' || others.length === 0)) {
      // A table holds only columns: a title or button the model put inside it gets its own group above.
      if (others.length) {
        const split = Math.min(...columns.map(c => c.box.top))
        const headerBox = { ...box, bottom: Math.max(split, box.top + 20) }
        groups.push({ name: keyFor(`${name}header`), box: headerBox, items: others })
        groups.push({ name: keyFor(name), kind: 'table', box: { ...box, top: headerBox.bottom }, items: columns })
      } else groups.push({ name: keyFor(name), kind: 'table', box, items: columns })
    } else if (others.length) {
      if (columns.length) warnings.push(`skipped ${String(columns.length)} column(s) outside a table in "${name}"`)
      groups.push({ name: keyFor(name), box, items: others })
    }
  }
  if (!groups.length) throw new Error('screenshot_to_ui: no components were recognised in the screenshot.')
  return { groups, warnings }
}

/** The humantoai result for these groups (same shape humantoai_generate saves). */
export function toScreen(groups: RawGroup[]): EnrichedScreen {
  const children: Record<string, unknown> = {}
  for (const g of groups) {
    const seen = new Set<string>()
    const lines = g.items.map((item) => {
      const base = item.label.replace(/[^A-Za-z0-9 _]/g, '').trim().replace(/\s+/g, '_').slice(0, 40) || item.type
      let name = base
      for (let n = 2; seen.has(name.toLowerCase()); n++) name = `${base}_${String(n)}`
      seen.add(name.toLowerCase())
      return `${name} as a ${item.type} type`
    })
    children[g.name] = { type: 'group', name: g.name, ...(g.kind ? { nodeGroupType: g.kind } : {}), children: lines }
  }
  const result = normalizeScreen({ type: 'root', name: 'root', children })
  if (!result.screen) throw new Error(`screenshot_to_ui: could not build the screen: ${result.errors.join('; ')}`)
  const screen = enrichScreen(result.screen)
  // Show the text exactly as the screenshot has it ("Job Applicants", not a cleaned-up name).
  for (const g of groups) screen.children[g.name].children.forEach((child, i) => { child.nodeLabel = g.items[i].label })
  return screen
}

// --- placing ------------------------------------------------------------------

interface Cell { r0: number, r1: number, c0: number, c1: number }
const rowsOverlap = (a: Cell, b: Cell): boolean => a.r0 < b.r1 && b.r0 < a.r1
const colsOverlap = (a: Cell, b: Cell): boolean => a.c0 < b.c1 && b.c0 < a.c1

/** Boxes from a model are rough. Trim small side overlaps between neighbours, then push down whatever still collides. */
export function separate(cells: Cell[], gap: number): void {
  const order = [...cells].sort((a, b) => a.r0 - b.r0 || a.c0 - b.c0)
  for (const a of order) {
    for (const b of order) {
      if (a !== b && a.c0 < b.c0 && rowsOverlap(a, b) && colsOverlap(a, b) && a.c1 - b.c0 <= 3 && b.c0 - a.c0 >= 3) a.c1 = b.c0
    }
  }
  const placed: Cell[] = []
  for (const cell of order) {
    for (let hit = placed.find(p => rowsOverlap(p, cell) && colsOverlap(p, cell)); hit; hit = placed.find(p => rowsOverlap(p, cell) && colsOverlap(p, cell))) {
      const height = cell.r1 - cell.r0
      cell.r0 = hit.r1 + gap
      cell.r1 = cell.r0 + height
    }
    placed.push(cell)
  }
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))
/** These take their height from the screenshot; inputs, buttons and text keep the builder's standard height. */
const SIZED_BY_IMAGE = new Set([
  'card', 'barchart', 'linechart', 'piechart', 'list', 'image', 'timeline', 'pivottable', 'treeviewer',
  'documentviewer', 'documentuploadpanel', 'textarea', 'processingtimeline', 'agentresponserenderer', 'richtexteditor', 'signature', 'qrcode',
])
/** The content area of the screenshot is treated as this many pixels wide, so big and small screenshots lay out alike. */
const TARGET_WIDTH = 1200

export function placeFromImage(screen: EnrichedScreen, groups: RawGroup[], image: { width: number, height: number }): NodeTreeResult {
  const tree = buildNodeTree(parseInput(screen)) // standard nodes, labels and heights; positions are replaced below
  const root = tree.nodeTree[0]
  const content = union(groups.map(g => g.box))
  const contentWidth = (content.right - content.left) / 1000 * image.width
  const scale = clamp(TARGET_WIDTH / Math.max(1, contentWidth), 0.4, 3)
  const rows = (units: number): number => Math.round(units / 1000 * image.height * scale / 4)
  const span = (content.right - content.left) || 1

  const groupCells: Cell[] = []
  groups.forEach((raw, gi) => {
    const node = root.children![gi]
    const gb = raw.box
    const r0 = 1 + Math.max(0, rows(gb.top - content.top))
    let c0 = 1 + Math.round((gb.left - content.left) / span * 24)
    let c1 = 1 + Math.round((gb.right - content.left) / span * 24)
    c0 = clamp(c0, 1, 19)
    c1 = clamp(c1, c0 + 6, 25)
    let height = Math.max(rows(gb.bottom - gb.top), 14)

    if (raw.kind === 'table') height = Math.max(height, 40)
    else {
      const gw = (gb.right - gb.left) || 1
      const parts = raw.items.map((item, i) => {
        const id = screen.children[raw.name].children[i].nodeId
        const at = node.children!.findIndex(n => n.nodeId === id)
        const control = node.children![at]
        const before = node.children![at - 1]
        const companion = before && before.nodeType === 'label' && before.nodeName === `${control.nodeName}label` ? before : undefined
        const std = (control.grid.row as { start: number, end: number })
        const own = SIZED_BY_IMAGE.has(item.type) ? Math.max(rows(item.box.bottom - item.box.top), 12) : std.end - std.start
        const labelRows = companion && item.labelVisible ? 9 : 0
        let left = 2 + Math.round((item.box.left - gb.left) / gw * 22)
        let right = 2 + Math.round((item.box.right - gb.left) / gw * 22)
        left = clamp(left, 2, 21)
        right = clamp(right, left + 3, 24)
        const top = Math.max(2, rows(item.box.top - gb.top) - labelRows)
        return { control, companion, showLabel: labelRows > 0, own, cell: { r0: top, r1: top + labelRows + own, c0: left, c1: right } }
      })
      separate(parts.map(p => p.cell), 1)
      const drop = new Set<SkeletonNode>()
      for (const p of parts) {
        const { r0: top, r1: bottom, c0: left, c1: right } = p.cell
        const column = { start: left, end: right }
        if (p.companion && p.showLabel) {
          p.companion.grid.row = { start: top, end: top + 8 }
          p.companion.grid.column = column
        } else if (p.companion) drop.add(p.companion) // no caption in the screenshot: no label node
        p.control.grid.row = { start: bottom - p.own, end: bottom }
        p.control.grid.column = { ...column }
      }
      node.children = node.children!.filter(n => !drop.has(n))
      height = Math.max(height, ...parts.map(p => p.cell.r1 + 2))
    }
    groupCells.push({ r0, r1: r0 + height, c0, c1 })
  })

  separate(groupCells, 2)
  // Panels that start level in the screenshot stay level, even when one of them was pushed down.
  for (let pass = 0; pass < groups.length; pass++) {
    let moved = false
    groups.forEach((g, i) => {
      groups.forEach((other, j) => {
        const by = groupCells[j].r0 - groupCells[i].r0
        if (by <= 0 || Math.abs(g.box.top - other.box.top) > 15 || colsOverlap(groupCells[i], groupCells[j])) return
        groupCells[i].r0 += by
        groupCells[i].r1 += by
        moved = true
      })
    })
    if (!moved) break
    separate(groupCells, 2)
  }
  groupCells.forEach((cell, gi) => {
    const node = root.children![gi]
    node.grid.row = { start: cell.r0, end: cell.r1 }
    node.grid.column = { start: cell.c0, end: cell.c1 }
  })
  return tree
}
