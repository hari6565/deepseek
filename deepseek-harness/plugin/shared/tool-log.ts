// Frames every tool run in the terminal, so the log shows which tool ran and what it printed:
//   ============== <tool name> starts ======================
//   ...the tool's own log lines...
//   ============== <tool name> end =========================
// Registered once (by uf_body_new) and covers every tool, not only that plugin's.

import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-tools'

export function logToolRuns(ctx: Context): void {
  ctx.on('tools/execute', async (exec, next) => {
    console.log(`============== ${exec.name} starts ======================`)
    try {
      const result = await next()
      if (result.isError) console.log(`${exec.name} failed: ${result.error.message}`)
      return result
    } finally {
      console.log(`============== ${exec.name} end =========================`)
    }
  })
}
