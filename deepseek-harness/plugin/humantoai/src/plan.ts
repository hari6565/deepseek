import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { applicationDir, listApplications } from '../../shared/storage.ts'
import { join } from 'node:path'
import { appIdentity, appSlug } from './enrich.ts'

// An application is several screens. The planner turns "build Reimbursement application" into the list of screens
// it needs (like the screen plan an assistant would draft), saved once as plan.json in the application's folder. Each
// screen then goes through humantoai -> skeleton_maker -> uf_body_new -> uf_preview_new into its own folder:
//   <application>/AFK/<screen>/AFVK/<version>/{humantoai,skeleton_maker,uf_body_new,uf_preview_new}/<uuid>.json (see shared/storage.ts)

export interface PlannedScreen {
  name: string
  /** Folder name of the screen under the application folder. */
  slug: string
  module: string
  purpose: string
  /** Part of the minimum set to start with. */
  mvp: boolean
}

export interface AppPlan {
  application: string
  slug: string
  screens: PlannedScreen[]
  /** Holds only the screens the user listed; a later request without names has the rest planned. */
  listed?: boolean
}

/**
 * Screens every application already has built in, so they are never planned or generated:
 * Login, Forgot Password, Reset Password (and the same screens under another name).
 */
const BUILT_IN = new Set([
  'login', 'log_in', 'sign_in', 'signin', 'login_page', 'login_screen', 'user_login',
  'forgot_password', 'forgot_your_password', 'password_recovery', 'recover_password',
  'reset_password', 'password_reset', 'change_password_via_link',
])
export const isBuiltInScreen = (name: string): boolean => BUILT_IN.has(appSlug(name))

export const PLAN_SYSTEM_PROMPT = `You plan the screens of a business web application for a low-code screen builder. Given a short request such as "build Reimbursement application", list EVERY screen a complete application of that kind needs, the way a product designer would: authentication, each user role's dashboard, list screens, create/edit forms, detail screens, approval screens, administration, reports, profile and settings.

Reply with ONE JSON object and nothing else:
{"application":"<application name, Title Case>","screens":[{"name":"<screen name, Title Case, 1-4 words>","module":"<group such as Authentication, Employee, Manager, Admin>","purpose":"<what the screen is for, up to 15 words>","mvp":true|false}]}

Rules:
- 8 to 20 screens; every name different; no two screens that are the same thing under another name.
- Names are the screen's own name ("Employee Dashboard", "Create Reimbursement"), never "Screen 1" and never contain the application name.
- "mvp": true for the 6-9 screens that make the smallest usable application.
- NEVER include Login, Forgot Password or Reset Password (or sign-in / password-recovery screens): every application already has them built in.
- Do not describe components, only screens.`

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Validate the model's plan; throws with the reasons so the caller can ask again. */
export function parsePlan(parsed: unknown, requestedName: string, minScreens = 2): AppPlan {
  if (!isObj(parsed) || !Array.isArray(parsed.screens)) throw new Error('the reply must be {"application":"...","screens":[...]}')
  const application = (typeof parsed.application === 'string' && parsed.application.trim()) || requestedName
  const screens: PlannedScreen[] = []
  const seen = new Set<string>()
  const problems: string[] = []
  parsed.screens.forEach((s: unknown, i) => {
    if (!isObj(s) || typeof s.name !== 'string' || !s.name.trim()) { problems.push(`screen ${String(i)} has no name`); return }
    const name = s.name.trim()
    const slug = appSlug(name)
    if (BUILT_IN.has(slug)) return // built into every application
    if (seen.has(slug)) { problems.push(`screen "${name}" is listed twice`); return }
    seen.add(slug)
    screens.push({
      name,
      slug,
      module: typeof s.module === 'string' ? s.module.trim() : '',
      purpose: typeof s.purpose === 'string' ? s.purpose.trim() : '',
      mvp: s.mvp === true,
    })
  })
  if (screens.length < minScreens) problems.push(`an application needs at least ${String(minScreens)} screens`)
  if (screens.length > 40) problems.push('too many screens (at most 40)')
  if (problems.length) throw new Error(problems.join('; '))
  return { application, slug: appSlug(application), screens, ...(parsed.listed === true ? { listed: true } : {}) }
}

export const planFile = (tempDir: string, application: string): string => join(applicationDir(tempDir, appSlug(application)), 'plan.json')

export function loadPlan(tempDir: string, application: string): AppPlan | undefined {
  const file = planFile(tempDir, application)
  if (!existsSync(file)) return undefined
  try { return parsePlan(JSON.parse(readFileSync(file, 'utf8')), application, 1) } catch { return undefined }
}

export function savePlan(tempDir: string, plan: AppPlan): string {
  const file = planFile(tempDir, plan.application)
  mkdirSync(applicationDir(tempDir, plan.slug), { recursive: true })
  writeFileSync(file, JSON.stringify(plan, null, 2))
  return file
}

/** The saved plan for the application a request names ("build Reimbursement application" -> reimbursement_application/plan.json). */
export function findPlan(tempDir: string, request: string): AppPlan | undefined {
  if (!existsSync(tempDir)) return undefined
  const want = appIdentity(request)
  if (!want) return undefined
  const wantWords = want.split(' ')
  const exact: AppPlan[] = []
  const related: AppPlan[] = []
  for (const application of listApplications(tempDir)) {
    const plan = loadPlan(tempDir, application)
    if (!plan) continue
    const have = appIdentity(application)
    if (have === want) exact.push(plan)
    else {
      const haveWords = have.split(' ')
      if (haveWords.every(w => wantWords.includes(w)) || wantWords.every(w => haveWords.includes(w))) related.push(plan)
    }
  }
  return exact[0] ?? (related.length === 1 ? related[0] : undefined)
}

// --- the screens a request lists itself --------------------------------------------------------------------

const plainQuotes = (text: string): string => text.replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
const titled = (name: string): string => (name === name.toLowerCase() ? name.replace(/\b[a-z]/g, c => c.toUpperCase()) : name)
/** "... A, B and C" in quotes; a single quote counts only where it cannot be an apostrophe. */
const QUOTED = /"\s*([^"\n]{1,60}?)\s*"|(?<![a-z0-9])'\s*([^'\n]{1,60}?)\s*'(?![a-z0-9])/gi

/** The application's name in a build request: "Student Management" application, application called X, X app. */
export function requestedApp(request: string): string | undefined {
  const text = plainQuotes(request)
  const patterns = [
    /["']([^"'\n]{2,60}?)["']\s*(?:application|app|portal|system)\b/i,
    /\b(?:application|app)\s+(?:named|called)\s+["']?([^"',:.\n]{2,60}?)["']?(?=\s+(?:with|having|including)\b|\s*[,:.\n]|\s*$)/i,
    /\b(?:for|in|of)\s+(?:(?:the|a|an|my)\s+)?["']?([^"',:.\n]{2,60}?)["']?\s+(?:application|app)\b/i,
    /\b(?:build|create|make|generate|develop|need|want)\b\s+(?:me\s+)?(?:(?:a|an|the|my|new)\s+)*["']?([^"',:.\n]{2,60}?)["']?\s+(?:application|app|portal)\b/i,
    /\b(?:build|create|make|generate|develop)\b\s+(?:(?:a|an|the|my|new)\s+)*["']([^"'\n]{2,60}?)["']/i,
  ]
  for (const pattern of patterns) {
    const name = pattern.exec(text)?.[1]?.trim()
    if (name && !/\b(screens?|pages?|with)\b/i.test(name)) return titled(name)
  }
  return undefined
}

/** Words that describe how many or how good, never a screen's name. */
const VAGUE = new Set(('a all an and basic best better complete different following full good important main many modern more multiple necessary needed nice '
  + 'other possible proper related relevant required screen screens page pages several some the various few one two three four five six seven eight nine ten').split(' '))

/** The list in "with A, B and C screens" / "screens: A, B" / "A and B screens for X", cut into names. */
function plainList(text: string): string[] {
  const list = [
    /\b(?:screens?|pages?)\s*(?::|-|–|\blike\b|\bsuch as\b|\bnamed\b|\bcalled\b|\bare\b|\bnamely\b|\bincluding\b)\s*([\s\S]+)$/i,
    /\b(?:with|having|including|containing)\s+(?:the\s+)?(?:screens|pages)\s+([\s\S]+)$/i,
    /\b(?:with|having|including|containing|only)\s+([\s\S]+?)\s*\b(?:screens?|pages?)\b/i,
    /:\s*([^:]+?)\s*\b(?:screens?|pages?)\b/i,
    /\b(?:build|create|make|generate|need|want)\b\s+([\s\S]+?)\s*\b(?:screens?|pages?)\b\s+(?:for|in|of)\b/i,
  ].map(pattern => pattern.exec(text)?.[1]).find(Boolean)
  if (!list) return []
  const names = list.split(/\s*(?:,|;|\n|&|\band\b|\balso\b)\s*/i).map(part => part
    .replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '')
    .replace(/^(?:(?:a|an|the|only|just)\s+)+/i, '')
    .replace(/\s*\b(?:screens?|pages?)\b.*$/i, '')
    .replace(/[\s.:!?"']+$/, '').trim()).filter(Boolean)
  // a description ("screens for adding students", "admin modules"), not a list of names
  if (names.some(n => /^(for|to|that|which|where|with|of)\b/i.test(n) || /\b(modules?|roles|features?|functionality)$/i.test(n) || n.split(/\s+/).length > 5)) return []
  return names.filter(n => !/\b(ui|design)\b/i.test(n) && !n.toLowerCase().split(/\s+/).every(w => VAGUE.has(w) || /^\d+$/.test(w)))
}

/** The screen names the request itself lists; none when it only names the application. */
export function namedScreens(request: string): string[] {
  const text = plainQuotes(request)
  const app = requestedApp(text)
  const appKey = app ? appSlug(app) : ''
  const saysScreens = /\b(screens?|pages?)\b/i.test(text)
  const quoted = [...text.matchAll(QUOTED)].map(m => (m[1] ?? m[2] ?? '').trim()).filter(n => n && appSlug(n) !== appKey)
  // without the word "screen", quoted words after "with" are screens unless the sentence is about parts of one
  const quotedAreScreens = saysScreens || (/\b(with|having|including|containing|only)\b/i.test(text)
    && !/\b(buttons?|fields?|columns?|dropdowns?|options?|features?|themes?|colou?rs?)\b/i.test(text))
  const names = quoted.length && quotedAreScreens ? quoted : saysScreens ? plainList(text) : []
  const seen = new Set<string>()
  return names.map(titled).filter(n => !seen.has(appSlug(n)) && Boolean(seen.add(appSlug(n))))
}

const singular = (name: string): string => appSlug(name).replace(/s(?=_|$)/g, '')

/** The plan with every listed screen in it: one it has (singular or plural) stays, a new one is added. */
export function withScreens(plan: AppPlan, names: string[]): AppPlan {
  const screens = [...plan.screens]
  for (const name of names) {
    if (isBuiltInScreen(name) || screens.some(s => singular(s.name) === singular(name))) continue
    screens.push({ name, slug: appSlug(name), module: '', purpose: '', mvp: true })
  }
  return { ...plan, screens }
}

/** Which planned screens to build: the names asked for (loose match), else the MVP set, else all. */
export function pickScreens(plan: AppPlan, names?: string[], mvpOnly?: boolean): { screens: PlannedScreen[], unknown: string[], builtIn: string[] } {
  if (names && names.length) {
    const unknown: string[] = []
    const builtIn: string[] = []
    const out: PlannedScreen[] = []
    for (const n of names) {
      if (isBuiltInScreen(n)) { builtIn.push(n); continue }
      const want = appSlug(n)
      const hit = plan.screens.find(s => s.slug === want) ?? plan.screens.find(s => singular(s.name) === singular(n)) ?? plan.screens.find(s => s.slug.includes(want) || want.includes(s.slug))
      if (!hit) unknown.push(n)
      else if (!out.includes(hit)) out.push(hit)
    }
    return { screens: out, unknown, builtIn }
  }
  return { screens: mvpOnly ? plan.screens.filter(s => s.mvp) : plan.screens, unknown: [], builtIn: [] }
}
