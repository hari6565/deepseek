// Tailwind only builds CSS for classes it finds in its "content" files, and preview code arrives at runtime.
// So the class names of every pushed preview are collected in .preview-classes.txt, which tailwind.config.ts scans.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const FILE = join(process.cwd(), '.preview-classes.txt')
// className="..."  className='...'  className={'...'}  clsx("...
const CLASS_ATTRIBUTE = /(?:className\s*=\s*\{?\s*|clsx\(\s*)(["'`])([^"'`]*)\1/g

export function collectClasses(code: string): void {
  try {
    const known = new Set(existsSync(FILE) ? readFileSync(FILE, 'utf8').split(/\s+/).filter(Boolean) : [])
    const before = known.size
    for (const match of code.matchAll(CLASS_ATTRIBUTE)) {
      // The code generator writes "&" as "&amp;" (JSX turns it back), e.g. [&amp;_input]:!rounded-lg.
      const value = match[2].replace(/&amp;/g, '&').replace(/&gt;/g, '>').replace(/&lt;/g, '<')
      for (const name of value.split(/\s+/)) if (name && !name.includes('${')) known.add(name)
    }
    // Written only when something is new, so re-pushed previews do not rebuild the CSS.
    if (known.size !== before) writeFileSync(FILE, [...known].sort().join('\n'))
  } catch (error) {
    console.warn('preview classes were not saved:', error)
  }
}
