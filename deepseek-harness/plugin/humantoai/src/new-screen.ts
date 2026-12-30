// "i need new screen in this application screen name is Voters Add" asks for a SCREEN of its own. A small chat
// model may answer it with humantoai_add, which puts the new fields into the screen built before. So the tools
// read the sentence themselves and build a new screen in the application, whichever of them was called.

import { listApplications, listScreens, newestStageFile, placeOf } from '../../shared/storage.ts'
import { appSlug } from './enrich.ts'
import { loadPlan, requestedApp, savePlan, withScreens } from './plan.ts'
import type { AppPlan } from './plan.ts'

const VERB = '(?:add|create|build|make|generate|develop|design|need|want)'
const MORE = '(?:one\\s+more|another|additional|new)'
const END = '(?=\\s+(?:screen|page|in|to|for|with|having|and|on|of|under|inside|into)\\b|\\s*[,.;:!?\\n"\')]|\\s*$)'
const NAME = `["']?([A-Za-z0-9][A-Za-z0-9 &/_-]{0,48}?)["']?${END}`
/** "screen title", "screen reader": about a screen, not a request for one. */
const NOT_A_SCREEN = '(?!\\s+(?:title|header|heading|reader|size|width|height|background|colou?r|break|shot)\\b)'

/** A screen is what is asked for: "need new screen", "add another screen", "create a screen", "new screen: X". */
const ASKS = new RegExp(
  `\\b${VERB}\\b(?:\\s+(?:me|us))?(?:\\s+(?:a|an|${MORE}))+\\s+(?:screen|page)\\b${NOT_A_SCREEN}`
  + `|^\\s*${MORE}\\s+(?:screen|page)\\b${NOT_A_SCREEN}`
  + `|\\b(?:add|create|build|generate)\\s+(?:screen|page)\\s+(?:named|called|name)\\b`, 'i')
/** "add a Voters Add screen", "i need Voters Add screen in this application". */
const NAMED_FIRST = new RegExp(`\\b(${VERB})\\b(?:\\s+(?:me|a|an|the|${MORE}))*\\s+["']?([A-Za-z0-9][A-Za-z0-9 &/_-]{0,48}?)["']?\\s+(?:screen|page)\\b${NOT_A_SCREEN}`, 'i')

const HERE = /\b(?:this|same|current|that|existing|above)\s+(?:application|app|project|system)\b/i
const GENERIC = /^(?:this|the|same|current|that|existing|above|a|an|my|our|it|new)$/i
const NOT_IN_NAME = /\b(?:in|on|to|into|for|with|of|this|same|current|application|app|screen|page|button|field|input|textbox|dropdown|checkbox|column|tooltip|label|ui|better)\b/i
const NOT_A_START = /^(?:in|to|for|with|on|of|and|named|called|name|screen|page|this|the|a|an|is|as|also)\b/i

const titled = (name: string): string => name.trim().replace(/\s+/g, ' ').replace(/\b[a-z]/g, c => c.toUpperCase())
const usable = (name: string | undefined): string | undefined => {
  const n = name?.trim().replace(/^(?:(?:is|as|a|an|the)\s+)+/i, '')
  return n && !NOT_A_START.test(n) && !/^(?:screen|page|new|another)$/i.test(n) && !/\b(?:application|app)\b/i.test(n) ? titled(n) : undefined
}

function screenName(sentence: string): string | undefined {
  const patterns = [
    new RegExp(`\\b(?:screen|page)(?:'s)?\\s+name(?:d)?(?:\\s+(?:is|as|should be|will be|must be))?\\s*[:=-]?\\s*${NAME}`, 'i'),
    new RegExp(`\\bname\\s+of\\s+(?:the|that|this)\\s+(?:new\\s+)?(?:screen|page)\\s*(?:is|as|:|=)\\s*${NAME}`, 'i'),
    new RegExp(`\\b(?:named|called)\\s+(?:as\\s+)?${NAME}`, 'i'),
    new RegExp(`\\b${MORE}\\s+(?:screen|page)\\s*(?:for|[:=-])?\\s+${NAME}`, 'i'),
    /["']([^"'\n]{2,40})["']\s+(?:screen|page)\b|\b(?:screen|page)\s*[:=-]?\s*["']([^"'\n]{2,40})["']/i,
  ]
  for (const pattern of patterns) {
    const m = pattern.exec(sentence)
    const name = usable(m?.[1] ?? m?.[2])
    if (name) return name
  }
  const first = NAMED_FIRST.exec(sentence)?.[2]
  return first && !NOT_IN_NAME.test(first) ? usable(first) : undefined
}

export interface NewScreenRequest { name?: string }

/** Does the sentence ask for a new screen of an application that already exists? */
export function newScreenRequest(sentence: string): NewScreenRequest | undefined {
  const here = HERE.test(sentence)
  const first = NAMED_FIRST.exec(sentence)
  const namedFirst = first && !NOT_IN_NAME.test(first[2]!) && usable(first[2])
    && (here || first[1]!.toLowerCase() === 'add' || new RegExp(`\\b${MORE}\\b`, 'i').test(first[0]))
  if (!ASKS.test(sentence) && !namedFirst) return undefined
  // "create a screen for student registration" on its own stays a new one-screen application
  if (!namedFirst && !here && !/\b(?:one\s+more|another|additional|new|add)\b|\b(?:screen|page)\s+name/i.test(sentence)) return undefined
  const name = screenName(sentence)
  return name ? { name } : {}
}

export interface NewScreen {
  application: string
  screen: string
  prompt: string
  plan: AppPlan
  note: string
}

/** The application the sentence means: the one it names, else "the model's" one, else the one built last. */
function applicationFor(tempDir: string, sentence: string, screen: string, asked: string | undefined): string | undefined {
  const applications = listApplications(tempDir)
  const rest = sentence.replace(new RegExp(screen.replace(/[^A-Za-z0-9]+/g, '[^A-Za-z0-9]*'), 'gi'), ' ')
  const said = applications
    .filter(a => new RegExp(`\\b${a.split('_').filter(Boolean).join('[\\s_-]*')}\\b`, 'i').test(rest))
    .sort((a, b) => b.length - a.length)[0]
  if (said) return said
  const named = requestedApp(rest)
  // the sentence names an application that is not built yet: this is not a screen of an existing one
  if (named && !named.split(/\s+/).every(w => GENERIC.test(w)) && !HERE.test(rest)) return undefined
  if (!HERE.test(sentence) && asked && applications.includes(appSlug(asked))) return appSlug(asked)
  return placeOf(newestStageFile(tempDir, 'humantoai'))?.application
}

/**
 * The new screen to build, when the sentence asks for one. It is added to the application's plan; the screens
 * already built are not touched.
 */
export function findNewScreen(tempDir: string, sentence: string, given: { application?: string, screen?: string } = {}): NewScreen | undefined {
  const request = newScreenRequest(sentence)
  if (!request) return undefined
  const application = applicationFor(tempDir, sentence, request.name ?? given.screen ?? '\u0000', given.application)
  if (!application) return undefined
  const built = new Set(listScreens(tempDir, application).map(s => s.screen))
  const screen = request.name ?? (given.screen && !built.has(appSlug(given.screen)) ? titled(given.screen) : undefined)
  if (!screen) throw new Error('What should the new screen be called? Ask the user for its name, then call again with it.')
  const saved = loadPlan(tempDir, application)
  const base: AppPlan = saved
    ?? { application: titled(application.replace(/_/g, ' ')), slug: application, screens: [], listed: true }
  const plan = withScreens(base, [screen])
  savePlan(tempDir, plan)
  return {
    application: plan.application,
    screen,
    plan,
    prompt: `${screen} screen of the ${plan.application}. The user asked: ${sentence}`,
    note: `"${screen}" is built as a NEW screen of "${plan.application}"; the screens already built are not changed.`,
  }
}
