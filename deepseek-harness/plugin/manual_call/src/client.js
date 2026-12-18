// "Manual Call" tab -- browser half. Hand-written plain JavaScript (no build step): the module system only needs
// a factory registered under the package name. It adds one entry to the Conversation view tabs, next to Chat
// and Trajectory, and talks to the server half in main.ts over the page's own web server (same origin).
window.__ModuleLoader__.load({
  id: '@deepseek-ai/dsh-plugin-manual-call',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })
    const React = require('react')
    const h = React.createElement

    const BASE = '/manual-call'
    const HEADERS = { 'Content-Type': 'application/json', 'x-manual-call': '1' }
    const KEY_TOOL = 'manualCall.tool'
    const KEY_PAYLOAD = (tool) => 'manualCall.payload.' + tool

    const store = {
      get(key) { try { return window.localStorage.getItem(key) } catch (e) { return null } },
      set(key, value) { try { window.localStorage.setItem(key, value) } catch (e) { /* storage unavailable */ } },
    }

    const line = '1px solid rgba(128,128,128,0.35)'
    const S = {
      root: { display: 'flex', flexDirection: 'column', gap: 12, height: '100%', minHeight: 0, padding: 16, boxSizing: 'border-box', overflow: 'auto', fontSize: 14 },
      bar: { display: 'flex', gap: 12, alignItems: 'center' },
      select: { flex: 1, minWidth: 0, padding: '8px 10px', fontSize: 14, border: line, borderRadius: 6, background: 'transparent', color: 'inherit' },
      button: { padding: '8px 22px', fontSize: 14, fontWeight: 600, border: 'none', borderRadius: 6, cursor: 'pointer', background: '#4a6cf7', color: '#fff' },
      buttonStop: { background: '#d64545' },
      ghost: { padding: '3px 10px', fontSize: 12, border: line, borderRadius: 5, cursor: 'pointer', background: 'transparent', color: 'inherit' },
      hint: { opacity: 0.7, fontSize: 12, lineHeight: 1.5, whiteSpace: 'pre-wrap' },
      box: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, border: line, borderRadius: 8, overflow: 'hidden' },
      pane: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 140 },
      paneFit: { display: 'flex', flexDirection: 'column', flex: '0 0 auto' },
      paneHead: { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', fontSize: 12, fontWeight: 600, borderBottom: line, background: 'rgba(128,128,128,0.08)' },
      mono: { flex: 1, minHeight: 0, margin: 0, padding: 12, border: 'none', outline: 'none', resize: 'none', width: '100%', boxSizing: 'border-box', background: 'transparent', color: 'inherit', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontSize: 12.5, lineHeight: 1.5, overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word' },
      divider: { borderTop: line },
      grow: { flex: '0 0 auto', minHeight: 0, resize: 'none', overflow: 'auto' },
    }

    function api(path, init) {
      return fetch(BASE + path, Object.assign({ headers: HEADERS, cache: 'no-store' }, init)).then(async (res) => {
        const text = await res.text()
        let body
        try { body = JSON.parse(text) } catch (e) { body = { error: 'HTTP ' + res.status + ': ' + text.slice(0, 300) } }
        if (!res.ok && body && body.error === undefined) body.error = 'HTTP ' + res.status
        return { status: res.status, body }
      })
    }

    /** Payload text -> arguments. A bare string is accepted when the tool has exactly one required string parameter. */
    function parseArguments(text, tool) {
      const trimmed = text.trim()
      if (trimmed === '') return { args: {} }
      try {
        const parsed = JSON.parse(trimmed)
        if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) return { args: parsed }
        return { error: 'The payload must be a JSON object, e.g. { "prompt": "..." }.' }
      } catch (cause) {
        if (!/^[\{\[]/.test(trimmed) && tool && tool.required.length === 1 && typeof tool.template[tool.required[0]] === 'string') {
          const bare = trimmed.replace(/^["']|["']$/g, '')
          return { args: { [tool.required[0]]: bare }, note: 'Not JSON, so sent as { "' + tool.required[0] + '": ... }.' }
        }
        return { error: 'The payload is not valid JSON: ' + (cause && cause.message ? cause.message : String(cause)) }
      }
    }

    function ManualCall() {
      const [tools, setTools] = React.useState([])
      const [loadError, setLoadError] = React.useState('')
      const [toolName, setToolName] = React.useState('')
      const [payload, setPayload] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const [elapsed, setElapsed] = React.useState(0)
      const [result, setResult] = React.useState(null)
      const [showText, setShowText] = React.useState(false)
      const controller = React.useRef(null)
      const rootRef = React.useRef(null)
      const areaRef = React.useRef(null)

      // Payload box: starts at ~20% of the tab's height, grows with what is pasted up to ~60%, then scrolls inside.
      const fit = React.useCallback(() => {
        const area = areaRef.current
        const root = rootRef.current
        if (!area || !root) return
        const total = root.clientHeight || window.innerHeight
        area.style.height = 'auto'
        area.style.height = Math.max(total * 0.2, Math.min(area.scrollHeight, total * 0.6)) + 'px'
      }, [])
      React.useLayoutEffect(fit, [payload, fit])
      React.useEffect(() => {
        window.addEventListener('resize', fit)
        return () => window.removeEventListener('resize', fit)
      }, [fit])

      const loadTools = React.useCallback(() => {
        setLoadError('')
        api('/tools').then(({ status, body }) => {
          if (status !== 200 || !Array.isArray(body)) { setLoadError((body && body.error) || 'Could not load the tool list.'); return }
          setTools(body)
          setToolName((current) => {
            const wanted = current || store.get(KEY_TOOL) || ''
            return body.some((t) => t.name === wanted) ? wanted : (body[0] ? body[0].name : '')
          })
        }).catch((cause) => { setLoadError('Could not reach the server: ' + (cause && cause.message ? cause.message : String(cause))) })
      }, [])
      React.useEffect(loadTools, [loadTools])

      const tool = tools.find((t) => t.name === toolName)

      // Selecting a tool restores what you last pasted for it, or starts from a template of its parameters.
      React.useEffect(() => {
        if (!tool) return
        store.set(KEY_TOOL, tool.name)
        const saved = store.get(KEY_PAYLOAD(tool.name))
        setPayload(saved !== null ? saved : JSON.stringify(tool.template, null, 2))
        setResult(null)
      }, [toolName, tools.length])

      const onPayload = (value) => {
        setPayload(value)
        if (tool) store.set(KEY_PAYLOAD(tool.name), value)
      }

      React.useEffect(() => {
        if (!busy) return undefined
        const started = Date.now()
        setElapsed(0)
        const timer = setInterval(() => setElapsed(Date.now() - started), 200)
        return () => clearInterval(timer)
      }, [busy])

      const run = () => {
        if (busy || !tool) return
        const parsed = parseArguments(payload, tool)
        if (parsed.error) { setResult({ ok: false, tool: tool.name, error: parsed.error, local: true }); return }
        const ctl = new AbortController()
        controller.current = ctl
        setBusy(true)
        setResult(null)
        setShowText(false)
        api('/run', { method: 'POST', body: JSON.stringify({ tool: tool.name, arguments: parsed.args }), signal: ctl.signal })
          .then(({ body }) => { setResult(Object.assign({ note: parsed.note }, body)) })
          .catch((cause) => {
            setResult(ctl.signal.aborted
              ? { ok: false, tool: tool.name, error: 'Cancelled.', local: true }
              : { ok: false, tool: tool.name, error: 'Could not reach the server: ' + (cause && cause.message ? cause.message : String(cause)), local: true })
          })
          .finally(() => { setBusy(false); controller.current = null })
      }
      const stop = () => { if (controller.current) controller.current.abort() }

      const resultText = !result ? '' : showText
        ? (result.text || '(no text)')
        : result.ok
          ? JSON.stringify(result.value === undefined ? null : result.value, null, 2)
          : (typeof result.error === 'string' ? result.error : JSON.stringify(result.error, null, 2)) + (result.text && result.text !== result.error ? '\n\n' + result.text : '')
      const copy = () => { try { navigator.clipboard.writeText(resultText) } catch (e) { /* clipboard unavailable */ } }
      const format = () => {
        try { onPayload(JSON.stringify(JSON.parse(payload), null, 2)) } catch (e) { /* leave as typed */ }
      }

      const status = busy
        ? h('span', null, 'Running\u2026 ' + (elapsed / 1000).toFixed(1) + 's')
        : result
          ? h('span', { style: { color: result.ok ? '#2e9e5b' : '#d64545' } },
            (result.ok ? 'OK' : 'Error') + (result.ms !== undefined ? ' \u00b7 ' + (result.ms / 1000).toFixed(1) + 's' : '') + (result.note ? ' \u00b7 ' + result.note : ''))
          : h('span', { style: { opacity: 0.6, fontWeight: 400 } }, 'Nothing run yet')

      return h('div', { ref: rootRef, style: S.root, onKeyDown: (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run() } } },
        h('div', { style: S.bar },
          h('select', { style: S.select, value: toolName, onChange: (e) => setToolName(e.target.value), disabled: busy || tools.length === 0 },
            tools.length === 0 ? h('option', { value: '' }, loadError ? 'Tool list unavailable' : 'Loading tools\u2026')
              : tools.map((t) => h('option', { key: t.name, value: t.name }, t.name))),
          h('button', { style: Object.assign({}, S.button, busy ? S.buttonStop : null, !tool ? { opacity: 0.5, cursor: 'default' } : null), onClick: busy ? stop : run, disabled: !tool && !busy, title: 'Ctrl+Enter' },
            busy ? 'Stop' : 'Generate')),
        loadError ? h('div', { style: { color: '#d64545' } }, loadError + ' ', h('button', { style: S.ghost, onClick: loadTools }, 'Retry')) : null,
        tool ? h('div', { style: S.hint }, tool.description) : null,
        h('div', { style: S.box },
          h('div', { style: S.paneFit },
            h('div', { style: S.paneHead }, h('span', { style: { flex: 1 } }, 'Payload (JSON arguments' + (tool && tool.required.length ? ' \u00b7 required: ' + tool.required.join(', ') : '') + (tool && tool.optional && tool.optional.length ? ' \u00b7 optional: ' + tool.optional.join(', ') : '') + ')'),
              h('button', { style: S.ghost, onClick: format, disabled: busy }, 'Format'),
              h('button', { style: S.ghost, onClick: () => tool && onPayload(JSON.stringify(tool.template, null, 2)), disabled: busy || !tool }, 'Reset')),
            h('textarea', { ref: areaRef, style: Object.assign({}, S.mono, S.grow), value: payload, spellCheck: false, placeholder: 'Paste the payload for this tool here\u2026', onChange: (e) => onPayload(e.target.value), readOnly: busy })),
          h('div', { style: Object.assign({}, S.pane, S.divider) },
            h('div', { style: S.paneHead }, h('span', { style: { flex: 1 } }, 'Result \u00b7 ', status),
              result && result.text !== undefined && !result.local ? h('button', { style: S.ghost, onClick: () => setShowText(!showText) }, showText ? 'Show JSON' : 'Show model text') : null,
              result ? h('button', { style: S.ghost, onClick: copy }, 'Copy') : null),
            h('pre', { style: S.mono }, resultText))))
    }

    function apply(ctx) {
      ctx.slots.inject('conversation.view', () => ctx.slots.register(
        { name: 'conversation.view', id: 'manual-call', order: 20, label: 'Manual Call' },
        ManualCall,
      ))
    }

    exports.inject = ['slots']
    exports.apply = apply
    return module.exports
  },
})
