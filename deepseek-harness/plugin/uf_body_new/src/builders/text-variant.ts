// A "text" component gets its font size only from its "variant" prop, so the variant is chosen from the grid box the
// text sits in: rows give the height, columns (of the group, then of the text) give the width. A variant the user
// set stays. Sizes are those of components/Text.tsx in the preview app.

import type { InputNode } from '../types.ts'

const ROW_PX = 4
const COLUMNS = 24
/** Width of the 24 columns on a 1440px screen, where every variant has reached its largest size. */
const CANVAS_PX = 1200
/** Line height, and the average width of a letter, both as a multiple of the font size. */
const LINE = 1.5
const LETTER = 0.6

/** Largest font size in px of each distinct variant, biggest first. */
const VARIANTS: ReadonlyArray<readonly [name: string, px: number]> = [
  ['display-4', 60], ['display-3', 48], ['display-2', 36], ['display-1', 30], ['header-2', 24], ['header-1', 20],
  ['subheader-3', 18], ['subheader-2', 16], ['subheader-1', 14], ['caption-2', 12],
]

const span = (at: { start?: number | null, end?: number | null } | undefined): number | undefined =>
  (at?.start != null && at.end != null && at.end > at.start ? at.end - at.start : undefined)

/** The biggest font size whose single line still fits in the node's rows. */
export function maxFontPx(node: { grid?: { row?: { start?: number | null, end?: number | null } } }): number | undefined {
  const rows = span(node.grid?.row)
  return rows === undefined ? undefined : Math.floor((rows * ROW_PX) / LINE)
}

/** The largest variant at which `content` fits a box of `rows` rows and `width` px, wrapping if there is room. */
export function textVariant(content: string, rows: number, width: number): string {
  const fits = VARIANTS.find(([, px]) => Math.max(1, Math.ceil((content.length * px * LETTER) / width)) * px * LINE <= rows * ROW_PX)
  return (fits ?? VARIANTS[VARIANTS.length - 1]!)[0]
}

/** Sets the variant of every "text" node in the tree (in place). */
export function fitTextVariants(node: InputNode, width = CANVAS_PX): void {
  for (const child of node.children ?? []) {
    const own = (width * (span(child.grid?.column) ?? COLUMNS)) / COLUMNS
    const rows = span(child.grid?.row)
    if (child.nodeType === 'text' && rows !== undefined && !child.props?.variant) {
      child.props = { ...child.props, variant: textVariant(String(child.props?.content ?? child.nodeLabel), rows, own) }
    }
    fitTextVariants(child, own)
  }
}
