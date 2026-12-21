import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { appIdentity, appSlug } from './enrich.ts'

// An application is several screens. The planner turns "build Reimbursement application" into the list of screens
// it needs (like the screen plan an assistant would draft), saved once as <tempDir>/<application>/plan.json. Each
// screen then goes through humantoai -> skeleton_maker -> uf_body_new -> uf_preview_new into its own folder:
//   <tempDir>/<application>/<screen>/{humantoai,skeleton_maker,uf_body_new,uf_preview_new}/<uuid>.json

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
export function parsePlan(parsed: unknown, requestedName: string): AppPlan {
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
  if (screens.length < 2) problems.push('an application needs at least 2 screens')
  if (screens.length > 40) problems.push('too many screens (at most 40)')
  if (problems.length) throw new Error(problems.join('; '))
  return { application, slug: appSlug(application), screens }
}

export const planFile = (tempDir: string, application: string): string => join(tempDir, appSlug(application), 'plan.json')

export function loadPlan(tempDir: string, application: string): AppPlan | undefined {
  const file = planFile(tempDir, application)
  if (!existsSync(file)) return undefined
  try { return parsePlan(JSON.parse(readFileSync(file, 'utf8')), application) } catch { return undefined }
}

export function savePlan(tempDir: string, plan: AppPlan): string {
  const file = planFile(tempDir, plan.application)
  mkdirSync(join(tempDir, plan.slug), { recursive: true })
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
  for (const e of readdirSync(tempDir, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name.startsWith('_') || e.name.startsWith('.')) continue
    const plan = loadPlan(tempDir, e.name)
    if (!plan) continue
    const have = appIdentity(e.name)
    if (have === want) exact.push(plan)
    else {
      const haveWords = have.split(' ')
      if (haveWords.every(w => wantWords.includes(w)) || wantWords.every(w => haveWords.includes(w))) related.push(plan)
    }
  }
  return exact[0] ?? (related.length === 1 ? related[0] : undefined)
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
      const hit = plan.screens.find(s => s.slug === want) ?? plan.screens.find(s => s.slug.includes(want) || want.includes(s.slug))
      if (!hit) unknown.push(n)
      else if (!out.includes(hit)) out.push(hit)
    }
    return { screens: out, unknown, builtIn }
  }
  return { screens: mvpOnly ? plan.screens.filter(s => s.mvp) : plan.screens, unknown: [], builtIn: [] }
}
