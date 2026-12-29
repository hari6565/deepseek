import { existsSync, readFileSync } from 'node:fs'
import { basename, dirname } from 'node:path'

const looksLikePath = (s: string): boolean => /^[A-Za-z]:[\\/]/.test(s) || s.startsWith('/')
const RUN_ID_FILE = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.json$/i

/** "<runId>.json" -> runId, else undefined. */
export function runIdFromPath(p: string): string | undefined {
  return RUN_ID_FILE.exec(p.trim().replace(/^["']|["']$/g, '').split(/[\\/]/).pop() ?? '')?.[1]?.toLowerCase()
}

export interface LoadedScreen {
  /** The humantoai result, ready for parseInput. */
  screen: unknown
  /** The uuid in the source file's name, if it had one: reused so every plugin's file shares it. */
  runId?: string
  /** The file the screen was read from, if any. */
  source?: string
}

/**
 * Finds the humantoai result: the file a humantoai_generate "filePath" points to (preferred), or
 * the result itself passed by value. Accepts a path string, a JSON string, { filePath }, or the
 * result object (which also carries its own "filePath").
 */
export function loadScreen(...candidates: unknown[]): LoadedScreen {
  let value = candidates.find(c => c !== undefined && c !== null)
  if (value === undefined) {
    throw new Error(
      'skeleton_maker: no input. Pass the "filePath" returned by humantoai_generate '
      + '(parameter "filePath"), or the humantoai result itself as "screen".',
    )
  }
  let source: string | undefined
  for (let hops = 0; hops < 6; hops++) {
    if (typeof value === 'string') {
      const text = value.trim().replace(/^["']|["']$/g, '')
      if (looksLikePath(text)) {
        if (!existsSync(text)) throw new Error(`skeleton_maker: file not found: ${text}`)
        source = text
        value = parseJson(readFileSync(text, 'utf8'), `file ${text}`)
      } else {
        value = parseJson(text, 'the "screen" argument')
      }
      continue
    }
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const obj = value as Record<string, unknown>
      if (typeof obj.filePath === 'string' && !('children' in obj)) { value = obj.filePath; continue }
      // By value: the result carries its own filePath, which names the run.
      if (!source && typeof obj.filePath === 'string') source = obj.filePath
      return { screen: obj, ...(source && runIdFromPath(source) ? { runId: runIdFromPath(source) } : {}), ...(source ? { source } : {}) }
    }
    break
  }
  throw new Error('skeleton_maker: could not find a humantoai result in the input (expected a filePath or the result object).')
}

function parseJson(text: string, what: string): unknown {
  try {
    return JSON.parse(text)
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : String(cause)
    throw new Error(`skeleton_maker: ${what} is not valid JSON (${message}). Pass the "filePath" returned by humantoai_generate.`)
  }
}

/**
 * The screen folder a stage file lives in: for "<screen version folder>/<stage>/<uuid>.json" that is "<screen version folder>".
 * undefined when the path doesn't have that shape (e.g. the input was passed by value).
 */
export function appDirFromSource(source: string | undefined, stage: string): string | undefined {
  if (!source) return undefined
  const stageDir = dirname(source)
  return basename(stageDir) === stage ? dirname(stageDir) : undefined
}
