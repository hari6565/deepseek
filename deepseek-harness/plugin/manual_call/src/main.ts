import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'

// "Manual Call" -- server half. The Manual Call tab (src/client.js) lists your tools, lets you paste the
// arguments for one, and runs it directly: no chat, no model deciding what to pass between tools.
//
//   GET  /manual-call/tools   -> [{ name, description, template, required }]
//   POST /manual-call/run     <- { tool, arguments }   -> { ok, tool, arguments, ms, value?, text, error? }
//
// The routes live on the web server the page itself comes from, so there is no extra port and no CORS.

export const name = 'manual_call'
export const inject = ['tools', 'webServer']

export interface Config {
  /** Case-insensitive regex; only tools whose name matches are listed and may be run from the tab. */
  toolPattern: string
  /** Hard cap for one manual call, in milliseconds. 0 = no cap beyond the tool's own timeouts. */
  maxRunMs: number
}

export const Config: Schema<Config> = Schema.object({
  toolPattern: Schema.string().default('^(humantoai|skeleton_maker|screenshot_to_ui|uf_|a2ui)'),
  maxRunMs: Schema.number().default(0),
})

const BASE = '/manual-call'
const MAX_BODY_BYTES = 8 * 1024 * 1024

type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)

function send(res: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(text),
  })
  res.end(text)
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) { reject(new Error('request body too large')); req.destroy(); return }
      chunks.push(chunk)
    })
    req.on('end', () => { resolve(Buffer.concat(chunks).toString('utf8')) })
    req.on('error', reject)
  })
}

/**
 * A starter payload for the textarea: the REQUIRED parameters with a placeholder of the right type (optional ones
 * are only listed, so an empty "model" or "filePath" is never sent by accident). A tool with no required parameter
 * starts from all of its parameters instead, so there is something to fill in.
 */
function templateOf(parameters: unknown): { template: Json, required: string[], optional: string[] } {
  const schema = isObj(parameters) ? parameters : {}
  const props = isObj(schema.properties) ? schema.properties : {}
  const required = Array.isArray(schema.required) ? schema.required.filter((r): r is string => typeof r === 'string') : []
  const template: Json = {}
  const requiredKeys = required.filter(k => k in props)
  const optional = Object.keys(props).filter(k => !required.includes(k))
  const keys = requiredKeys.length > 0 ? requiredKeys : optional
  for (const key of keys) {
    const p = isObj(props[key]) ? props[key] : {}
    template[key] = p.type === 'string' ? '' : p.type === 'number' || p.type === 'integer' ? 0 : p.type === 'boolean' ? false
      : p.type === 'array' ? [] : p.type === 'object' ? {} : null
  }
  return { template, required, optional: requiredKeys.length > 0 ? optional : [] }
}

export function apply(ctx: Context, config: Config) {
  const pattern = new RegExp(config.toolPattern, 'i')
  // `ctx.tools` / `ctx.webServer` come from the services listed in `inject`; typed loosely here on purpose.
  const tools = (ctx as unknown as {
    tools: {
      schemas(): Array<{ name: string, description: string, parameters: Record<string, unknown> }>
      execute(exec: { callId: string, name: string, arguments: unknown, signal: AbortSignal }): Promise<{
        isError: boolean
        value?: unknown
        content: Array<{ type: string, text?: string }>
        error?: unknown
      }>
    }
  }).tools
  const webServer = (ctx as unknown as {
    webServer: { register(route: { kind: 'prefix', path: string, handler: (req: IncomingMessage, res: ServerResponse) => Promise<void> }): () => void }
  }).webServer

  const listed = () => tools.schemas().filter(t => pattern.test(t.name)).sort((a, b) => a.name.localeCompare(b.name))

  async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
    // The tab runs real tools, so refuse anything that is not our own page: the custom header forces a CORS
    // preflight for any other website (which we never approve), and a foreign Origin is rejected outright.
    const origin = req.headers.origin
    if (typeof origin === 'string' && origin !== 'null') {
      let sameHost = false
      try { sameHost = new URL(origin).host === req.headers.host } catch { /* malformed origin */ }
      if (!sameHost) return send(res, 403, { error: 'cross-origin request refused' })
    }
    if (req.headers['x-manual-call'] !== '1') return send(res, 403, { error: 'missing x-manual-call header' })

    const url = new URL(req.url ?? '/', 'http://localhost')
    const path = url.pathname.replace(/\/+$/, '')

    if (req.method === 'GET' && path === `${BASE}/tools`) {
      return send(res, 200, listed().map((t) => {
        const { template, required, optional } = templateOf(t.parameters)
        return { name: t.name, description: t.description, template, required, optional }
      }))
    }

    if (req.method === 'POST' && path === `${BASE}/run`) {
      let body: unknown
      try { body = JSON.parse(await readBody(req)) } catch (cause) {
        return send(res, 400, { error: `request is not valid JSON: ${cause instanceof Error ? cause.message : String(cause)}` })
      }
      const toolName = isObj(body) && typeof body.tool === 'string' ? body.tool : ''
      if (!toolName || !pattern.test(toolName)) return send(res, 400, { error: `tool "${toolName}" is not available from Manual Call` })
      if (!listed().some(t => t.name === toolName)) return send(res, 404, { error: `tool "${toolName}" is not registered right now` })
      const args = isObj(body) && 'arguments' in body ? body.arguments : {}

      // Stop the tool if the page goes away (tab closed, Cancel pressed) before it finishes.
      const controller = new AbortController()
      res.on('close', () => { if (!res.writableEnded) controller.abort(new Error('client disconnected')) })
      const cap = config.maxRunMs > 0
        ? setTimeout(() => { controller.abort(new Error(`manual call exceeded ${String(config.maxRunMs)}ms`)) }, config.maxRunMs)
        : undefined

      const started = Date.now()
      try {
        const result = await tools.execute({ callId: `manual-${randomUUID()}`, name: toolName, arguments: args, signal: controller.signal })
        const text = result.content.map(b => (b.type === 'text' ? (b.text ?? '') : `[${b.type}]`)).join('\n')
        return send(res, 200, {
          ok: !result.isError,
          tool: toolName,
          arguments: args,
          ms: Date.now() - started,
          ...(result.isError ? { error: result.error ?? text } : { value: result.value }),
          text,
        })
      } catch (cause) {
        return send(res, 200, {
          ok: false, tool: toolName, arguments: args, ms: Date.now() - started, text: '',
          error: cause instanceof Error ? cause.message : String(cause),
        })
      } finally {
        if (cap) clearTimeout(cap)
      }
    }

    return send(res, 404, { error: `no such manual-call route: ${req.method ?? ''} ${path}` })
  }

  ctx.effect(() => webServer.register({ kind: 'prefix', path: BASE, handler }), 'manual_call: route')
}
