import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-tools'
import { createUserMessage } from '../../../packages/llm/llm/src/message.ts'
import { parseAlign } from './align.ts'
import type { AlignRequest } from './align.ts'
import type { SkeletonNode } from './build.ts'

// The user just says "In User List screen, Add User, Edit User and Refresh button in same line". A small model
// does not reliably pick skeleton_maker_edit for that (it reaches for CSS classes or rebuilds the screen), so
// the plugin recognises the sentence itself: it tells the model which call to make, and refuses the tools
// that would change the screen some other way during that turn.

/** Tools that must not be used to answer an alignment request. */
export const WRONG_TOOLS = new Set([
  'humantoai_generate', 'humantoai_add', 'humantoai_style', 'humantoai_beautify', 'humantoai_props', 'skeleton_maker_generate',
])

export interface AlignHit { path: string, app: string, screen?: string, request: AlignRequest }

const norm = (v: string): string => v.toLowerCase().replace(/[^a-z0-9]/g, '')

/** True when the sentence also asks to create or add something (then it is not only an alignment). */
function asksForNewThings(text: string, labels: string[]): boolean {
  let rest = text
  // "Add User" is a button's name, not a request to add: take the component names out first
  for (const label of [...labels].sort((a, b) => b.length - a.length)) {
    const words = label.split(/[^A-Za-z0-9]+/).filter(Boolean)
    if (words.length) rest = rest.replace(new RegExp(words.join('[^A-Za-z0-9]*'), 'gi'), ' ')
  }
  return /\b(add|create|build|generate|insert)\b/i.test(rest)
}

/** The built screen the sentence is about: it must have at least two of the named components. */
export function findAlignScreen(tempDir: string, text: string): AlignHit | undefined {
  if (!existsSync(tempDir)) return undefined
  const folders = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
    .filter(e => e.isDirectory() && !e.name.startsWith('_') && !e.name.startsWith('.')).map(e => e.name)
  const said = norm(text)
  let best: (AlignHit & { score: number, mtime: number }) | undefined
  const consider = (app: string, screen?: string): void => {
    const dir = join(tempDir, app, ...(screen ? [screen] : []), 'skeleton_maker')
    if (!existsSync(dir)) return
    for (const file of readdirSync(dir)) {
      if (!file.toLowerCase().endsWith('.json')) continue
      const path = join(dir, file)
      let tree: SkeletonNode | undefined
      try { tree = (JSON.parse(readFileSync(path, 'utf8')) as { nodeTree?: SkeletonNode[] }).nodeTree?.[0] } catch { continue }
      if (!tree?.children) continue
      const request = parseAlign(text, tree)
      if (!request) continue
      const labels = tree.children.flatMap(g => (g.children ?? []).filter(n => request.nodes.includes(n.nodeName)).map(n => n.nodeLabel || n.nodeName))
      if (asksForNewThings(text, labels)) continue
      // the screen named in the sentence wins, then the application, then the most components matched
      const score = (screen && said.includes(norm(screen)) ? 1000 : 0) + (said.includes(norm(app)) ? 100 : 0) + request.nodes.length
      const mtime = statSync(path).mtimeMs
      if (!best || score > best.score || (score === best.score && mtime > best.mtime)) {
        best = { path, app, ...(screen ? { screen } : {}), request, score, mtime }
      }
    }
  }
  for (const app of folders(tempDir)) {
    consider(app)
    for (const screen of folders(join(tempDir, app))) consider(app, screen)
  }
  if (!best) return undefined
  const { score: _score, mtime: _mtime, ...hit } = best
  return hit
}

export function reminderFor(hit: AlignHit, sentence: string): string {
  return [
    `This is a request to put existing components in the same ${hit.request.mode} on a screen that is already built.`,
    'Do exactly this, with no file reading or searching first:',
    `1. Call skeleton_maker_edit with ${JSON.stringify({ prompt: sentence, filePath: hit.path })}`,
    '2. Call uf_body_new_generate with the filePath it returns.',
    '3. Call uf_preview_new_generate with the filePath uf_body_new_generate returns.',
    'Only the grid row/column numbers change. Never add CSS classes for this, and do not regenerate the screen.',
  ].join('\n')
}

export function registerAlignRouting(ctx: Context, tempDir: string): void {
  // per agent: set while the current user request is an alignment
  const active = new WeakMap<object, AlignHit>()

  ctx.on('agent/pre-step', async ({ agent }, next) => {
    const decision = await next()
    if (decision.kind === 'reject') return decision
    const typed = decision.messages.filter(m => m.source.kind === 'user')
    if (!typed.length) return decision // a later step of the same request
    const sentence = typed.flatMap(m => m.content.map(c => (c.type === 'text' ? c.text : ''))).join(' ').trim()
    let hit: AlignHit | undefined
    try { hit = findAlignScreen(tempDir, sentence) } catch { hit = undefined }
    if (!hit) {
      active.delete(agent)
      return decision
    }
    active.set(agent, hit)
    return {
      ...decision,
      messages: [
        ...decision.messages,
        createUserMessage({
          content: [{ type: 'text', text: reminderFor(hit, sentence) }],
          source: { kind: 'plugin', plugin: 'skeleton_maker', form: 'instructions' },
        }),
      ],
    }
  })

  ctx.on('tools/pre-execute', (exec, next) => {
    const hit = exec.agent ? active.get(exec.agent) : undefined
    if (!hit || !WRONG_TOOLS.has(exec.name)) return next()
    return Promise.resolve({
      kind: 'deny' as const,
      reason: `${exec.name} cannot put components in the same ${hit.request.mode}. Call skeleton_maker_edit with `
        + `"filePath": ${JSON.stringify(hit.path)} and the user's sentence as "prompt".`,
    })
  })
}
