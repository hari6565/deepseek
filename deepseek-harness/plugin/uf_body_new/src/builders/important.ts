// Every Tailwind class the user gives a node must be "important", so it wins over the component's own styles:
//   "bg-red-400 hover:bg-red-500"  ->  "!bg-red-400 hover:!bg-red-500"
// Width and height are never taken from classes: the grid layout decides them (change them with skeleton_maker_edit).
// The screen and its groups ARE that grid, so classes that replace it (flex, gap-4, grid-cols-2 ...) are left out too.

/** w-*, h-*, min-w-*, max-h-*, size-*, [width:...] and the like. */
const SIZE = /^-?(?:(?:min|max)-)?[wh]-|^size-|^\[(?:(?:min|max)-)?(?:width|height):/

/** On a group or the screen: another display, flex / grid arrangement or gap would override the column positions. */
const LAYOUT = /^(?:block|inline|inline-block|inline-flex|inline-grid|flex|grid|contents|flow-root)$|^(?:flex-(?:col|row|wrap|nowrap)|grid-(?:cols|rows|flow)|auto-(?:cols|rows)|gap|space-[xy])(?:-|$)/

const blocked = (utility: string, container: boolean): boolean => SIZE.test(utility) || (container && LAYOUT.test(utility))

/** "md:hover:!w-full" -> ["md:hover:", "w-full"]. A "!" in front of a variant ("!hover:...") is dropped. */
function parts(token: string): [variants: string, utility: string] {
  // The utility starts after the last ":" that is not inside [...] or (...).
  let depth = 0
  let start = 0
  for (let i = 0; i < token.length; i++) {
    const c = token[i]
    if (c === '[' || c === '(') depth++
    else if (c === ']' || c === ')') depth--
    else if (c === ':' && depth === 0) start = i + 1
  }
  return [token.slice(0, start).replace(/(^|:)!/g, '$1'), token.slice(start).replace(/^!/, '')]
}

const tokens = (classNames: unknown): string[] => (typeof classNames === 'string' ? classNames.split(/\s+/).filter(Boolean) : [])

/** The classes of a list that importantClasses leaves out. `container` = the list is for a group or the screen. */
export function blockedClasses(classNames: unknown, container = false): string[] {
  return tokens(classNames).filter(token => blocked(parts(token)[1], container))
}

/** Adds "!" in front of each utility (after its variants: "md:hover:!underline") and drops width / height classes. */
export function importantClasses(classNames: unknown, container = false): string {
  return tokens(classNames).map(parts)
    .filter(([, utility]) => utility && !blocked(utility, container))
    .map(([variants, utility]) => `${variants}!${utility}`)
    .join(' ')
}
