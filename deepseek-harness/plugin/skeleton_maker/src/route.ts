import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'
import { listScreens, screenDir, type SavedScreen } from '../../shared/storage.ts'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-tools'
import { createUserMessage } from '../../../packages/llm/llm/src/message.ts'
import { loose, parseAlign, withoutNames } from './align.ts'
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

/** True when the sentence also asks to create or add something (then it is not only an alignment). */
function asksForNewThings(text: string, labels: string[]): boolean {
  // "Add User" is a button's name, not a request to add: take the component names out first
  return /\b(add|create|build|generate|insert)\b/i.test(withoutNames(text, labels))
}

/** The built screen the sentence is about: it must have at least two of the named components. */
export function findAlignScreen(tempDir: string, text: string): AlignHit | undefined {
  if (!existsSync(tempDir)) return undefined
  const said = loose(text)
  let best: (AlignHit & { score: number, mtime: number }) | undefined
  const consider = ({ application: app, screen, dir: saved }: SavedScreen): void => {
    const dir = join(saved, 'skeleton_maker')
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
      const score = (said.includes(loose(screen)) ? 1000 : 0) + (said.includes(loose(app)) ? 100 : 0) + request.nodes.length
      const mtime = statSync(path).mtimeMs
      if (!best || score > best.score || (score === best.score && mtime > best.mtime)) {
        best = { path, app, screen, request, score, mtime }
      }
    }
  }
  for (const at of listScreens(tempDir)) consider(at)
  if (!best) return undefined
  const { score: _score, mtime: _mtime, ...hit } = best
  // edits go to the working version of that screen
  return { ...hit, path: join(screenDir(tempDir, hit.app, hit.screen!), 'skeleton_maker', basename(hit.path)) }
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
