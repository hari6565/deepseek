// A small chat model does not pass the user's words on faithfully: it drops "with only one screen" and adds
// arguments of its own such as "model": "default". So the tools also go by what the user actually typed.
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-agent'

/** Remembers each chat's last typed request. Returns a function giving it for a tool call (none for Manual Call). */
export function followUser(ctx: Context): (exec: { agent?: unknown }) => string | undefined {
  const typed = new WeakMap<object, string>()
  ctx.on('agent/pre-step', async ({ agent }, next) => {
    const decision = await next()
    if (decision.kind === 'reject') return decision
    const text = decision.messages.filter(m => m.source.kind === 'user')
      .flatMap(m => m.content.map(c => (c.type === 'text' ? c.text : ''))).join(' ').trim()
    if (text) typed.set(agent, text) // a later step of the same request has none
    return decision
  })
  return exec => (exec.agent ? typed.get(exec.agent) : undefined)
}

const PLACEHOLDER = /^(default|auto|none|null|undefined|current|model|string)$/i

/** The model override to use: in a chat only one the user named; never a stand-in word. */
export function modelAsked(model: string | undefined, sentence: string | undefined): string | undefined {
  const id = model?.trim()
  if (!id || PLACEHOLDER.test(id)) return undefined
  return sentence === undefined || sentence.toLowerCase().includes(id.toLowerCase()) ? id : undefined
}

const BUILD = /\b(?:build|create|generate|develop|make)\b\s+(?:me\s+)?(?:(?:a|an|the|my|new|one)\s+)*([^,.\n]{2,60}?)\s+(?:application|app|portal)\b/i
const BUILD_AN_APP = /\b(?:build|create|generate|develop)\b\s+(?:me\s+)?(?:(?:a|an|the|new)\s+)?(?:application|app)\s+(?:for|called|named)\b/i

/** "build Voter ID application" asks for a whole application; "create a list screen in the Voter app" does not. */
export function asksForApplication(sentence: string): boolean {
  if (BUILD_AN_APP.test(sentence)) return true
  const name = BUILD.exec(sentence)?.[1]
  return name !== undefined && !/\b(in|for|of|to|on|screens?|pages?|buttons?|fields?|dashboard)\b/i.test(name)
}

const NUMBERS: Record<string, number> = { single: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }
const COUNT = /\b(\d{1,2}|single|one|two|three|four|five|six|seven|eight|nine|ten)[\s-]+(?:(?:main|basic|important)\s+)?(?:screens?|pages?)\b/gi
/** Words that make the number a limit: "with only one screen", "build a single screen ...", "one screen only". */
const BEFORE = /\b(only|just|exactly|with|having|need|needs|want|wants|in|into|build|create|generate|make)(\s+(only|just|exactly|a|an|the|me))*\s*$/i
const AFTER = /^\s*(only|alone|is enough)\b/i

/** How many screens the request limits the application to: "with only one screen" -> 1. */
export function screenCount(request: string): number | undefined {
  for (const match of request.matchAll(COUNT)) {
    const before = request.slice(0, match.index)
    const after = request.slice(match.index + match[0].length)
    if (/\b(at least|more than|minimum( of)?|not)(\s+(only|just))?\s*$/i.test(before) || /^\s*(per|for each|for every|each)\b/i.test(after)) continue
    if (!BEFORE.test(before) && !AFTER.test(after)) continue
    const count = NUMBERS[match[1]!.toLowerCase()] ?? Number(match[1])
    if (count > 0) return count
  }
  return undefined
}
