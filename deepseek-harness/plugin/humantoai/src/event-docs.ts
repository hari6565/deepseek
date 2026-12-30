// The user's event document (a copy of Events/moreDetails.md, kept in ../docs/event-requests.md) tells which
// handler a request needs. Its choosing rules and the samples closest to the request are given to the model.
// The file is read on every use, so replacing it with a newer one applies without a restart.

import { existsSync, readFileSync } from 'node:fs'

const FILE = new URL('../docs/event-requests.md', import.meta.url)

export interface Sample { sentence: string, means: string }

const section = (doc: string, title: string): string => {
  const start = doc.indexOf(`## ${title}`)
  if (start < 0) return ''
  const end = doc.indexOf('\n## ', start + 3)
  return doc.slice(start, end < 0 ? undefined : end).split('\n').slice(1).join('\n').replace(/```[\s\S]*?```/g, '').trim()
}

/** Every 'If user needs "..." - tool needs to generate `handler` from ...' sample of the document. */
export function samplesOf(doc: string): Sample[] {
  const out: Sample[] = []
  for (const line of doc.split('\n')) {
    const m = /^If user needs (.+?) - tool needs to generate (`\w+` from .+?\)(?:, (?:target is .+?|with no target))?)\./.exec(line)
    if (!m) continue
    for (const quoted of m[1]!.matchAll(/"([^"]+)"/g)) out.push({ sentence: quoted[1]!, means: m[2]!.replace(/`/g, '') })
  }
  return out
}

const COMMON = new Set('a an the i my me it to of on in from into when then is are be and or with that this have has click button show screen'.split(' '))
const words = (text: string): Set<string> => new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter(w => w && !COMMON.has(w)).map(w => w.replace(/(ing|ed|s)$/, '')))

/** The samples that share the most words with the request, one per meaning. */
export function closest(samples: Sample[], request: string, max = 6): Sample[] {
  const asked = words(request)
  const seen = new Set<string>()
  return samples
    .map(s => ({ s, score: [...words(s.sentence)].filter(w => asked.has(w)).length }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .flatMap(({ s }) => (seen.has(s.means) ? [] : (seen.add(s.means), [s])))
    .slice(0, max)
}

/** The part of the document to put in the model's instructions; empty without the document. */
export function eventGuide(request: string): string {
  if (!existsSync(FILE)) return ''
  const doc = readFileSync(FILE, 'utf8').replace(/\r/g, '')
  const choosing = section(doc, 'Choosing between similar handlers')
  const steps = section(doc, 'Requests with several steps')
  const cannot = section(doc, 'Requests no handler can do yet')
  const near = closest(samplesOf(doc), request)
  return [
    choosing && `Choosing between similar handlers:\n${choosing}`,
    steps && `Requests with several steps:\n${steps}`,
    near.length > 0 && `Similar requests and what they need:\n${near.map(s => `- "${s.sentence}" -> ${s.means}`).join('\n')}`,
    cannot && `Cannot be done (name it under "unsupported" instead of generating a handler):\n${cannot}`,
  ].filter(Boolean).join('\n\n')
}
