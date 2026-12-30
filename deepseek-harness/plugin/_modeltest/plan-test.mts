// Temporary: the real tool services, a stand-in model, a copy of the screens. The calls are the ones from the chat log.
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'

const D = 'C:/Users/harin/AppData/Local/Temp/claude/s/820771760565/scratchpad/diag'
const TMP = resolve(D, 'copy40')
const APPS = join(TMP, 'CK/CT001/FNGK/AF/FNK/UF-UFW/CATK/TGW01/AFGK')
const { asksForApplication } = await import('../humantoai/src/asked.ts')
const { settings } = await import('../shared/model.ts')
settings.file = resolve(D, 'flag-cordis.yml'); writeFileSync(settings.file, 'useFreeModal: true\n')
let bad = 0
const check = (label: string, ok: unknown, extra: unknown = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : extra) }

for (const [text, want] of [
  ['Build Voter ID application with only one screen', true], ['build "Student Management" application', true], ['create a hotel booking app', true],
  ['build an application for voter registration', true], ['build reimbursement application with Dashboard and Report screens', true],
  ['i need new screen , that screen need to display all voters list', false], ['create a list screen in the Voter ID application', false],
  ['make the Submit button red in voter application', false], ['add a back button in Voter ID application', false], ['User registration form', false],
] as const) check(`application request: "${text}" -> ${want}`, asksForApplication(text) === want)

const PLAN = JSON.stringify({ application: 'Voter ID', screens: [
  { name: 'Voter Dashboard', module: 'Voter', purpose: 'overview', mvp: true }, { name: 'Create Voter Application', module: 'Voter', purpose: 'new application', mvp: true },
  { name: 'Voter Profile', module: 'Voter', purpose: 'profile', mvp: true }, { name: 'Election Report', module: 'Admin', purpose: 'report', mvp: false }] })
const SCREEN = JSON.stringify({ type: 'root', name: 'root', children: { formgroup: { type: 'group', name: 'formgroup', children: ['Form_title as a label type', 'Voter_name as a textinput type', 'Save as a button type'] } } })
let plans = 0, planFails = false
const realFetch = globalThis.fetch
globalThis.fetch = (async (url: any, init?: any) => {
  if (!String(url).includes('/chat/completions')) return realFetch(url, init)
  const body = JSON.parse(init.body)
  const planner = /"screens"/.test(body.messages[0].content)
  if (planner) { plans++; if (planFails) return new Response('quota', { status: 429 }) }
  return new Response(JSON.stringify({ choices: [{ message: { content: planner ? PLAN : SCREEN }, finish_reason: 'stop' }] }), { status: 200 })
}) as typeof fetch

const ctx = new Context()
await ctx.plugin(SystemPrompt); await ctx.plugin(ToolRuntime)
const H = await import('../humantoai/src/main.ts')
await ctx.plugin({ name: 'h', inject: ['tools'], apply: (c: Context) => H.apply(c, H.Config({ apiUrl: 'https://openrouter.ai/api/v1', apiKey: 'test-key', model: 'openrouter/free', tempDir: TMP, maxAttempts: 1, fillProps: false })) })

let n = 0
const chat = async (sentence: string, args: Record<string, unknown>) => {
  plans = 0
  const agent: any = { id: `a${n}`, ctx, session: { id: `s${n}`, requestHeader: () => undefined } }
  const message = { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: sentence }] }
  await (ctx as any).waterfall('agent/pre-step', { agent, messages: [message], turn: 1, step: 1, signal: AbortSignal.timeout(1000) }, async () => ({ kind: 'continue', messages: [message] }))
  const r: any = await ctx.tools.execute({ callId: `t${n++}` as any, name: 'humantoai_generate', arguments: args, signal: AbortSignal.timeout(60_000), agent })
  return { r, text: (r.content?.map((c: any) => c.text).join('') ?? '') as string, path: String(r.value?.filePath ?? '').replaceAll('\\', '/') }
}
const app = 'voter_id_application'
const planOf = (name = app) => (existsSync(join(APPS, name, 'plan.json')) ? JSON.parse(readFileSync(join(APPS, name, 'plan.json'), 'utf8')).screens.map((s: any) => s.name).join() : 'none')
const clean = () => { for (const d of readdirSync(APPS)) if (/voter/.test(d)) rmSync(join(APPS, d), { recursive: true, force: true }) }
const sentence = 'Build Voter ID application with only one screen'

clean()
let t = await chat(sentence, { prompt: 'Voter ID application form screen' })
const folder = readdirSync(APPS).filter(d => /voter/.test(d))
check('the call from your log now makes plan.json', !t.r.isError && plans === 1 && folder.length === 1 && planOf(folder[0]) === 'Voter Dashboard,Create Voter Application,Voter Profile,Election Report', t.text + ' | ' + folder + ' | ' + planOf(folder[0]))
check('the screen is inside that application, as its first screen', t.path.includes(`/${folder[0]}/AFK/voter_dashboard/AFVK/v1/humantoai/`), t.path)
check('the answer says where the plan is', /screen list is saved to .*plan\.json/.test(t.text) && /skeleton_maker_generate/.test(t.text), t.text)
t = await chat(sentence, { prompt: 'Voter ID application', screen: 'Voter ID Dashboard', application: 'Voter ID application' })
check('asked again: the plan and screen are reused, no duplicate screen', plans === 0 && t.r.value.reused === true && readdirSync(APPS).filter(d => /voter/.test(d)).length === 1 && !planOf(folder[0]).includes('Voter ID Dashboard'), t.text + planOf(folder[0]))
t = await chat('i need new screen , that screen need to display all voters list', { prompt: 'Voter ID application', screen: 'Voter ID List', application: 'Voter ID application' })
check('a later single screen is built as before, without planning', !t.r.isError && plans === 0 && /\/AFK\/voter_id_list\//.test(t.path), t.text)

clean(); planFails = true
t = await chat(sentence, { prompt: 'Voter ID application form screen' })
check('planner fails (quota): the screen is still built in the application folder, and it says why', !t.r.isError && /plan\.json could not be made.*429/.test(t.text) && /\/AFK\/voter_id_dashboard\//.test(t.path) && !/form_screen/.test(t.path), t.text + t.path)
planFails = false
t = await chat('User registration form', { prompt: 'User registration form' })
check('a plain screen request makes no plan', !t.r.isError && plans === 0, t.text)
console.log(bad ? `${bad} FAILED` : 'ALL GOOD')
process.exit(0)
