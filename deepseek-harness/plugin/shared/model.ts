// Which model a tool asks. "useFreeModal" in the cordis.yml at the repository root decides:
//   true  -> the tool's own apiUrl / apiKey / model, as before
//   false -> the model chosen in the chat box, through the harness's model service, which holds the key
import { AsyncLocalStorage } from 'node:async_hooks'
import { readFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-tools'
import { BlockAssembler } from '../../packages/llm/llm/src/assembler.ts'
import { createAssistantMessage, createUserMessage } from '../../packages/llm/llm/src/message.ts'

export const settings = { file: fileURLToPath(new URL('../../cordis.yml', import.meta.url)) }

/** False only when the settings file says so; no file or no line keeps the tools' own models. */
export function useFreeModal(): boolean {
  let text: string
  try { text = readFileSync(settings.file, 'utf8') } catch { return true }
  return !/^useFreeModal\s*:\s*["']?false\b/im.test(text)
}

interface Route { provider: string, model: string, reasoningEffort?: string }

interface Services {
  llm: {
    stream(options: Record<string, unknown>): AsyncIterable<Parameters<BlockAssembler['push']>[0]>
    resolveModelInfo(provider: string, model: string): Promise<{ inputModalities?: readonly string[] }>
  }
  attachments: { saveImage(input: { data: Uint8Array, mediaType: string }): Promise<unknown> }
  agentDefaultModel: { currentSelection(): Route }
}

const service = <K extends keyof Services>(ctx: Context, name: K): Services[K] | undefined =>
  (ctx as unknown as { get(name: string): unknown }).get(name) as Services[K] | undefined

/** The chat a tool call belongs to. Tools that call other tools pass it on, as the call chain is one. */
const running = new AsyncLocalStorage<{ ctx: Context, route?: Route }>()

/** Call once from the apply() of every plugin that asks a model. */
export function followChosenModel(ctx: Context): void {
  ctx.on('tools/execute', (exec, next) => {
    if (running.getStore()) return next() // a tool called by a tool: keep the chat's model
    const route = (exec.agent as { session?: { requestHeader(): { config: Route } | undefined } } | undefined)?.session?.requestHeader()?.config
    return running.run({ ctx, ...(route ? { route } : {}) }, next)
  })
}

/** The chat's model, else (a call from the Manual Call tab) the one picked last. */
function chosen(tool: string): { ctx: Context, route: Route } {
  const run = running.getStore()
  const route = run?.route ?? (run && service(run.ctx, 'agentDefaultModel')?.currentSelection())
  if (!run || !route) throw new Error(`${tool}: useFreeModal is false but no model is chosen. Pick one in the chat box, or set useFreeModal: true.`)
  return { ctx: run.ctx, route }
}

/** "provider/model" of the model a tool is about to use when useFreeModal is false. */
export function chosenModelName(tool: string): string {
  const { route } = chosen(tool)
  return `${route.provider}/${route.model}`
}

export interface Ask {
  /** For messages. */
  tool: string
  signal: AbortSignal
  /** For each attempt. */
  timeoutMs: number
  attempts?: number
  /** Sent with the last user message; the model must accept images. */
  image?: { data: Uint8Array, mediaType: string }
}

/** The text of the chosen model's answer. Temperature and token cap stay the model's own: some models refuse others. */
export async function askChosenModel(messages: Array<{ role: string, content: string }>, ask: Ask): Promise<string> {
  const { ctx, route } = chosen(ask.tool)
  const name = `${route.provider}/${route.model}`
  const llm = service(ctx, 'llm')
  if (!llm) throw new Error(`${ask.tool}: the harness has no model service`)

  let attachment: unknown
  if (ask.image) {
    const info = await llm.resolveModelInfo(route.provider, route.model)
    if (info.inputModalities && !info.inputModalities.includes('image')) {
      throw new Error(`${ask.tool}: ${name} cannot read images. Choose a model that can in the chat box, or set useFreeModal: true.`)
    }
    const store = service(ctx, 'attachments')
    if (!store) throw new Error(`${ask.tool}: the harness has no attachment store for the image`)
    attachment = await store.saveImage(ask.image)
  }

  const system = messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n')
  const turns = messages.filter(m => m.role !== 'system').map((m, i, all) => {
    const text = { type: 'text' as const, text: m.content }
    if (m.role === 'assistant') return createAssistantMessage({ content: [text], source: { provider: route.provider, model: route.model } } as never)
    const picture = attachment !== undefined && i === all.length - 1 ? [{ type: 'image' as const, attachment }] : []
    return createUserMessage({ content: [text, ...picture], source: { kind: 'plugin', plugin: ask.tool } } as never)
  })

  console.log(`[${ask.tool}] asking the chosen model ${name}`)
  const attempts = Math.max(1, Math.floor(ask.attempts ?? 3))
  let failure = ''
  for (let attempt = 1; attempt <= attempts; attempt++) {
    ask.signal.throwIfAborted()
    const assembler = new BlockAssembler()
    try {
      for await (const chunk of llm.stream({
        provider: route.provider,
        model: route.model,
        ...(route.reasoningEffort ? { reasoningEffort: route.reasoningEffort } : {}),
        ...(system ? { system } : {}),
        messages: turns,
        signal: AbortSignal.any([ask.signal, AbortSignal.timeout(ask.timeoutMs)]),
      })) assembler.push(chunk)
    } catch (cause) {
      ask.signal.throwIfAborted()
      failure = cause instanceof Error ? cause.message : String(cause)
      continue
    }
    ask.signal.throwIfAborted()
    const finish = assembler.finish as { kind: string, failure?: { message: string, status?: number } }
    const text = assembler.blocks().flatMap(b => (b.type === 'text' ? [b.text] : [])).join('')
    if (finish.kind === 'stop' && text.trim()) return text
    if (finish.failure) {
      failure = finish.failure.message
      const status = finish.failure.status
      if (status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429) break // the same call cannot succeed
      if (attempt < attempts) await sleep(1500 * attempt, undefined, { signal: ask.signal })
      continue
    }
    failure = finish.kind === 'max-tokens' ? 'the reply was cut off by the token limit' : 'the reply was empty'
  }
  throw new Error(`${ask.tool}: the chosen model ${name} gave no usable answer: ${failure}`)
}
