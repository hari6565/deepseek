import { setTimeout as sleep } from 'node:timers/promises'
import { NODE_TYPES } from '../../humantoai/src/catalog.ts'
import { askChosenModel, chosenModelName, useFreeModal } from '../../shared/model.ts'

// The one model call: screenshot in, list of groups/components with their boxes out.
// Instructions travel in the user message (not a system message): some vision models reject a system role.

export const VISION_PROMPT = `You convert a screenshot of a web application screen into a list of UI components for a low-code builder.

Reply with ONE JSON object and nothing else:
{"groups":[{"name":"<short lowercase name>","kind":"group"|"table","box":{"left":0,"top":0,"right":0,"bottom":0},
"components":[{"type":"<type>","label":"<visible text or short name>","labelVisible":false,"box":{"left":0,"top":0,"right":0,"bottom":0}}]}]}

Boxes: whole-image coordinates on a 0-1000 scale. left/right are fractions of the image WIDTH, top/bottom of the image HEIGHT.

Rules:
- A group is one visual block: the page header, a row of stat cards, a chart panel, a side panel, a table panel. Panels that sit side by side are SEPARATE groups with their own boxes.
- IGNORE the application shell: the left navigation sidebar, the top app bar with logo/search/notifications, browser chrome and blank margins around the app. Only the page content.
- "type" must be exactly one of: ${NODE_TYPES.join(', ')}.
- Stat tiles are "card". Charts are "barchart", "linechart" or "piechart". People or item lists are "list". Tab switches are "radiogroup". Date pickers/ranges are "datepicker". Section titles are "text".
- A data table is its own group with "kind":"table" whose components are ONLY "column" entries, one per column header, left to right. Its title and buttons go in a separate group just above it.
- A timeline / schedule / gantt panel is "timeline".
- "labelVisible" is true only when a caption is drawn above an input or dropdown.
- List every visible component once. Do not invent components.`

export interface VisionConfig {
  apiUrl: string
  apiKey: string
  model: string
  temperature: number
  timeoutMs: number
  maxTokens: number
  maxAttempts: number
  /** Wait before trying again when the model is rate limited or busy (grows with each attempt). */
  retryDelayMs: number
}

interface ChatResponse { choices?: Array<{ finish_reason?: string, message?: { content?: string | null } }> }

function endpointOf(base: string): string {
  const trimmed = base.replace(/\/+$/, '')
  return trimmed.endsWith('/chat/completions') ? trimmed : `${trimmed}/chat/completions`
}

/** The first "{" to the last "}" (models add prose or code fences). */
export function parseJsonReply(text: string): unknown {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end <= start) throw new Error('the reply holds no JSON object')
  return JSON.parse(text.slice(start, end + 1))
}

/**
 * Ask the configured vision model (and no other) about the screenshot: `maxAttempts` tries
 * when it is busy, rate limited, timed out, or replies with nothing usable.
 */
export async function readScreenshot(
  cfg: VisionConfig,
  dataUrl: string,
  extra: string,
  signal: AbortSignal,
): Promise<{ parsed: unknown, model: string }> {
  if (!useFreeModal()) {
    const [, mediaType, base64] = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl) ?? []
    if (!mediaType || !base64) throw new Error('screenshot_to_ui: the screenshot could not be read')
    const prompt = extra ? `${VISION_PROMPT}\n\nExtra instructions from the user: ${extra}` : VISION_PROMPT
    const answer = await askChosenModel([{ role: 'user', content: prompt }], {
      tool: 'screenshot_to_ui', signal, timeoutMs: cfg.timeoutMs, attempts: cfg.maxAttempts, image: { data: Buffer.from(base64, 'base64'), mediaType },
    })
    return { parsed: parseJsonReply(answer), model: chosenModelName('screenshot_to_ui') }
  }
  const model = cfg.model.trim()
  const attempts = Math.max(1, cfg.maxAttempts)
  const text = extra ? `${VISION_PROMPT}\n\nExtra instructions from the user: ${extra}` : VISION_PROMPT
  const failures: string[] = []
  for (let attempt = 1; attempt <= attempts; attempt++) {
    if (signal.aborted) throw new Error('screenshot_to_ui: cancelled')
    try {
      const response = await fetch(endpointOf(cfg.apiUrl), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
        body: JSON.stringify({
          model,
          temperature: cfg.temperature,
          ...(cfg.maxTokens > 0 ? { max_tokens: cfg.maxTokens } : {}),
          messages: [{ role: 'user', content: [{ type: 'text', text }, { type: 'image_url', image_url: { url: dataUrl } }] }],
        }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(cfg.timeoutMs)]),
      })
      if (!response.ok) {
        failures.push(`${model}: HTTP ${String(response.status)} ${(await response.text().catch(() => '')).slice(0, 200)}`)
        if (response.status === 429 || response.status >= 500) {
          if (attempt < attempts) await sleep(cfg.retryDelayMs * attempt, undefined, { signal })
          continue
        }
        break // bad request / no such model: retrying the same call cannot help
      }
      const data = await response.json() as ChatResponse
      const content = data.choices?.[0]?.message?.content?.trim()
      if (!content) { failures.push(`${model}: empty reply`); continue }
      if (data.choices?.[0]?.finish_reason === 'length') { failures.push(`${model}: reply cut off (raise maxTokens)`); continue }
      return { parsed: parseJsonReply(content), model }
    } catch (cause) {
      if (signal.aborted) throw cause
      failures.push(`${model}: ${cause instanceof Error ? cause.message : String(cause)}`)
    }
  }
  throw new Error(`screenshot_to_ui: the vision model gave no usable answer.\n- ${failures.join('\n- ')}`)
}
