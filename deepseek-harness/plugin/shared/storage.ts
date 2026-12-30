/**
 * Where every generated file lives. The folder names are the artifact's key:
 *
 *   <tempDir>/CK/<CK>/FNGK/<FNGK>/FNK/<FNK>/CATK/<CATK>/AFGK/<application>/AFK/<screen>/AFVK/<version>/<stage>/<uuid>.json
 *   CK:CT001:FNGK:AF:FNK:UF-UFW:CATK:TGW01:AFGK:<application>:AFK:<screen>:AFVK:v1
 *
 * The application and the screen come from the request; the rest from storage-keys.json next to this file.
 */
import { cpSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export interface Keys { CK: string, FNGK: string, FNK: string, CATK: string, AFVK: string }

const DEFAULTS: Keys = { CK: 'CT001', FNGK: 'AF', FNK: 'UF-UFW', CATK: 'TGW01', AFVK: 'v1' }
const KEYS_FILE = join(dirname(fileURLToPath(import.meta.url)), 'storage-keys.json')

/** Read on every use, so a changed value applies without a restart. */
export function keys(): Keys {
  const saved = existsSync(KEYS_FILE) ? JSON.parse(readFileSync(KEYS_FILE, 'utf8')) as Partial<Keys> : {}
  const out: Keys = { ...DEFAULTS, ...saved }
  for (const [name, value] of Object.entries(out)) {
    // each value is a folder name and a part of the ":" separated key
    if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error(`${KEYS_FILE}: "${name}" must be letters, digits, "_" or "-".`)
  }
  if (!/^v\d+$/.test(out.AFVK)) throw new Error(`${KEYS_FILE}: "AFVK" must look like v1, v2, ...`)
  return out
}

/** The stages whose files are the screen itself; a new version starts from a copy of these. */
const SOURCE_STAGES = ['humantoai', 'skeleton_maker']

const folders = (dir: string): string[] => existsSync(dir)
  ? readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.') && !e.name.startsWith('_')).map(e => e.name)
  : []

function applicationsRoot(tempDir: string): string {
  const k = keys()
  return join(tempDir, 'CK', k.CK, 'FNGK', k.FNGK, 'FNK', k.FNK, 'CATK', k.CATK, 'AFGK')
}

export const applicationDir = (tempDir: string, application: string): string => join(applicationsRoot(tempDir), application)

export const versionDir = (tempDir: string, application: string, screen: string, version: string = keys().AFVK): string =>
  join(applicationDir(tempDir, application), 'AFK', screen, 'AFVK', version)

export const listApplications = (tempDir: string): string[] => folders(applicationsRoot(tempDir))

/** The newest version a screen has, not past the working one. */
function savedVersion(tempDir: string, application: string, screen: string): string | undefined {
  const number = (v: string): number => Number(v.slice(1))
  const working = number(keys().AFVK)
  return folders(join(applicationDir(tempDir, application), 'AFK', screen, 'AFVK'))
    .filter(v => /^v\d+$/.test(v) && number(v) <= working)
    .sort((a, b) => number(b) - number(a))[0]
}

export interface SavedScreen { application: string, screen: string, dir: string }

/** Every saved screen (of one application, or of all), with the version folder that holds it now. Changes nothing. */
export function listScreens(tempDir: string, application?: string): SavedScreen[] {
  return (application === undefined ? listApplications(tempDir) : [application]).flatMap(app =>
    folders(join(applicationDir(tempDir, app), 'AFK')).flatMap((screen) => {
      const version = savedVersion(tempDir, app, screen)
      return version ? [{ application: app, screen, dir: versionDir(tempDir, app, screen, version) }] : []
    }))
}

/**
 * The folder a screen is read from and written to: its working version. A screen that only has an older version is
 * copied into the working one first, so the older version is never changed.
 */
export function screenDir(tempDir: string, application: string, screen: string): string {
  const target = versionDir(tempDir, application, screen)
  const saved = savedVersion(tempDir, application, screen)
  if (saved && !existsSync(target)) {
    const from = versionDir(tempDir, application, screen, saved)
    for (const stage of SOURCE_STAGES) {
      // the times are kept: a skeleton newer than its screen counts as up to date
      if (existsSync(join(from, stage))) cpSync(join(from, stage), join(target, stage), { recursive: true, preserveTimestamps: true })
    }
  }
  return target
}

export interface Place extends Keys { application: string, screen: string, versionDir: string }

/** The key read back from the path of any file inside a version folder; undefined for a path outside this structure. */
export function placeOf(path: string | undefined): Place | undefined {
  if (!path) return undefined
  const parts = resolve(path).split(/[\\/]/)
  const names = ['CK', 'FNGK', 'FNK', 'CATK', 'AFGK', 'AFK', 'AFVK']
  for (let start = parts.length - names.length * 2; start >= 0; start--) {
    if (!names.every((name, i) => parts[start + i * 2] === name)) continue
    const [CK, FNGK, FNK, CATK, application, screen, AFVK] = names.map((_, i) => parts[start + i * 2 + 1]!)
    return {
      CK: CK!, FNGK: FNGK!, FNK: FNK!, CATK: CATK!, application: application!, screen: screen!, AFVK: AFVK!,
      versionDir: parts.slice(0, start + names.length * 2).join(sep),
    }
  }
  return undefined
}

export const serializedKey = (p: Place): string =>
  `CK:${p.CK}:FNGK:${p.FNGK}:FNK:${p.FNK}:CATK:${p.CATK}:AFGK:${p.application}:AFK:${p.screen}:AFVK:${p.AFVK}`

/**
 * The newest "<stage>/*.json" for an application (and optionally one of its screens), else of all of them.
 * Names are matched as slugs: an exact folder name beats a loose one ("student dashboard screen" -> student_dashboard).
 */
export function newestStageFile(tempDir: string, stage: string, application?: string, screen?: string): string | undefined {
  const slug = (v: string): string => v.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  const match = (have: string, want: string): number => (have === want ? 3 : have.includes(want) || want.includes(have) ? 1 : 0)
  const wantApp = application ? slug(application) : undefined
  const wantScreen = screen ? slug(screen) : undefined
  let best: { at: SavedScreen, file: string, score: number, mtime: number } | undefined
  for (const at of listScreens(tempDir)) {
    let score = 1
    if (wantApp) {
      const s = Math.max(match(at.application, wantApp), match(at.screen, wantApp))
      if (s === 0) continue
      score += s
    }
    if (wantScreen) {
      const s = match(at.screen, wantScreen)
      if (s === 0) continue
      score += s
    }
    const dir = join(at.dir, stage)
    if (!existsSync(dir)) continue
    for (const file of readdirSync(dir)) {
      if (!file.toLowerCase().endsWith('.json')) continue
      const mtime = statSync(join(dir, file)).mtimeMs
      if (!best || score > best.score || (score === best.score && mtime > best.mtime)) best = { at, file, score, mtime }
    }
  }
  return best && join(screenDir(tempDir, best.at.application, best.at.screen), stage, basename(best.file))
}
