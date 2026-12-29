/** Client 半：Windows 资源管理器式看板。
 *  左=编号任务树(含💬对话方块) 中=代码/文件资源管理器 右=导游+总览；对话上方常驻进度条。
 *  仅 require('react')；--dsw-alias-* 令牌。 */
window.__ModuleLoader__.load({
  id: '@chendb888/dsh-project-board',
  factory(require) {
    const React = require('react')
    const { useState, useEffect, useLayoutEffect, useRef } = React
    const h = React.createElement
    let goChat = () => {}

    const C = { done: 'var(--dsw-alias-state-success-primary)', running: 'var(--dsw-alias-brand-primary)', blocked: 'var(--dsw-alias-state-error-primary)', pending: 'var(--dsw-alias-state-idle-primary)', warn: 'var(--dsw-alias-state-warn-primary)' }
    const STATUS = { pending: { label: '等待', color: C.pending }, running: { label: '进行中', color: C.running }, done: { label: '完成', color: C.done }, blocked: { label: '阻塞', color: C.blocked } }
    const si = (t) => (t && t.spinLevel && t.spinLevel !== 'normal') ? { label: '打转', color: C.warn } : (STATUS[(t || {}).status] || STATUS.pending)
    const fmtMs = (ms) => { if (ms == null) return '—'; const m = Math.round(ms / 60000); if (m < 1) return '<1m'; if (m < 60) return m + 'm'; return Math.floor(m / 60) + 'h' + (m % 60 ? (m % 60) + 'm' : '') }

    const T = {
      page: { display: 'grid', gridTemplateColumns: '280px minmax(0,1fr) 280px', gap: '10px', height: '100%', padding: '10px', boxSizing: 'border-box', background: 'var(--dsw-alias-bg-base)' },
      col: { display: 'flex', flexDirection: 'column', gap: '8px', minHeight: 0, overflowY: 'auto' },
      card: { border: '1px solid var(--dsw-alias-border-l1)', borderRadius: '8px', background: 'var(--dsw-alias-bg-layer-1)', padding: '8px' },
      h: { fontSize: '13px', fontWeight: 600, color: 'var(--dsw-alias-label-primary)', margin: '0 0 6px' },
      sub: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' },
      bar: { display: 'flex', height: '7px', borderRadius: '4px', overflow: 'hidden', background: 'var(--dsw-alias-bg-layer-2)' },
      track: { height: '5px', borderRadius: '3px', background: 'var(--dsw-alias-bg-layer-2)', overflow: 'hidden' },
      chatTile: { display: 'flex', alignItems: 'center', gap: '8px', padding: '8px', borderRadius: '8px', cursor: 'pointer', border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)', fontSize: '13px', fontWeight: 600, color: 'var(--dsw-alias-label-primary)', marginBottom: '8px' },
      secHead: { display: 'flex', alignItems: 'center', gap: '6px', padding: '4px 2px', cursor: 'pointer' },
      secTitle: { fontSize: '12px', fontWeight: 600, color: 'var(--dsw-alias-label-primary)', flex: 1 },
      pct: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)', fontVariantNumeric: 'tabular-nums' },
      task: { display: 'flex', alignItems: 'center', gap: '6px', padding: '4px 6px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', color: 'var(--dsw-alias-label-primary)' },
      num: { width: '18px', height: '18px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', flexShrink: 0, border: '1px solid var(--dsw-alias-border-l2)', color: 'var(--dsw-alias-label-secondary)', fontVariantNumeric: 'tabular-nums' },
      dot: { width: '7px', height: '7px', borderRadius: '50%', flexShrink: 0 },
      tTitle: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      eta: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' },
      code: { fontFamily: 'ui-monospace,monospace', fontSize: '11px', whiteSpace: 'pre-wrap', background: 'var(--dsw-alias-bg-base)', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: '8px', padding: '8px', overflow: 'auto', color: 'var(--dsw-alias-label-primary)', flex: 1, minHeight: 0 },
      fileRow: { display: 'flex', gap: '6px', padding: '3px 6px', fontSize: '12px', color: 'var(--dsw-alias-label-primary)', cursor: 'pointer', borderRadius: '5px' },
      crumb: { fontSize: '11px', color: 'var(--dsw-alias-brand-primary)', cursor: 'pointer' },
      note: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)', border: '1px dashed var(--dsw-alias-border-l1)', borderRadius: '8px', padding: '8px' },
      dock: { display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 10px', borderTop: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)', fontSize: '12px', color: 'var(--dsw-alias-label-secondary)' },
      empty: { padding: '40px', textAlign: 'center', color: 'var(--dsw-alias-label-secondary)' },
      // V1.4 Windows Widgets 卡片网格
      wrap: { height: '100%', overflowY: 'auto', padding: '14px', boxSizing: 'border-box', background: 'var(--dsw-alias-bg-base)' },
      head: { display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' },
      greet: { fontSize: '16px', fontWeight: 700, color: 'var(--dsw-alias-label-primary)' },
      grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '12px' },
      tile: { position: 'relative', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: '12px', background: 'var(--dsw-alias-bg-layer-1)', padding: '12px', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '6px', minHeight: '150px' },
      tileNum: { position: 'absolute', top: '10px', right: '10px', minWidth: '22px', height: '22px', padding: '0 5px', borderRadius: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, border: '1px solid var(--dsw-alias-border-l2)', color: 'var(--dsw-alias-label-secondary)', fontVariantNumeric: 'tabular-nums', background: 'var(--dsw-alias-bg-layer-2)', boxSizing: 'border-box' },
      tileTitle: { fontSize: '13px', fontWeight: 600, color: 'var(--dsw-alias-label-primary)', paddingRight: '28px', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' },
      tileMeta: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' },
      back: { display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: '8px', border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)', cursor: 'pointer', fontSize: '12px', marginBottom: '10px' },
    }
    const api = (view, p, params) => fetch(`/project-board/api/${p}?` + new URLSearchParams({ root: view.cwd || '', ...params })).then(r => r.json())
    const regionOf = (view, sectionId) => (view.blueprint.layout.regions || []).find(r => (r.sectionIds || []).includes(sectionId))
    // 运行中任务的内部完成度（0..0.9），用于把进行中进度同步到顶部总条
    const runInfo = (view) => {
      const id = Object.keys(view.tasks).find(k => view.tasks[k].status === 'running')
      if (!id) return null
      const t = view.tasks[id]
      const rem = (view.taskEta || {})[id] && view.taskEta[id].ms
      const elapsed = t.startedAt ? Date.now() - t.startedAt : 0
      let frac
      if (rem != null && rem > 0) frac = Math.min(0.9, elapsed / (elapsed + rem))
      else frac = ((view.taskProgress || {})[id] || { files: 0 }).files > 0 ? 0.5 : 0.1
      return { id, frac }
    }
    const blendedPct = (view) => {
      const c = view.counts || { total: 0, done: 0 }
      const ri = runInfo(view)
      return Math.round(((c.done + (ri ? ri.frac : 0)) / (c.total || 1)) * 100)
    }
    // 每 3s 触发重渲染，让运行中进度/ETA「时刻同步」
    const useTick = (ms) => { const [, set] = useState(0); useEffect(() => { const id = setInterval(() => set(x => x + 1), ms); return () => clearInterval(id) }, [ms]) }

    function OverallBar({ view }) {
      const c = view.counts || { total: 0, done: 0 }
      const total = c.total || 1
      const ri = runInfo(view)
      const pct = blendedPct(view)
      return h('div', null,
        h('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: '4px' } }, h('span', { style: T.sub }, `总进度 ${c.done}/${total}`), h('span', { style: T.pct }, pct + '% · 还需 ' + fmtMs(view.eta && view.eta.ms))),
        h('div', { style: T.bar }, (view.blueprint.tasks || []).map(t => {
          const st = (view.tasks[t.id] || {}).status
          const w = (100 / total) + '%'
          if (st === 'running' && ri && ri.id === t.id) {
            return h('div', { key: t.id, style: { width: w, display: 'flex', background: C.pending } }, h('div', { style: { width: (ri.frac * 100) + '%', background: C.running } }))
          }
          return h('div', { key: t.id, style: { width: w, background: si(view.tasks[t.id]).color } })
        })),
      )
    }

    function LeftTree({ view, sel, onSel }) {
      const bp = view.blueprint
      const numOf = {}
      ;(bp.tasks || []).forEach((t, idx) => { numOf[t.id] = idx + 1 })
      return h('div', { style: T.col },
        h('div', { style: T.chatTile, onClick: goChat }, h('span', { style: T.num }, '0'), '💬 对话', h('span', { style: { marginLeft: 'auto', fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } }, '需输入时打开 →')),
        h('div', { style: { ...T.chatTile, background: sel == null ? 'var(--dsw-alias-bg-layer-2)' : 'var(--dsw-alias-bg-layer-1)' }, onClick: () => onSel(null) }, h('span', { style: T.num }, '📂'), '项目代码', h('span', { style: { marginLeft: 'auto', fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } }, '浏览全部 →')),
        h('div', { style: T.card }, h('h3', { style: T.h }, bp.project ? bp.project.name : '项目'), h(OverallBar, { view })),
        (bp.sections || []).map(s => {
          const st = (bp.tasks || []).filter(t => t.sectionId === s.id)
          const done = st.filter(t => (view.tasks[t.id] || {}).status === 'done').length
          const pct = st.length ? Math.round(done / st.length * 100) : 0
          return h('div', { key: s.id, style: T.card },
            h('div', { style: T.secHead }, h('span', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } }, '📁'), h('span', { style: T.secTitle }, s.title), h('span', { style: T.pct }, `${done}/${st.length}·${pct}%`)),
            h('div', { style: { ...T.track, marginBottom: '6px' } }, h('div', { style: { height: '100%', width: pct + '%', background: C.done } })),
            st.map(t => {
              const rt = view.tasks[t.id] || {}
              const te = (view.taskEta || {})[t.id]
              return h('div', { key: t.id, style: { ...T.task, background: sel === t.id ? 'var(--dsw-alias-bg-layer-2)' : 'transparent' }, onClick: () => onSel(t.id) },
                h('span', { style: T.num, title: '任务编号（语音可说「看 N 号」）' }, numOf[t.id]),
                h('span', { style: { ...T.dot, background: si(rt).color } }),
                h('span', { style: T.tTitle, title: t.title }, t.title),
                h('span', { style: T.eta }, rt.status === 'done' ? '0' : fmtMs(te && te.ms)),
              )
            }),
          )
        }),
      )
    }

    function MiddleDetail({ view, sel }) {
      useTick(3000)
      const bp = view.blueprint
      const task = (bp.tasks || []).find(t => t.id === sel)
      const numOf = {}
      ;(bp.tasks || []).forEach((t, idx) => { numOf[t.id] = idx + 1 })
      const [path, setPath] = useState('')
      const [entries, setEntries] = useState([])
      const [file, setFile] = useState(null)
      const [code, setCode] = useState(null)
      const region = task ? regionOf(view, task.sectionId) : null
      const taskRoot = (region && (region.codeRoots || [])[0]) || (task && (task.scope || [])[0]) || ''
      const root = task ? taskRoot : (view.cwd || '')
      useEffect(() => { setPath(root); setFile(null); setCode(null) }, [sel])
      useEffect(() => { api(view, 'list', { path }).then(d => setEntries(d.entries || [])).catch(() => setEntries([])) }, [path, sel])
      const rt = task ? (view.tasks[task.id] || {}) : null
      const openFile = (name) => { const fp = path ? path + '/' + name : name; setFile(fp); setCode(null); api(view, 'file', { path: fp }).then(setCode).catch(() => setCode({ error: 'read' })) }
      const arts = task ? (view.artifacts[task.id] || []) : []
      return h('div', { style: T.col },
        task ? h('div', { style: T.card },
          h('h3', { style: T.h }, `${numOf[task.id]}号 · ${task.title}`),
          h('div', { style: T.sub }, '验收：' + (task.acceptance || '—')),
          h('div', { style: { ...T.sub, marginTop: '2px' } }, '状态：' + si(rt).label + (rt.evidence ? ' · 证据：' + (rt.evidence.summary || '') : '')),
        ) : h('div', { style: T.card },
          h('h3', { style: T.h }, '📂 项目代码'),
          h('div', { style: T.sub }, '浏览整个项目的目录结构，点击文件查看代码。'),
        ),
        h('div', { style: { ...T.card, flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 } },
          h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap' } },
            h('span', { style: T.crumb, onClick: () => { setPath(root); setFile(null) } }, '📂 根目录'),
            path ? h('span', { style: T.sub }, '/' + path) : null,
            file ? h('span', { style: T.crumb, onClick: () => setFile(null) }, '← ' + file) : null,
          ),
          !file
            ? h('div', { style: { overflowY: 'auto', flex: 1 } }, entries.map(e => h('div', { key: e.name, style: T.fileRow, onClick: () => e.isDir ? setPath(path ? path + '/' + e.name : e.name) : openFile(e.name) }, (e.isDir ? '📁 ' : '📄 ') + e.name)))
            : code == null ? h('div', { style: T.sub }, '加载中…')
              : code.binary ? h('div', { style: T.note }, '二进制，请在编辑器打开')
                : code.truncated ? h('div', { style: T.note }, '过大（>256KB），请在编辑器打开')
                  : h('pre', { style: T.code }, code.content || code.error || ''),
        ),
        arts.length ? h('div', { style: T.card }, h('h3', { style: T.h }, '本任务产物'), arts.map(a => h('div', { key: a.path, style: T.fileRow, onClick: () => openFile(a.path) }, '📄 ' + a.path))) : null,
      )
    }

    function RightGuide({ view }) {
      const c = view.counts || {}
      const cur = view.currentAction
      return h('div', { style: T.col },
        h('div', { style: T.card }, h('h3', { style: T.h }, '总览'),
          h('div', { style: T.sub }, `完成 ${c.done || 0} · 进行 ${c.running || 0} · 阻塞 ${c.blocked || 0} · 等待 ${c.pending || 0}`),
          h('div', { style: { ...T.sub, marginTop: '4px' } }, '当前：' + (cur ? cur.tool + (cur.target ? ' ' + cur.target : '') : '待命')),
          view.nextIntent ? h('div', { style: { ...T.sub, marginTop: '4px' } }, '意图：' + view.nextIntent.text) : null,
        ),
        h('div', { style: { ...T.card, flex: 1 } }, h('h3', { style: T.h }, '🧭 导游解说'),
          h('div', { style: T.note }, '二期接入：基于中间代码上下文，逐任务/文件生成因果解说。本地/云端模型可配。'),
        ),
      )
    }

    const roleOf = (p) => /^docs\//.test(p) ? '设计文档' : /contracts\//.test(p) ? '契约' : /\.test\./.test(p) ? '测试' : /validator/.test(p) ? '校验器' : /projection/.test(p) ? '投影' : /tools/.test(p) ? '工具' : /routes/.test(p) ? '路由' : /client/.test(p) ? '界面' : /index/.test(p) ? '入口' : /\.md$/.test(p) ? '文档' : '模块'
    // 按功能分组（结构化，而非原始 OS 目录）
    const groupFiles = (paths) => {
      const g = {}
      for (const p of (paths || [])) { const r = roleOf(p); (g[r] = g[r] || []).push({ kind: 'file', title: p.split('/').pop(), path: p }) }
      return Object.keys(g).map(k => ({ kind: 'group', title: k, children: g[k] }))
    }

    // 任意深度：把 scope 文件路径建成目录树（dir/file 叶子）
    function fileTree(paths) {
      const root = {}
      for (const p of (paths || [])) {
        const parts = p.split('/')
        let cur = root
        for (let i = 0; i < parts.length; i++) {
          const name = parts[i], last = i === parts.length - 1
          cur[name] = cur[name] || { title: name, kind: last ? 'file' : 'dir', path: parts.slice(0, i + 1).join('/'), children: {} }
          cur = cur[name].children
        }
      }
      const conv = (o) => Object.values(o).map(n => ({ ...n, children: conv(n.children) })).sort((a, b) => a.kind === b.kind ? a.title.localeCompare(b.title) : a.kind === 'dir' ? -1 : 1)
      return conv(root)
    }
    // 统一导航树：root→section→task→(subtask)→dir…→file，层数不限
    function buildTree(view, flat) {
      const bp = view.blueprint
      const numOf = {}
      ;(bp.tasks || []).forEach((t, i) => { numOf[t.id] = i + 1 })
      const tstat = (t) => ({ done: (view.tasks[t.id] || {}).status === 'done' ? 1 : 0, total: 1 })
      const sum = (arr) => arr.reduce((a, x) => ({ done: a.done + (x.stats ? x.stats.done : 0), total: a.total + (x.stats ? x.stats.total : 0) }), { done: 0, total: 0 })
      const withStatus = (n, st, tid) => { n.status = st; n.taskId = tid; (n.children || []).forEach(c => withStatus(c, st, tid)); return n }
      const taskNode = (t) => ({
        kind: 'task', id: t.id, num: numOf[t.id], title: t.title, desc: t.description, acceptance: t.acceptance,
        status: (view.tasks[t.id] || {}).status, stats: tstat(t),
        children: ((t.subtasks && t.subtasks.length)
          ? t.subtasks.map(st => ({ kind: 'subtask', title: st.title || st.id, stats: tstat(t), children: groupFiles(st.scope || t.scope || []) }))
          : groupFiles(t.scope || [])).map(n => withStatus(n, (view.tasks[t.id] || {}).status, t.id)),
      })
      const secNode = (s, si_) => { const ch = (bp.tasks || []).filter(t => t.sectionId === s.id).map(taskNode); return { kind: 'section', id: s.id, num: si_ + 1, title: s.title, desc: s.description, stats: sum(ch), children: ch } }
      const rootCh = flat ? (bp.tasks || []).map(taskNode) : (bp.sections || []).map(secNode).filter(s => s.children.length > 0)
      const root = { kind: 'root', title: bp.project ? bp.project.name : '项目', stats: sum(rootCh), children: rootCh }
      const numberTree = (n) => { (n.children || []).forEach((ch, i) => { if (ch.num == null) ch.num = (n.num != null ? n.num + '.' : '') + (i + 1); numberTree(ch) }) }
      numberTree(root)
      return root
    }
    const nodeColor = (n, view) => {
      if (n.status) return si({ status: n.status }).color
      if (n.stats && n.stats.total) return C.done
      return n.kind === 'file' ? 'var(--dsw-alias-label-secondary)' : 'var(--dsw-alias-brand-primary)'
    }
    const fmtTok = (n) => n >= 1000 ? Math.round(n / 1000) + 'k' : String(n || 0)
    const taskIdsOf = (n) => n.kind === 'task' ? [n.id] : n.taskId ? [n.taskId] : (n.children || []).flatMap(taskIdsOf)
    const TOOL_EST = { edit: 2, write: 2, read: 0.5, grep: 0.5, glob: 0.5, pwsh: 1, bash: 1, plugin_manager: 1, task_claim: 0.5, task_done: 0.5, task_add: 0.5 }
    const actMetric = (id, view) => {
      const a = (view.activity || []).find(x => x.callId === id)
      if (a) { const el = Math.max(0, (a.t1 || Date.now()) - (a.t0 || Date.now())); const em = TOOL_EST[a.tool] || 1; return { elapsedMs: el, remainingMs: a.t1 ? 0 : Math.max(0, em * 60000 - el), tokensUsed: 0, tokensEst: em * 2000 } }
      if (id === 'live' && view.currentAction) { const el = Math.max(0, Date.now() - (view.currentAction.t0 || Date.now())); return { elapsedMs: el, remainingMs: Math.max(0, 60000 - el), tokensUsed: 0, tokensEst: 2000 } }
      return null
    }
    const metricsOf = (n, view) => {
      const ids = taskIdsOf(n)
      const m = view.taskMetrics || {}
      return ids.reduce((a, id) => {
        const x = m[id] || actMetric(id, view) || {}
        const bt = (view.blueprint.tasks || []).find(t => t.id === id)
        const est = x.tokensEst || (bt && bt.estimateMinutes ? bt.estimateMinutes * 2000 : 0)
        return { elapsed: a.elapsed + (x.elapsedMs || 0), remaining: a.remaining + (x.remainingMs || 0), used: a.used + (x.tokensUsed || 0), est: a.est + est }
      }, { elapsed: 0, remaining: 0, used: 0, est: 0 })
    }
    const metricsLine = (n, view) => {
      const m = metricsOf(n, view)
      const allDone = n.stats && n.stats.total && n.stats.done >= n.stats.total
      if (n.kind === 'file') return ''
      if (allDone || n.status === 'done') return `耗 ${m.elapsed ? fmtMs(m.elapsed) : '–'} · ${m.used ? fmtTok(m.used) + ' tok' : (m.est ? '估' + fmtTok(m.est) + ' tok' : '–')}`
      if (n.status === 'running' || (n.stats && n.stats.done > 0 && !allDone)) return `还需 ${fmtMs(m.remaining)} · 已耗 ${fmtMs(m.elapsed)}/${fmtTok(m.used)}tok${m.est ? ' · 估' + fmtTok(m.est) + 'tok' : ''}`
      return `预估 ${fmtMs(m.remaining)}${m.est ? ' · 估' + fmtTok(m.est) + ' tok' : ''}`
    }
    const FolderIcon = () => h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', 'aria-hidden': true }, h('path', { d: 'M2 4a1 1 0 0 1 1-1h3.2l1.3 1.4H13a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z', fill: 'none', stroke: 'var(--dsw-alias-label-secondary)', strokeWidth: 1.2 }))
    const FileIcon = () => h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', 'aria-hidden': true }, h('path', { d: 'M4 2h5l3 3v9H4z', fill: 'none', stroke: 'var(--dsw-alias-label-secondary)', strokeWidth: 1.2 }), h('path', { d: 'M9 2v3h3', fill: 'none', stroke: 'var(--dsw-alias-label-secondary)', strokeWidth: 1.2 }))
    const GroupIcon = () => h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', 'aria-hidden': true }, h('rect', { x: 2, y: 2, width: 5, height: 5, rx: 1, fill: 'none', stroke: 'var(--dsw-alias-brand-primary)', strokeWidth: 1.2 }), h('rect', { x: 9, y: 2, width: 5, height: 5, rx: 1, fill: 'none', stroke: 'var(--dsw-alias-brand-primary)', strokeWidth: 1.2 }), h('rect', { x: 2, y: 9, width: 5, height: 5, rx: 1, fill: 'none', stroke: 'var(--dsw-alias-brand-primary)', strokeWidth: 1.2 }), h('rect', { x: 9, y: 9, width: 5, height: 5, rx: 1, fill: 'none', stroke: 'var(--dsw-alias-brand-primary)', strokeWidth: 1.2 }))
    const iconOf = (ch) => ch.kind === 'file' ? h(FileIcon) : ch.kind === 'group' ? h(GroupIcon) : h(FolderIcon)
    const TECH_CSS = `
.pb-page{position:relative;background:radial-gradient(1100px 380px at 50% -10%, color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent), transparent), var(--dsw-alias-bg-base);}
.pb-page::before{content:'';position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg, transparent 0 2px, color-mix(in srgb, var(--dsw-alias-label-primary) 2%, transparent) 2px 3px);}
.pb-hud{font-family:ui-monospace,monospace;letter-spacing:.5px;}
.pb-card{transition:box-shadow .2s,border-color .2s,transform .2s;box-shadow:0 0 0 1px color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent),0 2px 10px rgba(0,0,0,.35);}
.pb-card:hover{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary),0 0 16px color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent);transform:translateY(-1px);}
.pb-led{animation:pb-pulse 1.2s ease-in-out infinite;}
@keyframes pb-pulse{0%,100%{opacity:1;}50%{opacity:.45;}}
.pb-run{background-image:linear-gradient(45deg, color-mix(in srgb, var(--dsw-alias-bg-base) 30%, transparent) 25%, transparent 25%, transparent 50%, color-mix(in srgb, var(--dsw-alias-bg-base) 30%, transparent) 50%, color-mix(in srgb, var(--dsw-alias-bg-base) 30%, transparent) 75%, transparent 75%);background-size:12px 12px;animation:pb-stripes .8s linear infinite;}
@keyframes pb-stripes{to{background-position:12px 0;}}
.pb-ring{filter:drop-shadow(0 0 6px color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent));}
.pb-bento{transition:transform .15s ease, box-shadow .15s ease, border-color .15s ease;}
.pb-bento:hover{transform:translateY(-1px); box-shadow:0 4px 16px rgba(0,0,0,.28); border-color:var(--dsw-alias-brand-primary);}
.pb-zero-chip{transition:border-color .15s ease, color .15s ease;}
.pb-zero-chip:hover{border-color:var(--dsw-alias-label-secondary); color:var(--dsw-alias-label-primary);}
.pb-starmap .pb-star-glow{transition:opacity .25s ease;}
.pb-starmap{box-shadow:inset 0 0 90px rgba(0,0,0,.5), 0 0 28px rgba(74,95,220,.08);}
.pb-starmap .pb-star:hover .pb-star-glow{opacity:.96 !important;}
.pb-starmap .pb-star:hover .pb-star-label{fill:#fff !important;}
.pb-starmap text{user-select:none;}
.pb-star-orbit{transform-box:fill-box;transform-origin:center;animation:pb-star-orbit 14s linear infinite;}
@keyframes pb-star-orbit{to{transform:rotate(360deg);}}
.pb-twinkle{animation:pb-twinkle 3.8s ease-in-out infinite;}
@keyframes pb-twinkle{0%,100%{opacity:.22;}50%{opacity:.95;}}
@media (prefers-reduced-motion: reduce){.pb-twinkle,.pb-star-orbit{animation:none !important;}}
`
    const TechStyle = () => h('style', null, TECH_CSS)

    const inline = (text, keyBase) => {
      const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean)
      return parts.map((p, i) => {
        if (/^\*\*[^*]+\*\*$/.test(p)) return h('strong', { key: keyBase + '-' + i, style: { color: 'var(--dsw-alias-label-primary)', fontWeight: 700 } }, p.slice(2, -2))
        if (/^`[^`]+`$/.test(p)) return h('code', { key: keyBase + '-' + i, style: { fontFamily: 'ui-monospace,monospace', fontSize: '11px', background: 'var(--dsw-alias-bg-layer-2)', borderRadius: '4px', padding: '0 4px' } }, p.slice(1, -1))
        return h('span', { key: keyBase + '-' + i }, p)
      })
    }
    function Markdown({ text, bare }) {
      const lines = (text || '').split('\n')
      const out = []
      let inCode = false, buf = [], tbuf = [], key = 0
      const flush = () => { if (buf.length) { out.push(h('pre', { key: key++, style: { ...T.code, margin: '6px 0' } }, buf.join('\n'))); buf = [] } }
      const flushT = () => {
        if (!tbuf.length) return
        const rows = tbuf.map(l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim())).filter(r => !r.every(c => /^:?-{2,}:?$/.test(c)))
        tbuf = []
        if (!rows.length) return
        const n = Math.max(...rows.map(r => r.length))
        out.push(h('div', { key: key++, style: { display: 'grid', gridTemplateColumns: `repeat(${n},1fr)`, gap: '1px', background: 'var(--dsw-alias-border-l1)', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: '6px', overflow: 'hidden', margin: '6px 0' } },
          rows.flatMap((r, ri) => Array.from({ length: n }, (_, ci) => h('div', { key: ri + '-' + ci, style: { background: ri === 0 ? 'var(--dsw-alias-bg-layer-2)' : 'var(--dsw-alias-bg-layer-1)', padding: '4px 8px', fontSize: '11px', fontWeight: ri === 0 ? 700 : 400, color: 'var(--dsw-alias-label-primary)' } }, inline(r[ci] || '', 't' + key + ri + ci))))))
      }
      for (const ln of lines) {
        if (ln.startsWith('```')) { flushT(); if (inCode) { flush(); inCode = false } else inCode = true; continue }
        if (inCode) { buf.push(ln); continue }
        if (/^\s*\|/.test(ln)) { tbuf.push(ln); continue }
        flushT()
        const mH = ln.match(/^(#{1,6})\s+(.*)/)
        if (mH) { const l = mH[1].length; out.push(h('div', { key: key++, style: { fontSize: l === 1 ? '18px' : l === 2 ? '15px' : '13px', fontWeight: 700, color: 'var(--dsw-alias-label-primary)', margin: '12px 0 6px' } }, inline(mH[2], 'h' + key))); continue }
        if (/^\s*(-{3,}|\*{3,})\s*$/.test(ln)) { out.push(h('hr', { key: key++, style: { border: 'none', borderTop: '1px solid var(--dsw-alias-border-l2)', margin: '10px 0' } })); continue }
        if (/^\s*>\s?/.test(ln)) { out.push(h('div', { key: key++, style: { borderLeft: '3px solid var(--dsw-alias-border-l2)', paddingLeft: '10px', margin: '4px 0', color: 'var(--dsw-alias-label-secondary)', fontSize: '12px', lineHeight: 1.7 } }, inline(ln.replace(/^\s*>\s?/, ''), 'q' + key))); continue }
        if (/^\s*[-*]\s+/.test(ln)) { out.push(h('div', { key: key++, style: { fontSize: '12px', color: 'var(--dsw-alias-label-primary)', paddingLeft: '14px', margin: '2px 0', lineHeight: 1.7 } }, '• ', inline(ln.replace(/^\s*[-*]\s+/, ''), 'b' + key))); continue }
        if (/^\s*\d+\.\s+/.test(ln)) { out.push(h('div', { key: key++, style: { fontSize: '12px', color: 'var(--dsw-alias-label-primary)', paddingLeft: '14px', margin: '2px 0', lineHeight: 1.7 } }, inline(ln, 'n' + key))); continue }
        if (ln.trim() === '') { out.push(h('div', { key: key++, style: { height: '6px' } })); continue }
        out.push(h('div', { key: key++, style: { fontSize: '12px', color: 'var(--dsw-alias-label-primary)', margin: '2px 0', lineHeight: 1.7 } }, inline(ln, 'p' + key)))
      }
      flushT()
      flush()
      return h('div', { style: bare ? { display: 'flex', flexDirection: 'column' } : { maxHeight: '60vh', overflowY: 'auto', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: '8px', padding: '12px', background: 'var(--dsw-alias-bg-layer-1)' } }, out)
    }

    const collectPaths = (n) => n.kind === 'file' ? [n.path] : (n.children || []).flatMap(collectPaths)
    function Proposals({ view }) {
      const [list, setList] = useState([])
      const [msg, setMsg] = useState(null)
      const load = () => api(view, 'proposals', {}).then(d => setList((d.proposals || []).filter(p => p.status === 'pending'))).catch(() => setList([]))
      useEffect(() => { load() }, [])
      const act = (id, action) => fetch('/project-board/api/proposals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ root: view.cwd, id, action }) })
        .then(r => r.json().catch(() => ({})).then(j => ({ status: r.status, j })))
        .then(({ status, j }) => {
          if (action === 'approve' && status >= 400) { setMsg((j && (j.message || j.error)) || '批准失败'); return }
          location.reload()
        })
        .catch(() => setMsg('操作失败'))
      if (!list.length) return null
      return h('div', { style: { ...T.note, marginBottom: '10px', color: C.warn } },
        msg ? h('div', { style: { color: C.blocked, marginBottom: '6px' } }, msg) : null,
        list.map(p => {
          const d = p.diff || { counts: {}, addedTasks: [], changedTasks: [], addedSections: [] }
          const c = d.counts || {}
          return h('div', { key: p.id, style: { marginBottom: '8px' } },
            h('div', { style: { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' } },
              h('span', { style: { flex: 1, minWidth: '220px' } }, `结构变更提案（${p.tasks} 任务${p.source ? ' · ' + p.source : ''}）待人工批准`),
              p.conflicts ? h('span', { style: { color: C.blocked, fontSize: '11px' } }, '⚠ 蓝图在提案后已变化，请重新同步生成提案') : null,
              h('button', { style: { ...T.back, marginBottom: 0 }, onClick: () => act(p.id, 'approve'), disabled: !!p.conflicts }, '批准'),
              h('button', { style: { ...T.back, marginBottom: 0 }, onClick: () => act(p.id, 'reject') }, '拒绝'),
            ),
            h('div', { style: { ...T.sub, fontSize: '11px', marginTop: '2px' } }, `差异：新增任务 +${c.tasksAdded || 0} · 修改任务 ~${c.tasksChanged || 0} · 删除任务 -${c.tasksRemoved || 0} · 新增板块 +${c.sectionsAdded || 0}`),
            (d.addedTasks.length || d.changedTasks.length) ? h('details', { style: { marginTop: '2px' } },
              h('summary', { style: { cursor: 'pointer', fontSize: '11px' } }, '查看差异明细'),
              d.addedTasks.length ? h('div', { style: { fontSize: '11px', marginTop: '2px' } }, '新增：' + d.addedTasks.slice(0, 20).map(t => `${t.title}（${t.status}）`).join('；') + (d.addedTasks.length > 20 ? ` …共 ${d.addedTasks.length}` : '')) : null,
              d.addedSections.length ? h('div', { style: { fontSize: '11px' } }, '新增板块：' + d.addedSections.map(s => s.title).join('、')) : null,
              d.changedTasks.length ? h('div', { style: { fontSize: '11px' } }, '修改：' + d.changedTasks.slice(0, 20).map(t => `${t.title}（${t.fields.join('/')}）`).join('；') + (d.changedTasks.length > 20 ? ` …共 ${d.changedTasks.length}` : '')) : null,
              d.removedTasks && d.removedTasks.length ? h('div', { style: { fontSize: '11px' } }, '删除：' + d.removedTasks.map(t => t.title).join('、')) : null,
            ) : null
          )
        })
      )
    }
    function ChatPanel({ view }) {
      const msgs = view.messages || []
      return h('div', { style: { width: '380px', flex: 'none', display: 'flex', flexDirection: 'column', border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '12px', background: 'var(--dsw-alias-bg-layer-1)', minHeight: 0 } },
        h('div', { style: { padding: '10px', borderBottom: '1px solid var(--dsw-alias-border-l1)', display: 'flex', alignItems: 'center', gap: '8px' } }, h('span', { style: T.greet }, '💬 对话'), h('span', { style: { ...T.sub, marginLeft: 'auto' } }, '实时·放大')),
        h('div', { style: { flex: 1, overflowY: 'auto', padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px' } },
          msgs.length ? msgs.map((m, i) => h('div', { key: i },
            h('div', { style: { ...T.sub, fontSize: '10px' } }, m.role === 'user' ? '你' : 'AI'),
            h('div', { style: { fontSize: '12px', color: m.role === 'user' ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-primary)', lineHeight: 1.6, whiteSpace: 'pre-wrap' } }, m.text),
          )) : h('div', { style: T.sub }, '（暂无消息）'),
          view.currentAction ? h('div', { style: T.note }, '⠋ ' + view.currentAction.tool + (view.currentAction.target ? ' ' + view.currentAction.target : '')) : null,
        ),
        h('div', { style: { padding: '8px', borderTop: '1px solid var(--dsw-alias-border-l1)', fontSize: '10px', color: 'var(--dsw-alias-label-secondary)' } }, '用下方主输入框发送（文字/语音）'),
      )
    }
    const timeline = (view) => [
      ...(view.messages || []).map(m => ({ at: m.at, role: m.role, text: m.text })),
      ...(view.activity || []).map(a => ({ at: a.t1 || a.t0, role: 'tool', text: a.tool + (a.target ? ' ' + a.target : ''), tool: a.tool, path: a.target, plus: a.plus, minus: a.minus })),
    ].sort((a, b) => (a.at || 0) - (b.at || 0)).slice(-50)
    const flow = (view) => {
      const out = []; let run = null
      for (const m of timeline(view)) {
        if (m.role === 'tool' && /^(edit|write)/.test(m.tool || '')) {
          if (!run) { run = { type: 'edit', files: [], plus: 0, minus: 0 }; out.push(run) }
          run.files.push({ path: m.path, plus: m.plus, minus: m.minus })
          run.plus += m.plus || 0; run.minus += m.minus || 0
        } else { run = null; out.push(m) }
      }
      return out
    }
    const criticalSet = (view) => {
      const ts = view.blueprint.tasks || []; const byId = {}; ts.forEach(t => byId[t.id] = t)
      const memo = {}; const depth = (id) => { if (memo[id] != null) return memo[id]; const t = byId[id]; if (!t) return 0; const d = 1 + Math.max(0, ...(t.dependsOn || []).map(depth)); memo[id] = d; return d }
      let end = null, max = 0; ts.forEach(t => { const d = depth(t.id); if (d > max) { max = d; end = t.id } })
      const set = new Set(); let cur = end
      while (cur) { set.add(cur); const t = byId[cur]; cur = (t.dependsOn || []).slice().sort((a, b) => depth(b) - depth(a))[0] }
      return set
    }
    const burn = (view) => {
      const doneTs = Object.values(view.tasks).filter(t => t.endedAt).sort((a, b) => a.endedAt - b.endedAt)
      const total = (view.blueprint.tasks || []).length
      const pts = []; let done = 0
      const start = doneTs.length ? doneTs[0].endedAt : Date.now()
      pts.push([start, total]); doneTs.forEach(t => { done++; pts.push([t.endedAt, total - done]) }); pts.push([Date.now(), total - done])
      return { pts, total }
    }
    function Spark({ pts, total }) {
      if (!pts.length || !total) return null
      const t0 = pts[0][0], t1 = pts[pts.length - 1][0] || t0 + 1
      const W = 220, H = 48
      const xy = pts.map(([t, v]) => [((t - t0) / (t1 - t0 || 1)) * W, H - (v / total) * H])
      const d = xy.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ')
      return h('svg', { width: W, height: H, style: { display: 'block' } },
        h('path', { d, fill: 'none', stroke: 'var(--dsw-alias-brand-primary)', strokeWidth: 2 }),
        h('line', { x1: 0, y1: H, x2: W, y2: H, stroke: 'var(--dsw-alias-border-l2)', strokeWidth: 1 }),
      )
    }
    function VoiceBar({ view }) {
      const [auto, setAuto] = useState(false)
      const lastRef = useRef(null)
      useEffect(() => {
        if (!auto) return
        const msgs = view.messages || []
        const last = [...msgs].reverse().find(m => m.role === 'assistant')
        if (last && last.at !== lastRef.current) {
          lastRef.current = last.at
          try { const u = new SpeechSynthesisUtterance(last.text.slice(0, 500)); u.lang = 'zh-CN'; speechSynthesis.speak(u) } catch {}
        }
      }, [view.messages, auto])
      const mic = () => {
        const R = window.SpeechRecognition || window.webkitSpeechRecognition
        if (!R) return
        const r = new R(); r.lang = 'zh-CN'
        r.onresult = (e) => {
          const t = e.results[0][0].transcript
          const ed = document.querySelector('[data-composer-input]')
          if (ed) { ed.focus(); document.execCommand('insertText', false, t); const card = ed.closest('[data-composer-card]'); const btn = (card && card.querySelector('button[type="submit"]')) || (card && [...card.querySelectorAll('button')].pop()); if (btn) btn.click() }
        }
        r.start()
      }
      return h('div', { style: { display: 'flex', gap: '6px' } },
        h('button', { style: T.back, onClick: mic, title: '语音输入' }, '🎤'),
        h('button', { style: { ...T.back, color: auto ? C.done : undefined }, onClick: () => setAuto(!auto) }, auto ? '🔊 播报开' : '🔇 播报关'),
      )
    }
    function Flow({ view }) {
      const ts = view.blueprint.tasks || []
      const byId = {}; ts.forEach(t => byId[t.id] = t)
      const depth = {}; const dep = id => { if (depth[id] != null) return depth[id]; const t = byId[id]; if (!t) return 0; const d = 1 + Math.max(0, ...(t.dependsOn || []).map(dep)); depth[id] = d; return d }
      ts.forEach(t => dep(t.id))
      const levels = {}; ts.forEach(t => { (levels[depth[t.id]] = levels[depth[t.id]] || []).push(t) })
      const NW = 150, NH = 34, GX = 40, GY = 14
      const pos = {}; let maxW = 0, maxH = 0
      Object.keys(levels).sort((a, b) => a - b).forEach(L => { levels[L].forEach((t, i) => { pos[t.id] = { x: L * (NW + GX), y: i * (NH + GY) }; maxW = Math.max(maxW, (L + 1) * (NW + GX)); maxH = Math.max(maxH, (i + 1) * (NH + GY)) }) })
      const H = maxH
      const color = t => { const st = (view.tasks[t.id] || {}).status; return st === 'done' ? C.done : st === 'running' ? C.running : st === 'blocked' ? C.blocked : 'var(--dsw-alias-border-l2)' }
      return h('div', { style: { overflow: 'auto', maxHeight: '260px', marginTop: '4px' } },
        h('svg', { width: maxW + 20, height: H + 10 },
          h('defs', null, h('marker', { id: 'pbarr', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto' }, h('path', { d: 'M0,0L10,5L0,10z', fill: 'var(--dsw-alias-label-secondary)' }))),
          ts.flatMap(t => (t.dependsOn || []).map(d => { const a = pos[d], b = pos[t.id]; if (!a || !b) return null; return h('path', { key: d + t.id, d: `M${a.x + NW},${a.y + NH / 2} L${b.x},${b.y + NH / 2}`, stroke: 'var(--dsw-alias-label-secondary)', fill: 'none', markerEnd: 'url(#pbarr)' }) })),
          ts.map(t => { const p = pos[t.id]; return h('g', { key: t.id }, h('rect', { x: p.x, y: p.y, width: NW, height: NH, rx: 6, fill: 'var(--dsw-alias-bg-layer-2)', stroke: color(t) }), h('text', { x: p.x + 8, y: p.y + 21, fontSize: 10, fill: 'var(--dsw-alias-label-primary)' }, (t.title || t.id).slice(0, 12))) }),
        ))
    }
    function Guide({ view, node }) {
      const [intro, setIntro] = useState(null)
      const [qa, setQa] = useState([])
      const [q, setQ] = useState('')
      const [busy, setBusy] = useState(false)
      const paths = collectPaths(node).slice(0, 6)
      useEffect(() => {
        fetch('/project-board/api/focus', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ root: view.cwd, node: { kind: node.kind, id: node.id, title: node.title, path: node.path, paths } }) }).catch(() => {})
        const t = node.kind === 'task' || node.kind === 'subtask' ? `${node.title}：${node.desc || node.acceptance || ''}` : node.kind === 'file' ? `文件 ${node.path}（属当前任务 scope）` : `${node.title} · ${(node.children || []).length} 项`
        setIntro(t + (node.status === 'done' ? '（已完成）' : node.status === 'running' ? '（进行中）' : ''))
        setQa([])
      }, [node.id, node.path])
      const ask = (text) => {
        const question = (text || q).trim(); if (!question || busy) return
        setBusy(true); setQa(a => [...a, { q: question, a: null }]); setQ('')
        fetch('/project-board/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ root: view.cwd, paths, question, title: node.title }) })
          .then(r => r.json()).then(j => { const ans = j.answer || j.text || j.reply || '（无回答）'; setQa(a => { const c = [...a]; c[c.length - 1] = { q: question, a: ans }; return c }) })
          .catch(() => { setQa(a => { const c = [...a]; c[c.length - 1] = { q: question, a: '（导游离线，稍后再试）' }; return c }) })
          .finally(() => setBusy(false))
      }
      const mic = () => { const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) return; const r = new R(); r.lang = 'zh-CN'; r.onresult = e => ask(e.results[0][0].transcript); r.start() }
      return h('div', { style: { ...T.card, marginTop: '8px' } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' } },
          h('h3', { style: T.h }, '🧭 导游'),
          h('span', { style: { ...T.sub, fontSize: '10px' } }, '上下文：' + (node.title || '')),
        ),
        h('div', { style: { fontSize: '12px', color: 'var(--dsw-alias-label-primary)', lineHeight: 1.7, whiteSpace: 'pre-wrap' } }, intro == null ? '…' : intro),
        qa.length ? h('div', { style: { marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '200px', overflowY: 'auto' } }, qa.map((m, i) => h('div', { key: i },
          h('div', { style: { ...T.sub, fontSize: '11px', color: 'var(--dsw-alias-brand-primary)' } }, '你：' + m.q),
          h('div', { style: { fontSize: '12px', color: 'var(--dsw-alias-label-primary)', lineHeight: 1.6, whiteSpace: 'pre-wrap' } }, m.a == null ? '🧭 思考中…' : m.a),
        ))) : null,
        h('div', { style: { display: 'flex', gap: '6px', marginTop: '8px' } },
          h('input', { value: q, placeholder: '问导游：关于当前节点…', onChange: e => setQ(e.target.value), onKeyDown: e => { if (e.key === 'Enter') ask() }, style: { flex: 1, padding: '6px 8px', borderRadius: '8px', border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)', fontSize: '12px' } }),
          h('button', { style: T.back, onClick: () => ask(), disabled: busy }, '问'),
          h('button', { style: T.back, onClick: mic, title: '语音问' }, '🎤'),
        ),
      )
    }

    function DialogBox({ view, node, isRoot, onOpen, inGrid }) {
      const [now, setNow] = useState(Date.now())
      useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(iv) }, [])
      const mirrorRef = useRef(null)
      useLayoutEffect(() => { const el = mirrorRef.current; if (el) el.scrollTop = el.scrollHeight }, [view.messages, view.activity, now])
      useEffect(() => {
        fetch('/project-board/api/focus', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ root: view.cwd, node: { kind: node.kind, id: node.id, title: node.title, path: node.path, paths: collectPaths(node).slice(0, 6) } }) }).catch(() => {})
      }, [node.id, node.path])
      return h('div', { style: { ...(inGrid ? { gridColumn: 'span 2', gridRow: 'span 4' } : { gridColumn: 'span 2', gridRow: 'span 4' }), border: '1px solid var(--dsw-alias-brand-primary)', borderRadius: '12px', background: 'var(--dsw-alias-bg-layer-1)', padding: '10px', display: 'flex', flexDirection: 'column', minHeight: 0, boxShadow: '0 0 0 1px color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent)' } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' } }, h(Ring, { pct: blendedPct(view), color: (view.counts || {}).running > 0 ? C.running : C.done }), h('span', { style: T.greet }, '💬 对话'), h('span', { style: { ...T.sub, marginLeft: 'auto' } }, isRoot ? '实时·可输入' : '锁定：' + (node.title || '当前项目')), h(VoiceBar, { view })),
        h('div', { ref: mirrorRef, style: { flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' } },
          flow(view).map((m, i) => m.type === 'edit'
            ? h('div', { key: i, style: { ...T.card, padding: '8px' } },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
                h('span', { style: { ...T.tileNum, position: 'static', width: '22px', height: '22px', background: 'var(--dsw-alias-brand-primary)', color: '#fff', border: 'none' } }, '</>'),
                h('span', { style: { fontSize: '12px', fontWeight: 600, color: 'var(--dsw-alias-label-primary)' } }, `已编辑${m.files.length}个文件`),
                h('span', { style: { fontSize: '11px', color: C.done } }, '+' + m.plus),
                h('span', { style: { fontSize: '11px', color: C.blocked } }, '-' + m.minus),
              ),
              h('div', { style: { marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' } }, m.files.map((f, j) => h('div', { key: j, style: { display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '11px', color: 'var(--dsw-alias-label-secondary)', cursor: 'pointer' }, onClick: () => onOpen({ kind: 'file', path: f.path, title: (f.path || '').split('/').pop() }) },
                h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--dsw-alias-brand-primary)' } }, f.path),
                h('span', { style: { whiteSpace: 'nowrap' } }, h('span', { style: { color: C.done } }, '+' + (f.plus || 0)), ' ', h('span', { style: { color: C.blocked } }, '-' + (f.minus || 0))),
              ))),
            )
            : m.role === 'tool'
              ? h('div', { key: i, style: { ...T.card, padding: '6px 8px' } }, h('div', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } }, m.text))
              : h('div', { key: i },
                h('div', { style: { ...T.sub, fontSize: '10px' } }, m.role === 'user' ? '你' : 'AI'),
                h(Markdown, { text: m.text, bare: true }),
              )),
        ),
        h('div', { id: 'pb-composer-slot', style: { marginTop: '6px' } }),
      )
    }
    function CodeView({ view, node, onBack }) {
      const [code, setCode] = useState(null)
      useEffect(() => { setCode(null); api(view, 'file', { path: node.path }).then(setCode).catch(() => setCode({ error: 'read' })) }, [node.path])
      const isMd = /\.md$/.test(node.path || '')
      return h('div', { style: T.wrap },
        h('button', { style: T.back, onClick: onBack }, '← 返回'),
        h('div', { style: { ...T.greet, marginBottom: '6px' } }, '📄 ' + node.title),
        h('div', { style: { ...T.sub, marginBottom: '8px' } }, node.path),
        h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gridAutoRows: 'clamp(80px, 10vh, 110px)', gap: '12px', marginBottom: '14px' } },
          h(DialogBox, { view, node, isRoot: false, onOpen: () => {}, inGrid: true }),
          h('div', { style: { gridColumn: 'span 2', gridRow: 'span 4', ...T.card, display: 'flex', flexDirection: 'column', minHeight: 0 } },
            h('h3', { style: T.h }, '当前文件'),
            h('div', { style: { ...T.sub, fontSize: '11px', wordBreak: 'break-all' } }, node.path),
          ),
        ),
        code == null ? h('div', { style: T.sub }, '加载中…') : code.binary ? h('div', { style: T.note }, '二进制，请在编辑器打开') : code.truncated ? h('div', { style: T.note }, '过大（>256KB）') : isMd ? h(Markdown, { text: code.content || '' }) : h('pre', { style: { ...T.code, maxHeight: '60vh' } }, code.content || code.error || ''),

      )
    }

    /* ================= 项目图谱（Graphify 只读接入，替换原「小工具」板块） ================= */
    const pgWhen = (ts) => { if (!ts) return '—'; try { return new Date(ts).toLocaleString() } catch { return String(ts) } }
    const pgShort = (s, n) => { const t = String(s || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t }
    const pgHit = (text, term) => !term || String(text || '').toLowerCase().includes(term)

    /** 板块总览：按代码节点规模排布的 Bento 模块地图（无代码板块收进底部标签栏，避免散落小虚线圆） */
    function OverviewBento({ nodes, sel, onSel, links }) {
      const nonEmpty = nodes.filter(n => n.size > 0).slice().sort((a, b) => b.size - a.size)
      const zeros = nodes.filter(n => !n.size)
      const total = nonEmpty.reduce((a, n) => a + n.size, 0) || 1
      const n = nonEmpty.length
      const labelOf = new Map(nodes.map(x => [x.id, x.label]))
      const spans = nonEmpty.map((_, i) => {
        if (i === 0) {
          if (n === 1) return { col: 12, row: 2 }
          if (n === 2) return { col: 7, row: 2 }
          return { col: 6, row: 2 }
        }
        const k = n - 1
        if (k === 1) return { col: 5, row: 2 }
        if (k === 2) return { col: 6, row: 1 }
        if (k === 3) return i === 1 ? { col: 6, row: 1 } : { col: 3, row: 1 }
        return { col: 3, row: 1 }
      })
      const tile = (nd, i) => {
        const sp = spans[i] || { col: 3, row: 1 }
        const big = sp.row === 2
        const pct = Math.round((nd.size / total) * 100)
        const isSel = sel === nd.id
        const accent = nd.other ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-brand-primary)'
        return h('div', {
          key: nd.id, className: 'pb-bento', title: `${nd.label} · ${nd.size} 代码节点 · ${nd.files} 文件`,
          onClick: () => onSel(sel === nd.id ? null : nd.id),
          style: {
            gridColumn: `span ${sp.col}`, gridRow: `span ${sp.row}`, minWidth: 0, position: 'relative', overflow: 'hidden', cursor: 'pointer',
            display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
            padding: big ? '12px 14px' : '8px 10px', borderRadius: '12px',
            border: isSel ? `1px solid ${accent}` : '1px solid var(--dsw-alias-border-l1)',
            background: `linear-gradient(135deg, color-mix(in srgb, ${accent} ${big ? 14 : 9}%, var(--dsw-alias-bg-layer-1)) 0%, var(--dsw-alias-bg-layer-1) 62%)`,
            boxShadow: isSel ? `0 0 0 1px ${accent}` : undefined,
          },
        },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 } },
            h('span', { style: { width: '4px', height: big ? '15px' : '12px', borderRadius: '2px', background: accent, flexShrink: 0 } }),
            h('span', { title: nd.label, style: { fontSize: big ? '14px' : '12px', fontWeight: 600, color: 'var(--dsw-alias-label-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 } }, nd.label),
          ),
          h('div', { style: { display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '4px' } },
            h('span', { style: { fontSize: big ? '34px' : '22px', lineHeight: 1, fontWeight: 700, color: 'var(--dsw-alias-label-primary)', fontVariantNumeric: 'tabular-nums' } }, nd.size),
            h('span', { style: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)' } }, '代码节点'),
            h('span', { style: { marginLeft: 'auto', fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', whiteSpace: 'nowrap' } }, `${nd.files} 文件${big ? ' · 占比 ' + pct + '%' : ''}`),
          ),
          (nd.modules && nd.modules.length) ? h('div', { style: { display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '4px', minWidth: 0 } },
            nd.modules.slice(0, 3).map(m => big
              ? h('span', { key: m.id, style: { fontSize: '9px', padding: '1px 6px', borderRadius: '999px', background: 'var(--dsw-alias-bg-layer-2)', color: 'var(--dsw-alias-label-secondary)', border: '1px solid var(--dsw-alias-border-l1)', whiteSpace: 'nowrap' } }, `${m.id} ${m.title}`)
              : h('span', { key: m.id, title: `${m.id} ${m.title}`, style: { fontSize: '9px', color: 'var(--dsw-alias-label-secondary)', whiteSpace: 'nowrap' } }, m.id))
          ) : null,
          h('div', { style: { height: '3px', borderRadius: '2px', background: 'var(--dsw-alias-bg-layer-2)', overflow: 'hidden', marginTop: '4px' } },
            h('div', { style: { height: '100%', width: Math.max(4, pct) + '%', background: accent, opacity: 0.75 } })
          ),
        )
      }
      return h('div', { style: { border: '1px solid var(--dsw-alias-border-l1)', borderRadius: '10px', background: 'var(--dsw-alias-bg-layer-2)', padding: '10px', boxSizing: 'border-box' } },
        nonEmpty.length
          ? h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gridAutoRows: '100px', gap: '8px' } }, nonEmpty.map(tile))
          : h('div', { style: { ...T.note, marginBottom: zeros.length ? '8px' : 0 } }, '当前蓝图板块尚无代码节点（可点「更新图谱」重建，或查看下方无代码板块）。'),
        (links && links.length) ? h('div', { style: { marginTop: '6px', fontSize: '10px', color: 'var(--dsw-alias-label-secondary)' } }, `跨板块依赖 ${links.length} 组：` + links.slice(0, 6).map(l => `${pgShort(labelOf.get(l.source) || l.source, 10)} → ${pgShort(labelOf.get(l.target) || l.target, 10)} ×${l.count}`).join(' · ')) : null,
        zeros.length ? h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', marginTop: '6px' } },
          h('span', { style: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)' } }, '暂无代码节点：'),
          zeros.map(z => h('button', { key: z.id, className: 'pb-zero-chip', onClick: () => onSel(sel === z.id ? null : z.id), title: '该板块当前没有代码节点（仅有文档/规划任务或尚未实现）', style: { cursor: 'pointer', padding: '2px 8px', fontSize: '10px', borderRadius: '999px', border: sel === z.id ? '1px solid var(--dsw-alias-state-warn-primary)' : '1px dashed var(--dsw-alias-border-l2)', background: sel === z.id ? 'var(--dsw-alias-bg-layer-1)' : 'transparent', color: 'var(--dsw-alias-label-secondary)' } }, z.label + ((z.modules && z.modules.length) ? ' · ' + z.modules.map(m => m.id).join('/') : '')))
        ) : null,
      )
    }

    // ── 文件星图：把文件依赖画成一片深空星座 ──────────────────────────
    const PB_STAR_W = 1200, PB_STAR_H = 520
    const PB_STAR_PALETTE = ['#7da2ff', '#ffcc77', '#67e8f0', '#c79bff', '#ff93b9', '#9be6ad', '#ffa574', '#8ee7e2']
    const PB_STAR_HUB_SLOTS = [[0.44, 0.51], [0.15, 0.30], [0.85, 0.30], [0.72, 0.80], [0.93, 0.70], [0.29, 0.82], [0.80, 0.10], [0.20, 0.10]]
    const PB_STAR_CACHE = new Map()
    const pbStarHash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }
    const pbStarRng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
    const pbStarGroup = (n) => { const parts = String((n && (n.path || n.label)) || '').split('/'); return parts.length > 1 ? parts[0] : '(root)' }
    const pbStarGroupLabel = (g) => g === '(root)' ? '根目录' : g
    const PB_STAR_DUST = (() => {
      const r = pbStarRng(424242)
      return Array.from({ length: 125 }, (_, i) => ({ x: r() * PB_STAR_W, y: r() * PB_STAR_H, r: 0.35 + Math.pow(r(), 2.4) * 1.3, o: 0.18 + r() * 0.62, tw: 2.8 + r() * 4.6, d: r() * 6, big: i % 17 === 0 }))
    })()
    const PB_STAR_BAND = (() => {
      const r = pbStarRng(8128)
      return Array.from({ length: 80 }, () => {
        const t = (r() * 2 - 1) * 560, s = (r() + r() + r() - 1.5) * 125
        return { x: 600 + t, y: 260 + s + t * 0.12, r: 0.35 + Math.pow(r(), 2) * 0.85, o: 0.05 + r() * 0.20 }
      })
    })()

    /** 确定性力导向星图布局（结果缓存；同一数据始终得到同一片星空） */
    function pbStarLayout(nodes, links) {
      const rawKey = nodes.map(n => n.id).join('|') + '##' + links.map(l => `${l.source}>${l.target}:${l.count || 1}`).join('|')
      const key = pbStarHash(rawKey).toString(36) + '-' + nodes.length
      const hit = PB_STAR_CACHE.get(key)
      if (hit) return hit
      const degree = new Map(nodes.map(n => [n.id, 0]))
      for (const l of links) {
        if (degree.has(l.source)) degree.set(l.source, degree.get(l.source) + 1)
        if (degree.has(l.target)) degree.set(l.target, degree.get(l.target) + 1)
      }
      const byId = new Map(nodes.map(n => [n.id, n]))
      const groups = new Map()
      for (const n of nodes) { const g = pbStarGroup(n); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(n) }
      const groupStats = [...groups.keys()].map(g => ({
        g, count: groups.get(g).length,
        weight: links.reduce((a, l) => a + (((byId.get(l.source) && pbStarGroup(byId.get(l.source)) === g) ? 1 : 0) + ((byId.get(l.target) && pbStarGroup(byId.get(l.target)) === g) ? 1 : 0)) * (l.count || 1), 0),
      })).sort((a, b) => b.weight - a.weight || b.count - a.count)
      const groupIndex = new Map(groupStats.map((s, i) => [s.g, i]))
      const groupColor = new Map(groupStats.map((s, i) => [s.g, PB_STAR_PALETTE[i % PB_STAR_PALETTE.length]]))
      const hubOf = new Map(groupStats.map((s, i) => {
        if (i < PB_STAR_HUB_SLOTS.length) return [s.g, { x: PB_STAR_HUB_SLOTS[i][0] * PB_STAR_W, y: PB_STAR_HUB_SLOTS[i][1] * PB_STAR_H }]
        const a = i * 2.3999
        return [s.g, { x: PB_STAR_W * (0.5 + 0.36 * Math.cos(a)), y: PB_STAR_H * (0.5 + 0.32 * Math.sin(a)) }]
      }))
      const rng = pbStarRng(pbStarHash(key))
      const pos = new Map()
      for (const gs of groupStats) {
        const hub = hubOf.get(gs.g)
        const list = groups.get(gs.g).slice().sort((a, b) => ((degree.get(b.id) || 0) + Math.sqrt(b.symbols || 0)) - ((degree.get(a.id) || 0) + Math.sqrt(a.symbols || 0)))
        list.forEach((n, i) => {
          const a = i * 2.399963 + rng() * 0.5
          const rr = 12 + Math.sqrt(i) * 29 + rng() * 9
          pos.set(n.id, { x: hub.x + Math.cos(a) * rr * 1.5, y: hub.y + Math.sin(a) * rr * 0.9 })
        })
      }
      const vel = new Map(nodes.map(n => [n.id, { x: 0, y: 0 }]))
      const STEPS = 320
      for (let it = 0; it < STEPS; it++) {
        const cool = 1 - it / STEPS
        const fx = new Map(nodes.map(n => [n.id, 0])), fy = new Map(nodes.map(n => [n.id, 0]))
        for (let i = 0; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const a = pos.get(nodes[i].id), b = pos.get(nodes[j].id)
            let dx = a.x - b.x, dy = a.y - b.y
            const d = Math.max(4, Math.hypot(dx, dy)); dx /= d; dy /= d
            const f = Math.min(160, 15000 / (d * d)) * (0.4 + 0.6 * cool)
            fx.set(nodes[i].id, fx.get(nodes[i].id) + dx * f); fy.set(nodes[i].id, fy.get(nodes[i].id) + dy * f)
            fx.set(nodes[j].id, fx.get(nodes[j].id) - dx * f); fy.set(nodes[j].id, fy.get(nodes[j].id) - dy * f)
          }
        }
        for (const l of links) {
          const a = pos.get(l.source), b = pos.get(l.target)
          if (!a || !b) continue
          let dx = b.x - a.x, dy = b.y - a.y
          const d = Math.max(1, Math.hypot(dx, dy)); dx /= d; dy /= d
          const ideal = 110 - Math.min(30, Math.log2((l.count || 1) + 1) * 8)
          const f = (d - ideal) * 0.022 * (0.45 + 0.55 * cool)
          fx.set(l.source, fx.get(l.source) + dx * f); fy.set(l.source, fy.get(l.source) + dy * f)
          fx.set(l.target, fx.get(l.target) - dx * f); fy.set(l.target, fy.get(l.target) - dy * f)
        }
        for (const n of nodes) {
          const p = pos.get(n.id), hub = hubOf.get(pbStarGroup(n)) || { x: PB_STAR_W / 2, y: PB_STAR_H / 2 }
          fx.set(n.id, fx.get(n.id) + (hub.x - p.x) * 0.011 * cool + (PB_STAR_W / 2 - p.x) * 0.0016)
          fy.set(n.id, fy.get(n.id) + (hub.y - p.y) * 0.011 * cool + (PB_STAR_H / 2 - p.y) * 0.0016)
        }
        for (const n of nodes) {
          const p = pos.get(n.id), v = vel.get(n.id)
          v.x = (v.x + fx.get(n.id)) * 0.62; v.y = (v.y + fy.get(n.id)) * 0.62
          p.x = Math.max(36, Math.min(PB_STAR_W - 36, p.x + v.x)); p.y = Math.max(24, Math.min(PB_STAR_H - 24, p.y + v.y))
        }
      }
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
      for (const p of pos.values()) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y) }
      const padX = 48, padY = 40
      const sc = Math.min((PB_STAR_W - padX * 2) / (maxX - minX || 1), (PB_STAR_H - padY * 2) / (maxY - minY || 1), 1.18)
      for (const p of pos.values()) { p.x = padX + (p.x - minX) * sc + (PB_STAR_W - padX * 2 - (maxX - minX) * sc) / 2; p.y = padY + (p.y - minY) * sc + (PB_STAR_H - padY * 2 - (maxY - minY) * sc) / 2 }

      const radiusOf = (n) => 2.8 + Math.sqrt(Number(n.symbols) || 1) * 0.72 + Math.min(3, degree.get(n.id) || 0) * 0.28
      const labels = new Map()
      const placed = []
      const sorted = nodes.slice().sort((a, b) => ((degree.get(b.id) || 0) * 2 + Math.sqrt(b.symbols || 0)) - ((degree.get(a.id) || 0) * 2 + Math.sqrt(a.symbols || 0)))
      const collide = (b, q) => b.x < q.x + q.w + 2 && b.x + b.w + 2 > q.x && b.y < q.y + q.h + 2 && b.y + b.h + 2 > q.y
      for (const n of sorted) {
        const p = pos.get(n.id), r = radiusOf(n), fs = 11.2, w = String(n.label || '').length * 6.2 + 8, h = 13
        const cands = [
          { x: p.x + r + 6, y: p.y - h / 2, tx: p.x + r + 6, anchor: 'start' },
          { x: p.x - w / 2, y: p.y - r - h - 3, tx: p.x, anchor: 'middle' },
          { x: p.x - w / 2, y: p.y + r + 4, tx: p.x, anchor: 'middle' },
          { x: p.x - r - 6 - w, y: p.y - h / 2, tx: p.x - r - 6, anchor: 'end' },
          { x: p.x + r + 8, y: p.y - h - 3, tx: p.x + r + 8, anchor: 'start' },
          { x: p.x + r + 8, y: p.y + 2, tx: p.x + r + 8, anchor: 'start' },
          { x: p.x - w / 2, y: p.y - r - h - 14, tx: p.x, anchor: 'middle' },
          { x: p.x - w / 2, y: p.y + r + 15, tx: p.x, anchor: 'middle' },
        ]
        for (const c of cands) {
          if (c.x < 10 || c.x + w > PB_STAR_W - 10 || c.y < 8 || c.y + h > PB_STAR_H - 8) continue
          const b = { x: c.x, y: c.y, w, h }
          if (placed.some(q => collide(b, q))) continue
          let hitStar = false
          for (const m of nodes) {
            if (m.id === n.id) continue
            const mp = pos.get(m.id), rr = radiusOf(m) + 2
            const nx = Math.max(b.x, Math.min(mp.x, b.x + b.w)), ny = Math.max(b.y, Math.min(mp.y, b.y + b.h))
            if ((nx - mp.x) ** 2 + (ny - mp.y) ** 2 < rr * rr) { hitStar = true; break }
          }
          if (hitStar) continue
          labels.set(n.id, { tx: c.tx, y: c.y + 10.8, anchor: c.anchor, fs })
          placed.push(b)
          break
        }
      }
      const out = { key, pos, degree, groupStats, groupOf: pbStarGroup, groupIndex, groupColor, labels, radiusOf, sorted }
      if (PB_STAR_CACHE.size > 3) PB_STAR_CACHE.clear()
      PB_STAR_CACHE.set(key, out)
      return out
    }

    function FileStarMap({ nodes, links, selectedId, onSelect, onOpen }) {
      const star = pbStarLayout(nodes, links)
      const [view, setView] = useState({ k: 1, cx: PB_STAR_W / 2, cy: PB_STAR_H / 2 })
      const dragRef = useRef(null)
      useEffect(() => { setView({ k: 1, cx: PB_STAR_W / 2, cy: PB_STAR_H / 2 }); dragRef.current = null }, [star.key])
      const clampView = (v) => {
        const k = Math.max(1, Math.min(2.6, v.k || 1))
        const hw = PB_STAR_W / (2 * k), hh = PB_STAR_H / (2 * k)
        return { k, cx: Math.max(hw, Math.min(PB_STAR_W - hw, v.cx)), cy: Math.max(hh, Math.min(PB_STAR_H - hh, v.cy)) }
      }
      const zoomBy = (f) => setView(v => clampView({ ...v, k: v.k * f }))
      const endDrag = (e) => { if (dragRef.current) { try { e.currentTarget.releasePointerCapture(e.pointerId) } catch {} dragRef.current = null } }
      const onPointerDown = (e) => {
        if (e.button !== 0) return
        if (e.target && e.target.closest && e.target.closest('.pb-star')) return
        const rect = e.currentTarget.getBoundingClientRect()
        dragRef.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, k: view.k, cx: view.cx, cy: view.cy, w: rect.width || 1, h: rect.height || 1 }
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch {}
      }
      const onPointerMove = (e) => {
        const d = dragRef.current
        if (!d || d.id !== e.pointerId) return
        const dx = (e.clientX - d.sx) / d.w * (PB_STAR_W / d.k)
        const dy = (e.clientY - d.sy) / d.h * (PB_STAR_H / d.k)
        setView(clampView({ k: d.k, cx: d.cx - dx, cy: d.cy - dy }))
      }
      const choose = (id) => {
        onSelect(id)
        if (view.k > 1) { const p = star.pos.get(id); if (p) setView(v => clampView({ ...v, cx: p.x, cy: p.y })) }
      }
      const connected = new Set()
      if (selectedId) {
        connected.add(selectedId)
        for (const l of links) { if (l.source === selectedId) connected.add(l.target); if (l.target === selectedId) connected.add(l.source) }
      }
      const hasSel = !!(selectedId && connected.size)
      const inferred = links.filter(l => String(l.confidence || '').toUpperCase().includes('INFERRED')).length
      const viewW = PB_STAR_W / view.k, viewH = PB_STAR_H / view.k
      const viewBox = `${view.cx - viewW / 2} ${view.cy - viewH / 2} ${viewW} ${viewH}`
      const zoomBtn = (txt, title, fn) => h('button', { type: 'button', title, onClick: fn, style: { width: '23px', height: '23px', borderRadius: '7px', border: '1px solid #39466f', background: 'rgba(9,14,33,.72)', color: '#c9d6ff', fontSize: '14px', lineHeight: '19px', padding: 0, cursor: 'pointer' } }, txt)
      const starEls = []
      for (const nd of star.sorted) {
        const p = star.pos.get(nd.id); if (!p) continue
        const r = star.radiusOf(nd), col = star.groupColor.get(star.groupOf(nd)) || '#a9d8ff'
        const isSel = selectedId === nd.id
        const dim = hasSel && !connected.has(nd.id)
        const lab = star.labels.get(nd.id)
        const gi = star.groupIndex.get(star.groupOf(nd)) ?? 0
        const groupEls = [
          h('title', { key: 'tt' }, `${nd.path} · ${nd.symbols || 0} 符号 · ${star.degree.get(nd.id) || 0} 条依赖\n点击查看详情 · 双击打开源码`),
          h('circle', { key: 'halo', cx: p.x, cy: p.y, r: r * 4.8, fill: `url(#pb-sg-${gi})`, opacity: 0.7, className: 'pb-star-glow' }),
        ]
        if (r >= 5.4) groupEls.push(h('path', { key: 'ray', transform: `translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) rotate(${(star.sorted.indexOf(nd) * 37) % 90})`, d: `M0 ${-r * 3.2} Q ${r * .45} ${-r * .45} ${r * 3.2} 0 Q ${r * .45} ${r * .45} 0 ${r * 3.2} Q ${-r * .45} ${r * .45} ${-r * 3.2} 0 Q ${-r * .45} ${-r * .45} 0 ${-r * 3.2} Z`, fill: '#eef3ff', opacity: 0.20 }))
        if (isSel) groupEls.push(h('circle', { key: 'orbit', cx: p.x, cy: p.y, r: r + 8, fill: 'none', stroke: '#ffffff', strokeOpacity: 0.75, strokeWidth: 1, strokeDasharray: '2 4', className: 'pb-star-orbit' }))
        groupEls.push(h('circle', { key: 'core', cx: p.x, cy: p.y, r, fill: '#f8fbff', stroke: col, strokeOpacity: 0.75, strokeWidth: isSel ? 1.8 : 1.1 }))
        if (lab) groupEls.push(h('text', { key: 'lab', x: lab.tx, y: lab.y, textAnchor: lab.anchor, fontFamily: 'ui-monospace,Consolas,monospace', fontSize: lab.fs, fill: isSel ? '#ffffff' : '#d5ddff', stroke: '#050816', strokeWidth: 3.2, strokeLinejoin: 'round', paintOrder: 'stroke', className: 'pb-star-label', style: { pointerEvents: 'none' } }, String(nd.label || nd.path)))
        starEls.push(h('g', {
          key: nd.id, className: 'pb-star', style: { opacity: dim ? 0.28 : 1, transition: 'opacity .25s ease' },
          onClick: (e) => { e.stopPropagation(); choose(nd.id) },
          onDoubleClick: (e) => { e.stopPropagation(); onOpen(nd.path) },
        }, groupEls))
      }
      const defs = [
        h('radialGradient', { key: 'neb-main', id: 'pb-sn-main', cx: '50%', cy: '50%', r: '50%' }, h('stop', { offset: '0%', stopColor: '#6f7dff', stopOpacity: 0.20 }), h('stop', { offset: '55%', stopColor: '#384ba7', stopOpacity: 0.09 }), h('stop', { offset: '100%', stopColor: '#080b19', stopOpacity: 0 })),
        h('radialGradient', { key: 'neb-warm', id: 'pb-sn-warm', cx: '50%', cy: '50%', r: '50%' }, h('stop', { offset: '0%', stopColor: '#ffb66a', stopOpacity: 0.10 }), h('stop', { offset: '100%', stopColor: '#ffb66a', stopOpacity: 0 })),
        h('radialGradient', { key: 'neb-cool', id: 'pb-sn-cool', cx: '50%', cy: '50%', r: '50%' }, h('stop', { offset: '0%', stopColor: '#48d4ff', stopOpacity: 0.10 }), h('stop', { offset: '100%', stopColor: '#48d4ff', stopOpacity: 0 })),
        h('radialGradient', { key: 'band', id: 'pb-sn-band', cx: '50%', cy: '50%', r: '50%' }, h('stop', { offset: '0%', stopColor: '#99b4ff', stopOpacity: 0.10 }), h('stop', { offset: '70%', stopColor: '#627cf7', stopOpacity: 0.035 }), h('stop', { offset: '100%', stopColor: '#000000', stopOpacity: 0 })),
      ]
      for (const s of star.groupStats) {
        const gi = star.groupIndex.get(s.g), col = star.groupColor.get(s.g)
        defs.push(h('radialGradient', { key: 'sg' + gi, id: `pb-sg-${gi}`, cx: '50%', cy: '50%', r: '50%' }, h('stop', { offset: '0%', stopColor: col, stopOpacity: 0.55 }), h('stop', { offset: '45%', stopColor: col, stopOpacity: 0.2 }), h('stop', { offset: '100%', stopColor: col, stopOpacity: 0 })))
        defs.push(h('radialGradient', { key: 'sn' + gi, id: `pb-sn-${gi}`, cx: '50%', cy: '50%', r: '50%' }, h('stop', { offset: '0%', stopColor: col, stopOpacity: 0.16 }), h('stop', { offset: '100%', stopColor: col, stopOpacity: 0 })))
      }
      const bg = [
        h('rect', { key: 'space', x: 0, y: 0, width: PB_STAR_W, height: PB_STAR_H, fill: '#050816', style: { pointerEvents: 'none' } }),
        h('ellipse', { key: 'main-neb', cx: PB_STAR_W * 0.48, cy: PB_STAR_H * 0.5, rx: PB_STAR_W * 0.56, ry: PB_STAR_H * 0.65, fill: 'url(#pb-sn-main)', style: { pointerEvents: 'none' } }),
        h('ellipse', { key: 'warm-neb', cx: PB_STAR_W * 0.78, cy: PB_STAR_H * 0.2, rx: PB_STAR_W * 0.32, ry: PB_STAR_H * 0.5, fill: 'url(#pb-sn-warm)', style: { pointerEvents: 'none' } }),
        h('ellipse', { key: 'cool-neb', cx: PB_STAR_W * 0.16, cy: PB_STAR_H * 0.72, rx: PB_STAR_W * 0.34, ry: PB_STAR_H * 0.48, fill: 'url(#pb-sn-cool)', style: { pointerEvents: 'none' } }),
        h('ellipse', { key: 'orbit-a', cx: PB_STAR_W * 0.46, cy: PB_STAR_H * 0.5, rx: PB_STAR_W * 0.42, ry: PB_STAR_H * 0.41, fill: 'none', stroke: '#7f9cff', strokeOpacity: 0.055, strokeDasharray: '2 9', style: { pointerEvents: 'none' } }),
        h('ellipse', { key: 'orbit-b', cx: PB_STAR_W * 0.46, cy: PB_STAR_H * 0.5, rx: PB_STAR_W * 0.28, ry: PB_STAR_H * 0.27, fill: 'none', stroke: '#b1c5ff', strokeOpacity: 0.035, style: { pointerEvents: 'none' } }),
        h('ellipse', { key: 'band', cx: PB_STAR_W * 0.5, cy: PB_STAR_H * 0.5, rx: PB_STAR_W * 0.58, ry: PB_STAR_H * 0.2, fill: 'url(#pb-sn-band)', transform: `rotate(-13 ${PB_STAR_W / 2} ${PB_STAR_H / 2})`, style: { pointerEvents: 'none' } }),
      ]
      for (const gs of star.groupStats) {
        if (!gs.weight) continue
        const list = nodes.filter(n => star.groupOf(n) === gs.g)
        let cx = 0, cy = 0
        for (const nd of list) { const p = star.pos.get(nd.id); cx += p.x; cy += p.y }
        cx /= list.length; cy /= list.length
        let spread = 0
        for (const nd of list) { const p = star.pos.get(nd.id); spread = Math.max(spread, Math.hypot(p.x - cx, p.y - cy)) }
        const rx = Math.max(75, spread * 1.1 + 30)
        bg.push(h('ellipse', { key: 'gn' + gs.g, cx, cy, rx, ry: Math.max(50, rx * 0.69), fill: `url(#pb-sn-${star.groupIndex.get(gs.g)})`, style: { pointerEvents: 'none' } }))
      }
      PB_STAR_DUST.forEach((s, i) => {
        if (s.big) bg.push(h('g', { key: 'dust' + i, transform: `translate(${s.x.toFixed(1)},${s.y.toFixed(1)})`, opacity: s.o * 0.8, style: { pointerEvents: 'none' } }, h('path', { d: 'M0 -4 Q .5 -.5 4 0 Q .5 .5 0 4 Q -.5 .5 -4 0 Q -.5 -.5 0 -4 Z', fill: '#dfe9ff' })))
        else bg.push(h('circle', { key: 'dust' + i, cx: s.x.toFixed(1), cy: s.y.toFixed(1), r: s.r.toFixed(2), fill: '#dbe6ff', fillOpacity: s.o.toFixed(2), className: i % 4 === 0 ? 'pb-twinkle' : undefined, style: { pointerEvents: 'none', animationDelay: `-${s.d.toFixed(1)}s`, animationDuration: `${s.tw.toFixed(1)}s` } }))
      })
      PB_STAR_BAND.forEach((s, i) => bg.push(h('circle', { key: 'band-dust' + i, cx: s.x.toFixed(1), cy: s.y.toFixed(1), r: s.r.toFixed(2), fill: '#bccdff', fillOpacity: s.o.toFixed(2), style: { pointerEvents: 'none' } })))
      const edges = []
      links.forEach((l, i) => {
        const a = star.pos.get(l.source), b = star.pos.get(l.target)
        if (!a || !b) return
        const linked = selectedId && (l.source === selectedId || l.target === selectedId)
        const wdt = 0.55 + Math.min(2.1, Math.log2((l.count || 1) + 1) * 0.43)
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.max(1, Math.hypot(dx, dy)), bend = (i % 2 ? 1 : -1) * Math.min(80, d * 0.12) * 0.08
        const inf = String(l.confidence || '').toUpperCase().includes('INFERRED')
        edges.push(h('path', {
          key: 'e' + i,
          d: `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${(a.x + dx / 2 - dy / d * bend).toFixed(1)} ${(a.y + dy / 2 + dx / d * bend).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`,
          fill: 'none', stroke: linked ? '#e4eaff' : '#aebfff', strokeOpacity: linked ? 0.72 : (hasSel ? (linked ? 0.72 : 0.05) : 0.17 + Math.min(0.16, Math.log2((l.count || 1) + 1) * 0.028)), strokeWidth: linked ? wdt + 0.7 : wdt, strokeLinecap: 'round', strokeDasharray: inf ? '4 4' : undefined,
          style: { pointerEvents: 'none' },
        }, h('title', null, `${l.count || 1} 条 · ${l.confidence || 'EXTRACTED'}`)))
      })
      const legend = star.groupStats.slice(0, 6).map(s => h('span', { key: s.g, style: { display: 'inline-flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap' } },
        h('span', { style: { width: '7px', height: '7px', borderRadius: '50%', background: star.groupColor.get(s.g), boxShadow: `0 0 7px ${star.groupColor.get(s.g)}`, flexShrink: 0 } }),
        `${pbStarGroupLabel(s.g)} `, h('b', { style: { color: 'var(--dsw-alias-label-primary)', fontWeight: 600 } }, s.count)
      ))
      if (star.groupStats.length > 6) legend.push(h('span', { key: 'more', style: { color: 'var(--dsw-alias-label-secondary)' } }, `+${star.groupStats.length - 6} 星团`))
      return h('div', { style: { flex: '1 1 480px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '6px' } },
        h('div', { className: 'pb-starmap', style: { position: 'relative', width: '100%', aspectRatio: `${PB_STAR_W} / ${PB_STAR_H}`, borderRadius: '14px', overflow: 'hidden', border: '1px solid #29335d', background: '#050816' } },
          h('svg', {
            viewBox, preserveAspectRatio: 'xMidYMid meet', role: 'img', 'aria-label': `文件依赖星图：${nodes.length} 个文件，${links.length} 条依赖`,
            style: { display: 'block', width: '100%', height: '100%', touchAction: 'none', cursor: view.k > 1 ? 'grab' : 'default' },
            onPointerDown, onPointerMove, onPointerUp: endDrag, onPointerCancel: endDrag,
          },
            h('defs', null, defs),
            ...bg,
            ...edges,
            ...starEls,
          ),
          h('div', { style: { position: 'absolute', left: '14px', top: '10px', fontFamily: 'ui-monospace,monospace', fontSize: '10px', letterSpacing: '1.4px', color: '#c5d2f7', pointerEvents: 'none' } },
            '✦ FILE CONSTELLATION', h('span', { style: { marginLeft: '8px', letterSpacing: 0, color: '#7f8db5' } }, `${nodes.length} 星 · ${links.length} 线 · ${star.groupStats.length} 星团`)),
          h('div', { style: { position: 'absolute', right: '10px', top: '9px', display: 'flex', gap: '4px' } },
            zoomBtn('＋', '放大星图', () => zoomBy(1.25)), zoomBtn('－', '缩小星图', () => zoomBy(0.8)), zoomBtn('⟲', '重置视野', () => setView({ k: 1, cx: PB_STAR_W / 2, cy: PB_STAR_H / 2 })))
        ),
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', padding: '0 2px' } },
          h('div', { style: { display: 'flex', gap: '9px', flexWrap: 'wrap', alignItems: 'center' } }, ...legend, h('span', { style: { borderLeft: '1px solid var(--dsw-alias-border-l1)', paddingLeft: '9px' } }, inferred ? `${inferred} 条推断（虚线）` : `${links.length} 条引力线 · EXTRACTED`)),
          h('div', null, '点击星体看详情 · 双击打开源码 · 拖动平移 · ＋/－缩放'))
      )
    }

    function ProjectGraph({ view, onOpen }) {
      const [data, setData] = useState(null)
      const [err, setErr] = useState(null)
      const [loading, setLoading] = useState(false)
      const [taskId, setTaskId] = useState('')
      const [q, setQ] = useState('')
      const [jump, setJump] = useState('')
      const [busy, setBusy] = useState(false)
      const [tick, setTick] = useState(0)
      const [selComm, setSelComm] = useState(null)
      const [syncBusy, setSyncBusy] = useState(false)
      const [syncMsg, setSyncMsg] = useState(null)
      const [mode, setMode] = useState('board')
      const [uni, setUni] = useState(null)
      const [uniLoading, setUniLoading] = useState(false)
      const [uniErr, setUniErr] = useState(null)
      const [uniSel, setUniSel] = useState(null)
      const [askQ, setAskQ] = useState('')
      const [askBusy, setAskBusy] = useState(false)
      const [askAns, setAskAns] = useState(null)
      const tasks = view.blueprint.tasks || []
      const artFiles = taskId ? ((view.artifacts || {})[taskId] || []).map(a => a && a.path).filter(Boolean).join(',') : ''
      useEffect(() => {
        let alive = true
        if (!view.cwd) return
        setLoading(true)
        const params = { root: view.cwd }
        if (taskId) params.taskId = taskId
        if (artFiles) params.files = artFiles
        fetch('/project-board/api/graph?' + new URLSearchParams(params)).then(r => r.json())
          .then(d => { if (!alive) return; if (!d || !d.ok) { setData(null); setErr((d && d.error) || 'no-graph') } else { setData(d); setErr(null) } })
          .catch(() => { if (alive) { setData(null); setErr('fetch-failed') } })
          .finally(() => { if (alive) setLoading(false) })
        return () => { alive = false }
      }, [view.cwd, taskId, artFiles, tick])
      useEffect(() => { setSelComm(null) }, [taskId, data && data.updatedAt])
      useEffect(() => {
        if (mode === 'board' || uni || !view.cwd) return
        let alive = true
        setUniLoading(true)
        setUniErr(null)
        fetch('/project-board/api/unified?' + new URLSearchParams({ root: view.cwd })).then(r => r.json())
          .then(d => { if (!alive) return; if (!d || !d.ok) setUniErr((d && d.error) || 'unified-failed'); else setUni(d) })
          .catch(() => { if (alive) setUniErr('fetch-failed') })
          .finally(() => { if (alive) setUniLoading(false) })
        return () => { alive = false }
      }, [mode, uni, view.cwd])
      const rebuild = () => {
        if (busy) return
        setBusy(true)
        fetch('/project-board/api/graph-refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ root: view.cwd }) })
          .then(r => r.json()).then(r => { if (!r || r.ok === false) setErr('refresh-failed'); setUni(null); setTick(t => t + 1) })
          .catch(() => setErr('refresh-failed'))
          .finally(() => setBusy(false))
      }
      const docSync = () => {
        if (syncBusy) return
        setSyncBusy(true)
        setSyncMsg(null)
        fetch('/project-board/api/doc-sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ root: view.cwd }) })
          .then(r => r.json())
          .then(r => {
            if (!r || !r.ok) { setSyncMsg('文档同步失败：' + ((r && (r.message || r.error)) || 'unknown')); return }
            setSyncMsg(r.message || '文档同步完成')
            setUni(null)
            setTick(t => t + 1)
          })
          .catch(() => setSyncMsg('文档同步失败（请求错误）'))
          .finally(() => setSyncBusy(false))
      }
      const goFile = (file, label) => { if (file) onOpen({ kind: 'file', path: String(file).replace(/\\/g, '/'), title: label || String(file).split('/').pop() }) }
      const switchMode = (m) => { setMode(m); setUniSel(null); setAskAns(null); setAskQ('') }
      const selectUniNode = (id) => { setUniSel(id); setAskAns(null); setAskQ('') }
      const askUni = (node) => {
        const question = (askQ || '').trim()
        if (!question || askBusy || !node) return
        setAskBusy(true)
        setAskAns({ q: question, a: null, sources: [] })
        const paths = []
        if (uni) {
          for (const e of uni.edges || []) {
            if (e.from !== node.id && e.to !== node.id) continue
            const otherId = e.from === node.id ? e.to : e.from
            const on = (uni.nodes || []).find(x => x.id === otherId)
            if (on && on.kind === 'file' && on.key && !paths.includes(on.key) && paths.length < 6) paths.push(on.key)
          }
        }
        fetch('/project-board/api/ask', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ root: view.cwd, paths, question, title: node.title, target: { id: node.id } }),
        }).then(r => r.json())
          .then(j => setAskAns({ q: question, a: (j && (j.answer || j.text)) || '（无回答）', sources: (j && j.sources) || [], target: j && j.target }))
          .catch(() => setAskAns({ q: question, a: '（导游离线，稍后再试）', sources: [] }))
          .finally(() => setAskBusy(false))
      }
      const jumpTask = () => {
        const t = tasks[parseInt(jump, 10) - 1]
        if (t) {
          const n = buildTree(view, false).children.flatMap(s => s.children).find(x => x.id === t.id)
          if (n) onOpen(n)
        }
        setJump('')
      }

      const term = q.trim().toLowerCase()
      let svg = null
      let matches = []
      let detailComm = null
      let sideContent = null
      let overviewMain = null
      if (data && data.nodes && data.nodes.length) {
        const nodes = data.nodes
        const links = data.links || []
        const isTask = data.mode === 'task'
        const n = nodes.length
        const W = 1280
        const pos = {}
        const grid = isTask && n > 60
        const gridH = Math.ceil(n / 28) * 26 + 28
        if (grid) {
          nodes.forEach((nd, i) => { pos[nd.id] = { x: 22 + (i % 28) * ((W - 36) / 28), y: 16 + Math.floor(i / 28) * 26, r: nd.focus ? 5.5 : 4.2 } })
        } else {
          const cx = W / 2, cy = 134, rx = 540, ry = isTask ? Math.min(96, 50 + n * 1.4) : 88
          const rad = (nd) => isTask ? (nd.focus ? 7 : 5.2) : (nd.size === 0 ? 9 : 13 + Math.sqrt(nd.size || 1) * 1.7)
          if (n === 1) pos[nodes[0].id] = { x: cx, y: cy, r: rad(nodes[0]) }
          else nodes.forEach((nd, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; pos[nd.id] = { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a), r: rad(nd) } })
        }
        const svgH = grid ? gridH : 268
        const deg = {}
        for (const l of links) { deg[l.source] = (deg[l.source] || 0) + 1; deg[l.target] = (deg[l.target] || 0) + 1 }
        const focusNodes = nodes.filter(nd => nd.focus).sort((a, b) => (deg[b.id] || 0) - (deg[a.id] || 0))
        const labeled = new Set(focusNodes.slice(0, focusNodes.length <= 10 ? focusNodes.length : 8).map(nd => nd.id))
        const edges = links.map((l, i) => {
          const a = pos[l.source], b = pos[l.target]
          if (!a || !b) return null
          const inferred = String(l.confidence || '').toUpperCase().includes('INFERRED')
          return h('line', { key: 'e' + i, x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: 'var(--dsw-alias-label-secondary)', strokeWidth: 0.9 + Math.min(2, Math.log2((l.count || 1) + 1)), strokeOpacity: isTask ? (inferred ? 0.45 : 0.28) : Math.min(0.55, 0.14 + (l.count || 1) * 0.05), strokeDasharray: inferred ? '4 3' : undefined },
            h('title', null, `${l.relation || 'relates'} · ${l.confidence || 'EXTRACTED'}${l.count ? ' ×' + l.count : ''}`))
        })
        const drawn = nodes.map((nd) => {
          const p = pos[nd.id]
          if (!p) return null
          const zero = !isTask && nd.size === 0
          const col = zero ? 'var(--dsw-alias-border-l2)' : (isTask ? (nd.focus ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-secondary)') : (nd.id === selComm ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-brand-primary)'))
          const r = p.r || (isTask ? (nd.focus ? 7 : 5.2) : 18)
          const showLabel = !isTask || labeled.has(nd.id)
          const title = isTask
            ? `${nd.label}${nd.file ? ' · ' + nd.file + (nd.line ? ':' + nd.line : '') : ''} · ${nd.hop === 0 ? 'scope 焦点' : '1-hop 邻居'}`
            : `${nd.label} · ${nd.size} 节点 · ${nd.files} 文件${zero ? '（暂无代码节点）' : '（点击查看文件列表）'}`
          return h('g', { key: nd.id, style: { cursor: 'pointer' }, onClick: () => { if (isTask) goFile(nd.file, nd.label); else setSelComm(selComm === nd.id ? null : nd.id) } },
            h('title', null, title),
            h('circle', { cx: p.x, cy: p.y, r, fill: isTask ? (nd.focus ? col : 'var(--dsw-alias-bg-layer-2)') : (zero ? 'transparent' : (nd.id === selComm ? 'color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, var(--dsw-alias-bg-layer-2))' : 'var(--dsw-alias-bg-base)')), stroke: col, strokeWidth: isTask ? (nd.focus ? 1.3 : 1) : (nd.id === selComm ? 2.4 : 1.3), strokeDasharray: zero ? '3 3' : undefined }),
            !isTask ? h('text', { x: p.x, y: p.y + 3.5, textAnchor: 'middle', fontSize: zero ? 8.5 : 10, fontWeight: zero ? 400 : 600, fill: zero ? 'var(--dsw-alias-label-secondary)' : 'var(--dsw-alias-label-primary)', style: { pointerEvents: 'none' } }, nd.size) : null,
            showLabel ? h('text', { x: p.x, y: p.y + r + 11, textAnchor: 'middle', fontSize: isTask ? 9.5 : 10, fill: zero ? 'var(--dsw-alias-label-secondary)' : (isTask ? 'var(--dsw-alias-label-primary)' : 'var(--dsw-alias-label-secondary)'), style: { pointerEvents: 'none' } }, pgShort(nd.label, isTask ? 14 : 18)) : null,
          )
        })
        svg = h('svg', { viewBox: `0 0 ${W} ${svgH}`, preserveAspectRatio: 'xMidYMid meet', style: grid ? { width: '100%', height: 'auto', display: 'block' } : { width: '100%', height: '100%', display: 'block' }, role: 'img', 'aria-label': '项目代码图谱' }, edges, drawn)
        if (term) {
          const seen = new Set()
          const pushMatch = (m) => {
            const k = (m.label || '') + '|' + (m.file || '')
            if (seen.has(k) || matches.length >= 12) return
            seen.add(k)
            matches.push(m)
          }
          if (isTask) {
            for (const nd of nodes) if (pgHit(nd.label, term) || pgHit(nd.file, term)) pushMatch({ label: nd.label, file: nd.file })
          } else {
            for (const c of nodes) {
              for (const s of c.sample || []) if (pgHit(s.label, term) || pgHit(s.file, term)) pushMatch({ label: s.label, file: s.file })
              for (const f of c.fileList || []) if (pgHit(f, term)) pushMatch({ label: String(f).split('/').pop(), file: f })
            }
          }
        }
        if (!isTask && selComm) detailComm = nodes.find(nd => nd.id === selComm) || null
        // 右侧信息栏：总览=项目板块列表/板块详情（与项目总览同源）；任务=scope 文件 + 焦点节点
        const sideRow = (label, sub, onClick, active, key) => h('div', { key: key || (label + '|' + sub), onClick, title: (label || '') + (sub ? ' · ' + sub : ''), style: { display: 'flex', alignItems: 'center', gap: '6px', padding: '3px 5px', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', color: 'var(--dsw-alias-label-primary)', background: active ? 'var(--dsw-alias-bg-layer-2)' : 'transparent' } },
          h('span', { style: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, label),
          sub ? h('span', { style: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', flexShrink: 0 } }, sub) : null)
        const sideHead = (title) => h('div', { style: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', fontWeight: 600, margin: '6px 0 3px' } }, title)
        const sideFile = (file, i) => h('div', { key: 'sf' + i, style: { padding: '2px 5px', borderRadius: '5px', fontSize: '10px', color: 'var(--dsw-alias-label-primary)', cursor: 'pointer', fontFamily: 'ui-monospace,monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: file, onClick: () => goFile(file) }, String(file))
        if (!isTask) {
          if (detailComm) {
            sideContent = [
              h('div', { key: 'back', style: { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' } },
                h('button', { style: { ...T.back, marginBottom: 0, padding: '1px 6px', fontSize: '10px' }, onClick: () => setSelComm(null) }, '← 板块'),
                h('span', { style: { fontSize: '11px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, detailComm.label)),
              h('div', { key: 'meta', style: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', marginBottom: '2px' } }, `${detailComm.size} 节点 · ${detailComm.files} 文件` + ((detailComm.modules && detailComm.modules.length) ? ` · 设计模块：${detailComm.modules.map(m => m.id + ' ' + m.title).join('、')}` : ' · 未关联设计文档模块')),
              ...(detailComm.size === 0
                ? [h('div', { key: 'zero', style: { ...T.note, marginTop: '4px', fontSize: '10px' } }, '该板块在代码图谱中暂无节点（仅有文档/规划任务，或代码尚未实现）。')]
                : [
                    sideHead(`文件（${(detailComm.fileList || []).length}）`),
                    ...(detailComm.fileList || []).map((f, i) => sideFile(f, i)),
                    sideHead('代表节点'),
                    ...(detailComm.sample || []).map((s, i) => sideRow(s.label, String(s.file || '').split('/').pop(), () => goFile(s.file, s.label), false, 'sm' + i)),
                  ]),
            ]
          } else {
            sideContent = [
              h('div', { key: 'h', style: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', fontWeight: 600, marginBottom: '4px' } }, `项目板块（${nodes.length}）· 与项目总览同序`),
              ...nodes.map((c, i) => sideRow(c.label, c.size ? String(c.size) : '无代码', () => setSelComm(selComm === c.id ? null : c.id), selComm === c.id, 'c' + i)),
            ]
          }
        } else {
          const scopeFiles = (data.focus && data.focus.scopeFiles) || []
          sideContent = [
            sideHead(`scope 文件（${scopeFiles.length}）`),
            ...scopeFiles.slice(0, 8).map((f, i) => sideFile(f, i)),
            sideHead(`scope 焦点节点（${focusNodes.length}）· 点击打开`),
            ...focusNodes.slice(0, 12).map((nd, i) => sideRow(nd.label, String(nd.file || '').split('/').pop(), () => goFile(nd.file, nd.label), false, 'fn' + i)),
          ]
        }
        if (!isTask) overviewMain = h(OverviewBento, { nodes, sel: selComm, onSel: setSelComm, links })
      }

      const inputStyle = { padding: '4px 8px', borderRadius: '8px', border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)', fontSize: '12px' }
      const btnStyle = { ...T.back, marginBottom: 0, padding: '2px 8px' }
      const summary = data ? data.summary : null
      const head = h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } },
        h('h3', { style: { ...T.h, margin: 0 } }, '🧭 项目图谱'),
        data ? h('span', { style: { ...T.sub, fontSize: '10px' } }, 'Graphify ' + (summary.graphifyVersion || '')) : null,
        data ? h('span', { style: { ...T.sub, fontSize: '10px', marginLeft: 'auto' } }, '更新于 ' + pgWhen(data.updatedAt)) : null,
        data && data.stale ? h('span', { style: { fontSize: '10px', color: C.warn } }, `⚠ 已过期 · ${data.newerFiles} 个源文件更新`) : null,
        data && data.docStale ? h('span', { style: { fontSize: '10px', color: C.warn } }, '⚠ 设计文档有更新') : null,
        h('button', { style: btnStyle, onClick: docSync, disabled: syncBusy }, syncBusy ? '同步中…' : '同步文档'),
        h('button', { style: btnStyle, onClick: rebuild, disabled: busy }, busy ? '提取中…' : (data ? '更新图谱' : '生成图谱')),
        h('button', { style: btnStyle, onClick: () => { if (mode !== 'board') setUni(null); setTick(t => t + 1) }, disabled: loading }, loading ? '加载中…' : '刷新'),
      )
      const controls = mode === 'board' ? h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginTop: '8px' } },
        h('select', { value: taskId, onChange: e => setTaskId(e.target.value), style: { ...inputStyle, maxWidth: '260px' } },
          h('option', { value: '' }, '全项目 · 项目总览板块'),
          tasks.map((t, i) => h('option', { key: t.id, value: t.id }, `${i + 1}. ${t.title}`)),
        ),
        h('input', { value: q, placeholder: '搜索节点 / 文件…', onChange: e => setQ(e.target.value), style: { ...inputStyle, width: '150px' } }),
        h('input', { value: jump, placeholder: '任务编号↵', onChange: e => setJump(e.target.value), onKeyDown: e => { if (e.key === 'Enter') jumpTask() }, style: { ...inputStyle, width: '84px' } }),
      ) : null
      const statusLine = data ? h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '6px', fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } },
        h('span', null, data.mode === 'overview' ? `${data.nodes.filter(n => !n.other).length} 板块（同项目总览）${data.nodes.some(n => n.other) ? ' + 未归属' : ''} · ${summary.nodes} 节点 · ${summary.links} 边 · ${summary.files} 文件` : `${summary.nodes} 节点 · ${summary.links} 边 · ${summary.files} 文件 · ${summary.communities} 社区`),
        data.designDocs ? h('span', null, `设计文档 ${data.designDocs.count} 份 · 模块 ${data.designDocs.modules} 个 · 自动同步`) : null,
        data.mode === 'task' && data.focus ? h('span', { style: { color: 'var(--dsw-alias-label-primary)' } }, `任务「${pgShort(data.focus.title, 24)}」scope 命中 ${data.focus.matched} 节点 · 展示 ${data.nodes.length} 节点 / ${data.links.length} 边${data.truncated ? '（已裁剪）' : ''}`) : null,
        data.mode === 'overview' ? h('span', null, '来源 graphify-out/graph.json + 设计文档') : null,
      ) : null
      const syncLine = syncMsg ? h('div', { style: { marginTop: '6px', fontSize: '11px', color: 'var(--dsw-alias-label-primary)', border: '1px dashed var(--dsw-alias-border-l1)', borderRadius: '8px', padding: '5px 8px' } }, syncMsg) : null
      const matchList = term ? (matches.length
        ? h('div', { style: { marginTop: '6px', display: 'flex', flexWrap: 'wrap', gap: '4px' } },
            matches.map((m, i) => h('button', { key: i, style: { ...btnStyle, fontSize: '11px' }, onClick: () => goFile(m.file, m.label), title: m.file || '' }, `${m.label}${m.file ? ' · ' + pgShort(String(m.file).split('/').pop(), 22) : ''}`)))
        : h('div', { style: { ...T.sub, marginTop: '6px' } }, '没有匹配的节点或文件')) : null
      const legend = data && data.nodes && data.nodes.length ? h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '10px', color: 'var(--dsw-alias-label-secondary)' } },
        h('span', null, '— EXTRACTED 实线'),
        h('span', null, '- - INFERRED 虚线'),
        h('span', null, data.mode === 'task' ? '● 品牌色=scope 焦点 · 灰=1-hop 邻居' : '按代码节点规模排布 · 点击板块查看文件与设计模块 · 无代码板块在底部标签'),
      ) : null
      // ---------- 统一视图（业务流程 / 状态转换 / ER·数据字典 / 文件星图） ----------
      const modeTabs = [['board', '板块总览'], ['flow', '业务流程'], ['state', '状态转换'], ['er', 'ER·数据字典'], ['files', '文件星图']]
      const tabs = h('div', { style: { display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '8px' } },
        modeTabs.map(([m, label]) => h('button', {
          key: m, onClick: () => switchMode(m),
          style: { ...btnStyle, padding: '3px 10px', fontSize: '11px', fontWeight: mode === m ? 600 : 400, borderColor: mode === m ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-border-l2)', background: mode === m ? 'var(--dsw-alias-bg-layer-2)' : 'transparent' },
        }, label))
      )
      const KIND_LABEL = { module: '设计模块', section: '板块', task: '任务', doc: '设计文档', flow_step: '流程步骤', state: '状态', entity: '实体', field: '字段', interface: '接口', file: '文件', symbol: '代码符号' }
      let uniBody = null
      let uniStatus = null
      if (mode !== 'board') {
        if (uniLoading && !uni) uniBody = h('div', { style: { ...T.sub, marginTop: '8px' } }, '加载统一模型…')
        else if (uniErr) uniBody = h('div', { style: { ...T.note, marginTop: '8px' } }, '统一模型加载失败：' + uniErr)
        else if (!uni) uniBody = h('div', { style: { ...T.sub, marginTop: '8px' } }, '加载统一模型…')
        else {
          const uNodes = uni.nodes || []
          const uEdges = uni.edges || []
          const uById = new Map(uNodes.map(n => [n.id, n]))
          const byKind = (k) => uNodes.filter(n => n.kind === k)
          const relatedOf = (id) => uEdges.filter(e => e.from === id || e.to === id)
          const selNode = uniSel ? uById.get(uniSel) || null : null
          const sideRowU = (n, sub) => h('div', { key: n.id, onClick: () => selectUniNode(n.id), title: n.title, style: { display: 'flex', alignItems: 'center', gap: '6px', padding: '3px 5px', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', color: 'var(--dsw-alias-label-primary)', background: selNode && selNode.id === n.id ? 'var(--dsw-alias-bg-layer-2)' : 'transparent' } },
            h('span', { style: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, n.title),
            sub ? h('span', { style: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', flexShrink: 0 } }, sub) : null)
          let sideU = null
          if (selNode) {
            const rel = relatedOf(selNode.id)
            const src = selNode.source || {}
            const srcText = src.doc ? `doc:${src.doc}${src.anchor ? '#' + src.anchor : ''}` : src.path ? `file:${src.path}${src.line ? ':' + src.line : ''}` : src.blueprint ? `blueprint:${src.blueprint}` : ''
            const metaLines = []
            if (selNode.meta) {
              if (selNode.meta.desc) metaLines.push('职责：' + selNode.meta.desc)
              if (selNode.meta.status) metaLines.push('状态：' + selNode.meta.status + (selNode.meta.acceptance ? ' · 验收：' + selNode.meta.acceptance : ''))
              if (selNode.meta.type) metaLines.push(`字段：${selNode.meta.type} · 必填 ${selNode.meta.required || '—'} · 约束 ${selNode.meta.constraint || '—'}`)
              if (selNode.meta.machine) metaLines.push('所属状态机：' + selNode.meta.machine)
              if (selNode.meta.diagram) metaLines.push('所属流程：' + selNode.meta.diagram)
              if (selNode.meta.path) metaLines.push('路径：' + selNode.meta.path)
              if (selNode.meta.desc && !selNode.meta.path) metaLines.push('声明路径：' + ((selNode.meta.paths || []).slice(0, 4).join(', ') || '—'))
            }
            const relRows = []
            for (const e of rel.slice(0, 30)) {
              const out = e.from === selNode.id
              const other = uById.get(out ? e.to : e.from)
              if (!other) continue
              relRows.push(h('div', { key: e.id, style: { display: 'flex', gap: '4px', alignItems: 'center', fontSize: '10px', padding: '1px 0', color: 'var(--dsw-alias-label-secondary)' } },
                h('span', { style: { flexShrink: 0 } }, (out ? '→ ' : '← ') + e.kind + (e.confidence === 'INFERRED' ? ' [INFERRED]' : '') + (e.label ? ':' + pgShort(e.label, 14) : '')),
                h('span', { style: { color: 'var(--dsw-alias-brand-primary)', cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }, onClick: () => selectUniNode(other.id), title: other.title }, other.title),
                other.kind === 'file' ? h('button', { style: { ...btnStyle, padding: '0 5px', fontSize: '10px' }, onClick: (ev) => { ev.stopPropagation(); goFile(other.key) } }, '打开') : null
              ))
            }
            const askUi = h('div', { key: 'ask', style: { marginTop: '8px', borderTop: '1px solid var(--dsw-alias-border-l1)', paddingTop: '6px' } },
              h('div', { style: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', marginBottom: '4px' } }, '🧭 问导游（统一上下文包，带来源）'),
              h('div', { style: { display: 'flex', gap: '4px' } },
                h('input', { value: askQ, placeholder: '这个模块/字段/流程…', onChange: e => setAskQ(e.target.value), onKeyDown: e => { if (e.key === 'Enter') askUni(selNode) }, style: { ...inputStyle, flex: 1, minWidth: 0, fontSize: '11px', padding: '3px 6px' } }),
                h('button', { style: { ...btnStyle, padding: '2px 8px' }, disabled: askBusy, onClick: () => askUni(selNode) }, askBusy ? '…' : '问')
              ),
              askAns ? h('div', { style: { marginTop: '6px', fontSize: '11px', color: 'var(--dsw-alias-label-primary)', lineHeight: 1.6, whiteSpace: 'pre-wrap' } },
                h('div', { style: { color: 'var(--dsw-alias-label-secondary)', fontSize: '10px' } }, '问：' + askAns.q),
                h('div', null, askAns.a == null ? '🧭 思考中…' : askAns.a),
                (askAns.sources && askAns.sources.length) ? h('div', { style: { marginTop: '3px', display: 'flex', flexWrap: 'wrap', gap: '3px' } }, askAns.sources.slice(0, 8).map((s, i) => h('span', { key: i, style: { fontSize: '9px', padding: '0 4px', borderRadius: '4px', background: 'var(--dsw-alias-bg-layer-2)', color: 'var(--dsw-alias-label-secondary)' } }, s.type === 'doc' ? 'doc:' + String(s.doc || '').split('/').pop() + (s.anchor ? '#' + s.anchor : '') : s.type === 'task' ? 'task:' + s.id : s.path ? 'file:' + s.path + (s.line ? ':' + s.line : '') : s.type))) : null
              ) : null
            )
            sideU = h('div', { style: { flex: '0 0 340px', minWidth: '230px', maxHeight: '372px', overflowY: 'auto', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: '10px', background: 'var(--dsw-alias-bg-layer-1)', padding: '8px', boxSizing: 'border-box' } },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' } },
                h('button', { style: { ...btnStyle, padding: '1px 6px', fontSize: '10px' }, onClick: () => selectUniNode(null) }, '← 列表'),
                h('span', { style: { fontSize: '11px', fontWeight: 600, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, selNode.title),
                h('span', { style: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)' } }, KIND_LABEL[selNode.kind] || selNode.kind)
              ),
              srcText ? h('div', { style: { fontSize: '10px', color: 'var(--dsw-alias-brand-primary)', wordBreak: 'break-all', marginBottom: '2px' } }, srcText) : null,
              ...metaLines.map((m, i) => h('div', { key: 'm' + i, style: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', lineHeight: 1.5 } }, m)),
              (selNode.kind === 'file' && selNode.key) ? h('button', { style: { ...btnStyle, marginTop: '4px', fontSize: '10px' }, onClick: () => goFile(selNode.key) }, '打开文件') : null,
              h('div', { style: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', fontWeight: 600, margin: '6px 0 2px' } }, `关联（${rel.length}）`),
              relRows,
              askUi
            )
          } else {
            let listItems = []
            if (mode === 'flow') listItems = byKind('flow_step')
            else if (mode === 'state') listItems = byKind('state')
            else if (mode === 'er') listItems = [...byKind('entity'), ...byKind('field')]
            else if (mode === 'files') {
              const fIds = new Set(((uni.fileGraph && uni.fileGraph.nodes) || []).map(f => f.id))
              listItems = uNodes.filter(n => n.kind === 'file' && fIds.has(n.id))
            }
            sideU = h('div', { style: { flex: '0 0 300px', minWidth: '210px', maxHeight: '372px', overflowY: 'auto', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: '10px', background: 'var(--dsw-alias-bg-layer-1)', padding: '8px', boxSizing: 'border-box' } },
              h('div', { style: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', fontWeight: 600, marginBottom: '4px' } }, `节点（${listItems.length}）· 点击查看详情 / 问导游`),
              ...listItems.slice(0, 90).map(n => sideRowU(n, KIND_LABEL[n.kind] || n.kind))
            )
          }
          const panelStyle = { height: '372px', overflowY: 'auto', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: '10px', background: 'var(--dsw-alias-bg-layer-2)', padding: '10px', boxSizing: 'border-box' }
          let mainU = null
          if (mode === 'flow') {
            const flows = (uni.semantics && uni.semantics.flows) || []
            const blocks = flows.map((d, di) => {
              const prefix = `flow:${d.idx}:`
              const fNodes = uNodes.filter(n => n.kind === 'flow_step' && n.id.startsWith(prefix))
              const ids = new Set(fNodes.map(n => n.id))
              const fEdges = uEdges.filter(e => e.kind === 'flow_edge' && ids.has(e.from) && ids.has(e.to))
              const indeg = new Map(fNodes.map(n => [n.id, 0]))
              for (const e of fEdges) if (indeg.has(e.to)) indeg.set(e.to, indeg.get(e.to) + 1)
              const queue = fNodes.filter(n => !indeg.get(n.id)).map(n => n.id)
              const seen = new Set()
              const order = []
              while (queue.length) {
                const id = queue.shift()
                if (seen.has(id)) continue
                seen.add(id); order.push(id)
                for (const e of fEdges) if (e.from === id && indeg.has(e.to)) { indeg.set(e.to, indeg.get(e.to) - 1); if (indeg.get(e.to) === 0) queue.push(e.to) }
              }
              for (const n of fNodes) if (!seen.has(n.id)) order.push(n.id)
              const pill = (id, idx) => { const n = uById.get(id); if (!n) return null; return h('button', { key: id, title: n.title, onClick: () => selectUniNode(id), style: { ...btnStyle, padding: '3px 8px', fontSize: '11px', maxWidth: '210px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', borderColor: selNode && selNode.id === id ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-border-l2)', background: selNode && selNode.id === id ? 'var(--dsw-alias-bg-layer-2)' : 'var(--dsw-alias-bg-base)' } }, `${idx + 1}. ${pgShort(n.title, 22)}`) }
              return h('div', { key: 'fl' + di, style: { marginBottom: '10px' } },
                h('div', { style: { fontSize: '11px', fontWeight: 600, marginBottom: '4px', color: 'var(--dsw-alias-label-primary)' } }, '▶ ' + (d.title || '业务流程')),
                h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' } }, order.map((id, i) => h('span', { key: id, style: { display: 'inline-flex', alignItems: 'center', gap: '4px' } }, i > 0 ? h('span', { style: { color: 'var(--dsw-alias-label-secondary)', fontSize: '10px' } }, '→') : null, pill(id, i)))),
                h('div', { style: { marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '1px' } }, fEdges.slice(0, 30).map(e => { const a = uById.get(e.from), b = uById.get(e.to); return h('div', { key: e.id, style: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', lineHeight: 1.6 } }, `${pgShort(a ? a.title : e.from, 18)} → ${pgShort(b ? b.title : e.to, 18)}${e.label ? ' · ' + e.label : ''}`) }))
              )
            })
            mainU = h('div', { style: panelStyle }, blocks.length ? blocks : h('div', { style: T.note }, '设计文档中未解析到 Mermaid 流程图（flowchart）。'))
          } else if (mode === 'state') {
            const machines = (uni.semantics && uni.semantics.stateMachines) || []
            const blocks = machines.map((d, di) => {
              const prefix = `state:${d.idx}:`
              const stNodes = uNodes.filter(n => n.kind === 'state' && n.id.startsWith(prefix))
              const ids = new Set(stNodes.map(n => n.id))
              const trans = uEdges.filter(e => e.kind === 'transition' && ids.has(e.from) && ids.has(e.to))
              return h('div', { key: 'st' + di, style: { marginBottom: '10px' } },
                h('div', { style: { fontSize: '11px', fontWeight: 600, marginBottom: '4px' } }, '↻ ' + (d.title || '状态机')),
                h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px' } }, stNodes.map(n => h('button', { key: n.id, onClick: () => selectUniNode(n.id), style: { ...btnStyle, padding: '2px 8px', fontSize: '11px', borderColor: selNode && selNode.id === n.id ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-border-l2)', background: selNode && selNode.id === n.id ? 'var(--dsw-alias-bg-layer-2)' : 'var(--dsw-alias-bg-base)' } }, n.title))),
                h('div', { style: { marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '1px' } }, trans.slice(0, 24).map(e => { const a = uById.get(e.from), b = uById.get(e.to); return h('div', { key: e.id, style: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', lineHeight: 1.6 } }, `${a ? a.title : e.from} → ${b ? b.title : e.to}${e.label ? ' · ' + e.label : ''}`) }))
              )
            })
            mainU = h('div', { style: panelStyle }, blocks.length ? blocks : h('div', { style: T.note }, '设计文档中未解析到 stateDiagram 状态机。'))
          } else if (mode === 'er') {
            const ers = (uni.semantics && uni.semantics.erDiagrams) || []
            const erBlocks = ers.map((d, di) => {
              const prefix = `entity:${d.idx}:`
              const ents = uNodes.filter(n => n.kind === 'entity' && n.id.startsWith(prefix))
              const ids = new Set(ents.map(n => n.id))
              const rels = uEdges.filter(e => e.kind === 'er_relation' && ids.has(e.from) && ids.has(e.to))
              return h('div', { key: 'er' + di, style: { marginBottom: '8px' } },
                h('div', { style: { fontSize: '11px', fontWeight: 600, marginBottom: '4px' } }, '◇ ' + (d.title || 'ER')),
                h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px' } }, ents.map(n => h('button', { key: n.id, onClick: () => selectUniNode(n.id), style: { ...btnStyle, padding: '2px 8px', fontSize: '11px', borderColor: selNode && selNode.id === n.id ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-border-l2)', background: selNode && selNode.id === n.id ? 'var(--dsw-alias-bg-layer-2)' : 'var(--dsw-alias-bg-base)' } }, n.title))),
                h('div', { style: { marginTop: '4px' } }, rels.map(e => { const a = uById.get(e.from), b = uById.get(e.to); return h('div', { key: e.id, style: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', lineHeight: 1.6 } }, `${a ? a.title : e.from} —${e.label || ''}→ ${b ? b.title : e.to}${e.cardinality ? ' · ' + e.cardinality : ''}`) }))
              )
            })
            const dictEntities = uNodes.filter(n => n.kind === 'entity' && n.id.startsWith('entity:dict:'))
            const dictBlocks = dictEntities.map(ent => {
              const fields = uEdges.filter(e => e.kind === 'has_field' && e.from === ent.id).map(e => uById.get(e.to)).filter(Boolean)
              return h('div', { key: ent.id, style: { marginBottom: '8px' } },
                h('div', { style: { fontSize: '11px', fontWeight: 600, marginBottom: '3px', cursor: 'pointer' }, onClick: () => selectUniNode(ent.id) }, '▤ ' + ent.title),
                fields.length ? h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '3px' } }, fields.map(f => h('div', { key: f.id, onClick: () => selectUniNode(f.id), title: (f.meta && f.meta.constraint) || '', style: { fontSize: '10px', cursor: 'pointer', padding: '2px 5px', borderRadius: '5px', background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', border: selNode && selNode.id === f.id ? '1px solid var(--dsw-alias-brand-primary)' : '1px solid transparent' } }, `${f.title} : ${(f.meta && f.meta.type) || '—'}${(f.meta && f.meta.required && f.meta.required !== '✗' && f.meta.required !== '否') ? ' · 必填' : ''}`))) : h('div', { style: { ...T.sub, fontSize: '10px' } }, '（无字段）')
              )
            })
            mainU = h('div', { style: panelStyle },
              h('div', { style: { fontSize: '11px', fontWeight: 700, marginBottom: '4px' } }, 'ER 关系（来自设计文档）'), ...(erBlocks.length ? erBlocks : [h('div', { key: 'noer', style: T.note }, '未解析到 ER 图')]),
              h('div', { style: { fontSize: '11px', fontWeight: 700, margin: '8px 0 4px' } }, `数据字典（${dictEntities.length} 实体）`), ...(dictBlocks.length ? dictBlocks : [h('div', { key: 'nodict', style: T.note }, '未解析到数据字典字段表')])
            )
          } else if (mode === 'files') {
            const fg = uni.fileGraph || { nodes: [], links: [] }
            const fNodes = fg.nodes || [], fLinks = fg.links || []
            mainU = fNodes.length
              ? h(FileStarMap, { nodes: fNodes, links: fLinks, selectedId: selNode && selNode.kind === 'file' ? selNode.id : null, onSelect: selectUniNode, onOpen: goFile })
              : h('div', { style: { flex: '1 1 480px', minWidth: 0, ...T.note } }, '暂无文件依赖数据')
          }
          const semCounts = (uni.semantics && uni.semantics.counts) || {}
          uniStatus = h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '6px', fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } },
            h('span', null, `统一模型：${uni.summary.nodes} 节点 · ${uni.summary.edges} 边`),
            h('span', null, `流程 ${((uni.semantics && uni.semantics.flows) || []).length} 套 · 状态机 ${((uni.semantics && uni.semantics.stateMachines) || []).length} 套 · ER ${((uni.semantics && uni.semantics.erDiagrams) || []).length} 套 · 实体 ${semCounts.entity || 0} · 字段 ${semCounts.field || 0} · 接口 ${semCounts.interface || 0}`),
            h('span', null, `符号 ${uni.summary.symbols} · 文件 ${uni.summary.files} · 推断边已标 INFERRED`)
          )
          uniBody = h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '8px', alignItems: 'flex-start' } },
            mode === 'files' ? mainU : h('div', { style: { flex: '1 1 480px', minWidth: 0 } }, mainU),
            sideU
          )
        }
      }
      let body
      if (mode !== 'board') body = uniBody
      else if (err === 'no-graph') body = h('div', { style: { ...T.note, marginTop: '8px' } },
        h('div', null, '尚未生成项目图谱（graphify-out/graph.json 不存在）。'),
        h('div', { style: { marginTop: '4px', ...T.sub } }, '点右上角「生成图谱」会在本机运行 graphify extract . --code-only（纯 AST，不调用模型）。首次使用需先安装：uv tool install graphifyy'))
      else if (err) body = h('div', { style: { ...T.note, marginTop: '8px' } }, '图谱加载失败：' + err)
      else if (!data) body = h('div', { style: { ...T.sub, marginTop: '8px' } }, '加载图谱中…')
      else if (!data.nodes || !data.nodes.length) body = h('div', { style: { ...T.note, marginTop: '8px' } }, data.mode === 'task' ? '该任务的 scope 文件在图谱中没有命中节点（可能 scope 为空，或图谱尚未包含这些文件；可点「更新图谱」重建）。' : '图谱为空。')
      else body = h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '8px', alignItems: 'stretch' } },
        h('div', { style: { flex: '1 1 480px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '6px' } },
          overviewMain || h('div', { style: { border: '1px solid var(--dsw-alias-border-l1)', borderRadius: '10px', background: 'var(--dsw-alias-bg-layer-2)', height: '274px', overflow: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center' } }, svg),
          legend,
        ),
        h('div', { style: { flex: '0 0 300px', minWidth: '210px', maxHeight: '300px', overflowY: 'auto', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: '10px', background: 'var(--dsw-alias-bg-layer-1)', padding: '8px', boxSizing: 'border-box' } }, sideContent),
      )
      return h('div', { style: { ...T.card, padding: '10px 12px', marginBottom: '12px' } }, head, tabs, controls, mode === 'board' ? statusLine : uniStatus, syncLine, mode === 'board' ? matchList : null, body)
    }

    // 递归文件夹视图：任意层数；root 额外显示当前运行+总进度+对话
    function FolderView({ view, node, onOpen, onBack, syncOn, onToggleSync, onManualSync }) {
      const isRoot = node.kind === 'root'
      const ri = isRoot ? runInfo(view) : null
      const rt = ri ? (view.blueprint.tasks || []).find(t => t.id === ri.id) : null
      const [cin, setCin] = useState('')
      const [now, setNow] = useState(Date.now())
      useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(iv) }, [])
      const dynPct = (ch) => { const rec = view.tasks[ch.id] || {}; const st = rec.status || ch.status; if (st === 'done') return 100; if (st !== 'running') return 0; const t0 = rec.startedAt || (view.currentAction && view.currentAction.t0) || now; const bp = (view.blueprint.tasks || []).find(t => t.id === ch.id); const est = (bp && bp.estimateMinutes) || 5; const mins = Math.max(0.2, (now - t0) / 60000); const acts = ((view.artifacts || {})[ch.id] || []).length; const base = Math.min(60, acts * 6); const timePart = (1 - Math.exp(-mins / (est * 0.5))) * 40; return Math.min(95, Math.round(base + timePart)) }
      const sendToChat = (text) => {
        const tas = [...document.querySelectorAll('textarea')]
        const ta = tas.find(t => (t.placeholder || '').includes('发送')) || tas[0]
        if (!ta || !text.trim()) return
        const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set
        set.call(ta, text)
        ta.dispatchEvent(new Event('input', { bubbles: true }))
        const form = ta.closest('form')
        if (form && form.requestSubmit) form.requestSubmit()
        setCin('')
      }
      const folder = { border: '1px solid var(--dsw-alias-border-l1)', borderRadius: '16px', background: 'var(--dsw-alias-bg-layer-1)', padding: '10px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }
      const preview = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', width: '52px', height: '52px', borderRadius: '12px', background: 'var(--dsw-alias-bg-layer-2)', padding: '6px', boxSizing: 'border-box' }
      const card = (ch, fill) => h('div', { key: ch.id || ch.path, style: { ...T.tile, height: fill ? '100%' : 'clamp(120px, 16vh, 170px)', overflow: 'hidden', borderColor: ch.status === 'running' ? C.running : criticalSet(view).has(ch.id) ? C.warn : 'var(--dsw-alias-border-l1)' }, className: 'pb-card', onClick: () => onOpen(ch) },
        h('span', { style: T.tileNum }, ch.num != null ? ch.num : iconOf(ch)),
        h('div', { style: { ...T.tileTitle, display: 'flex', alignItems: 'center', gap: '6px' } }, iconOf(ch), h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, ch.title)),
        h('div', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' } }, ch.desc || (ch.stats && ch.stats.total ? `${ch.stats.done}/${ch.stats.total} 完成` : (ch.kind === 'file' ? ch.path : (ch.children || []).length + ' 项'))),
        h('div', { style: T.tileMeta }, h('span', { style: { ...T.dot, background: nodeColor(ch, view) }, className: ch.status === 'running' ? 'pb-led' : undefined }), ch.status ? si({ status: ch.status }).label : (ch.stats && ch.stats.total ? `${ch.stats.done}/${ch.stats.total}·${Math.round(ch.stats.done / ch.stats.total * 100)}%` : (ch.kind === 'file' ? '代码' : '文件夹'))),
        h('div', { style: { ...T.sub, fontSize: '10px' } }, metricsLine(ch, view)),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', marginTop: 'auto' } },
          h('div', { style: { ...T.track, flex: 1 } }, h('div', { className: ch.status === 'running' ? 'pb-run' : undefined, style: { height: '100%', width: dynPct(ch) + '%', background: nodeColor(ch, view), transition: 'width .6s ease' } })),
          h('span', { style: { ...T.sub, fontSize: '10px', fontVariantNumeric: 'tabular-nums' } }, dynPct(ch) + '%'),
        ),
      )
      const group = (title, pct, cards) => h('div', { style: { ...T.card, marginBottom: '14px', borderColor: 'var(--dsw-alias-border-l2)' } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' } }, h('span', { style: { ...T.greet, fontSize: '14px' } }, title), pct != null ? h('span', { style: T.pct }, pct + '%') : null),
        h('div', { style: { ...T.grid, gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '12px' } }, cards),
      )
      const secIds = (view.blueprint.sections || []).map(s => s.id)
      const adhoc = (view.blueprint.tasks || []).filter(t => !secIds.includes(t.sectionId)).sort((a, b) => ((view.tasks[a.id] || {}).startedAt || 0) - ((view.tasks[b.id] || {}).startedAt || 0))
      const titleOf = {}; (view.blueprint.tasks || []).forEach(t => { titleOf[t.id] = t.title })
      const dialogCell = (inGrid) => h(DialogBox, { view, node, isRoot, onOpen, inGrid })
      return h('div', { style: isRoot ? { ...T.wrap, overflow: 'auto', display: 'flex', flexDirection: 'column' } : T.wrap, className: 'pb-page' },
        h(TechStyle),
        !isRoot ? h('button', { style: T.back, onClick: onBack }, '← 返回上级') : null,
        h('div', { style: { ...T.greet, marginBottom: '6px' }, className: 'pb-hud' }, (node.num ? node.num + '号 · ' : '') + node.title),
        isRoot ? h('div', { style: { ...T.sub, marginBottom: '10px' }, className: 'pb-hud' }, `完成 ${(view.counts || {}).done || 0} · 进行 ${(view.counts || {}).running || 0} · 阻塞 ${(view.counts || {}).blocked || 0} · 未认领 ${(view.unclaimed || []).length} · 会话耗 ${fmtMs((view.sessionUsage || {}).elapsedMs)} · ${fmtTok((view.sessionUsage || {}).tokens)} tok`) : null,
        isRoot ? h(Proposals, { view }) : null,
        node.desc ? h('div', { style: { ...T.sub, marginBottom: '10px' } }, node.desc) : null,
        node.acceptance ? h('div', { style: { ...T.sub, marginBottom: '10px' } }, '验收：' + node.acceptance) : null,
        (node.kind === 'task' || node.kind === 'subtask') ? h('div', { style: { ...T.sub, marginBottom: '10px', color: 'var(--dsw-alias-label-primary)' } }, '本任务：' + metricsLine(node, view)) : null,
        h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gridAutoRows: 'clamp(80px, 10vh, 110px)', gap: '12px', marginBottom: '14px' } },
          dialogCell(true),
          h('div', { style: { gridColumn: 'span 2', gridRow: 'span 4', ...T.card, display: 'flex', flexDirection: 'column', minHeight: 0 } },
            h('h3', { style: T.h }, isRoot ? '零散任务（做过+当前·时间序）' : '当前层级子项'),
            h('div', { style: { flex: 1, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', alignContent: 'start' } },
              isRoot ? [
                    ...(view.currentAction ? [card({ kind: 'task', id: 'live', title: (view.nextIntent && view.nextIntent.text) || `${view.currentAction.tool}`, desc: '当前执行·非蓝图', status: 'running', stats: { done: 0, total: 1 }, children: [] })] : []),
                    ...(view.activity || []).slice(-12).reverse().map(a => card({ kind: 'task', id: a.callId, title: a.tool + (a.target ? ' ' + String(a.target).split(/[\\/]/).pop() : ''), desc: a.target, status: a.error ? 'blocked' : (a.t1 ? 'done' : 'running'), stats: { done: a.t1 ? 1 : 0, total: 1 }, children: [] })),
                    ...adhoc.map(t => card({ kind: 'task', id: t.id, title: t.title, desc: t.description, status: (view.tasks[t.id] || {}).status, stats: { done: (view.tasks[t.id] || {}).status === 'done' ? 1 : 0, total: 1 }, taskId: t.id, children: [] })),
              ] : (node.children || []).map(ch => card(ch)),
            ),
          ),
        ),
        isRoot
          ? h('div', null,
            h(ProjectGraph, { view, onOpen }),
            h('div', { style: { ...T.card, padding: '12px' } },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, h(Ring, { pct: blendedPct(view), color: (view.counts || {}).running > 0 ? C.running : C.done }), h('h3', { style: T.h }, '项目总览'), h('span', { style: { ...T.sub, fontSize: '10px' } }, '基线 V2.71'), h('span', { style: { ...T.sub, fontSize: '10px', marginLeft: 'auto', color: syncOn ? C.done : C.pending } }, syncOn ? (view.autoSync ? '⚡同步 ' + new Date(view.autoSync.at).toLocaleTimeString() + (view.autoSync.changed ? ' ·更新' + view.autoSync.changed : ' ·一致') : '⚡同步…') : '⏸同步关'), onManualSync ? h('button', { style: { ...T.back, marginBottom: 0, padding: '2px 8px' }, onClick: onManualSync, title: '立即同步' }, '🔄') : null, onToggleSync ? h('button', { style: { ...T.back, marginBottom: 0, padding: '2px 8px' }, onClick: onToggleSync }, syncOn ? '关同步' : '开同步') : null),
              h('div', { style: { display: 'flex', gap: '14px', flexWrap: 'wrap', marginTop: '8px', padding: '8px', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: '8px', background: 'var(--dsw-alias-bg-layer-2)' } }, (() => {
                const tm = view.taskMetrics || {}; let rMs = 0, rTok = 0, eMs = 0, eTok = 0
                for (const t of view.blueprint.tasks || []) { const x = tm[t.id] || {}; if (x.elapsedMs) rMs += x.elapsedMs; else eMs += (t.estimateMinutes || 10) * 60000; if (x.tokensUsed) rTok += x.tokensUsed; else eTok += (x.tokensEst || 0) }
                return [
                  h('span', { style: { ...T.sub, fontSize: '12px', color: 'var(--dsw-alias-label-primary)' } }, '⏱ 总用时 ' + fmtMs(rMs + eMs)),
                  h('span', { style: { ...T.sub, fontSize: '12px', color: 'var(--dsw-alias-label-primary)' } }, '🪙 总TOKEN ' + fmtTok(rTok + eTok)),
                  h('span', { style: { ...T.sub, fontSize: '10px' } }, '实耗 ' + fmtMs(rMs) + ' / ' + fmtTok(rTok) + ' tok · 其余为估算'),
                ]
              })()),
              h(OverallBar, { view }),
              h('div', { style: { ...T.sub, marginTop: '6px' } }, `完成 ${(view.counts || {}).done || 0} · 进行 ${(view.counts || {}).running || 0} · 阻塞 ${(view.counts || {}).blocked || 0} · 未认领 ${(view.unclaimed || []).length}`),
              h('details', { style: { marginTop: '8px' } },
                h('summary', { style: { ...T.sub, fontSize: '10px', cursor: 'pointer' } }, '任务流程图 · 燃尽图（原小工具，已折叠）'),
                h('div', { style: { display: 'flex', gap: '16px', alignItems: 'center', marginTop: '6px', flexWrap: 'wrap' } },
                  h('div', null, h('div', { style: { ...T.sub, fontSize: '10px' } }, '还剩几个任务没做（越低越好）'), h(Spark, { pts: burn(view).pts, total: burn(view).total })),
                  h(Flow, { view }),
                ),
              ),
              h(Proposals, { view }),
              h('div', { style: { marginTop: '12px' } },
                (node.children || []).filter(s => s.kind === 'section').map(sec => group(sec.title, sec.stats && sec.stats.total ? Math.round(sec.stats.done / sec.stats.total * 100) : null, (sec.children || []).map(ch => card(ch)))),
              ),
            ),
          )
          : null,
        (node.kind === 'task') ? h('div', { style: { ...T.card, marginTop: '8px' } },
          h('h3', { style: T.h }, '执行历史'),
          h('div', { style: { ...T.sub, fontSize: '11px' } }, ((view.artifacts || {})[node.id] || []).map(a => a.path).join(' → ') || '（本会话暂无产物记录）'),
          (node.spinSeq && node.spinSeq.length) ? h('div', { style: { ...T.note, marginTop: '6px', color: C.warn } }, '⚠ 打转：' + node.spinSeq.map(s => s.tool + ' ' + s.target).join(' → ')) : null,
          (view.tasks[node.id] || {}).status === 'done' ? h('button', { style: { ...T.back, marginTop: '6px' }, onClick: () => fetch('/project-board/api/reopen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ root: view.cwd, taskId: node.id }) }).then(() => location.reload()) }, '人工重开（done→running）') : null,
          h('button', { style: { ...T.back, marginTop: '6px', marginLeft: '6px' }, onClick: () => { const t = prompt('修改任务标题', node.title); if (t) fetch('/project-board/api/task-edit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ root: view.cwd, taskId: node.id, title: t }) }).then(() => location.reload()) } }, '编辑标题'),
        ) : null,

      )
    }

    // 主屏：好看的扁平卡片网格（编号任务+概要+ETA+绿色进度），点任务下钻代码、点📂看架构
    function CardGrid({ view, onTask, onProject }) {
      const bp = view.blueprint
      const numOf = {}
      ;(bp.tasks || []).forEach((t, i) => { numOf[t.id] = i + 1 })
      return h('div', { style: T.wrap },
        h('div', { style: { marginBottom: '14px' } },
          h('div', { style: { ...T.greet, marginBottom: '6px' } }, bp.project ? bp.project.name : '项目'),
          h(OverallBar, { view }),
        ),
        h('div', { style: T.grid },
          h('div', { style: { ...T.tile, borderColor: 'var(--dsw-alias-brand-primary)' }, onClick: goChat },
            h('span', { style: T.tileNum }, '0'),
            h('div', { style: T.tileTitle }, '💬 对话'),
            h('div', { style: T.tileMeta }, '需要输入时打开，回到当前对话'),
          ),
          h('div', { style: T.tile, onClick: onProject },
            h('span', { style: T.tileNum }, '📂'),
            h('div', { style: T.tileTitle }, '项目代码·架构'),
            h('div', { style: T.tileMeta }, '按板块/功能下钻浏览'),
          ),
          (bp.tasks || []).map(t => {
            const rt = view.tasks[t.id] || {}
            const s = si(rt)
            const te = (view.taskEta || {})[t.id]
            const sec = (bp.sections || []).find(x => x.id === t.sectionId)
            return h('div', { key: t.id, style: T.tile, onClick: () => onTask(t.id) },
              h('span', { style: T.tileNum }, numOf[t.id]),
              h('div', { style: T.tileTitle }, t.title),
              h('div', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' } }, t.description || t.acceptance || ''),
              h('div', { style: T.tileMeta }, h('span', { style: { ...T.dot, background: s.color } }), s.label, sec ? h('span', null, '· ' + sec.title) : null),
              h('div', { style: { ...T.tileMeta, marginTop: 'auto' } }, h('span', null, 'ETA ' + (rt.status === 'done' ? '0' : fmtMs(te && te.ms)))),
              h('div', { style: T.track }, h('div', { style: { height: '100%', width: (rt.status === 'done' ? 100 : rt.status === 'running' ? (runInfo(view) || { frac: .1 }).frac * 100 : 0) + '%', background: rt.status === 'done' ? C.done : s.color } })),
            )
          }),
        ),
      )
    }

    function BoardPage(props) {
      useTick(3000)
      const view = props.useProjection('projectBoard')
      const [stack, setStack] = useState([])
      const [autoMap, setAutoMap] = useState(null)
      const [lastSync, setLastSync] = useState(null)
      const [syncOn, setSyncOn] = useState(() => { try { return localStorage.getItem('pb-sync') !== '0' } catch { return true } })
      const doSync = () => fetch('/project-board/api/auto-sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ root: view.cwd }) }).then(r => r.json()).then(d => { if (d && d.statuses) setAutoMap(d.statuses); setLastSync({ at: Date.now(), changed: d && d.changed }) }).catch(() => {})
      const toggleSync = () => setSyncOn(v => { const nv = !v; try { localStorage.setItem('pb-sync', nv ? '1' : '0') } catch {} fetch('/project-board/api/sync-config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ root: view.cwd, enabled: nv }) }).catch(() => {}); return nv })
      useEffect(() => {
        if (!view || !view.cwd || !syncOn) return
        doSync()
        const iv = setInterval(doSync, 20000)
        return () => clearInterval(iv)
      }, [view && view.cwd, syncOn])
      useEffect(() => {
        let seat = null, origParent = null, origNext = null
        const move = () => {
          const slot = document.getElementById('pb-composer-slot')
          const s = seat || document.querySelector('[data-composer-seat]')
          if (slot && s && s.parentNode !== slot) {
            if (!seat) { seat = s; origParent = s.parentNode; origNext = s.nextSibling }
            slot.appendChild(s)
          }
        }
        move()
        const iv = setInterval(move, 600)
        return () => { clearInterval(iv); if (seat && origParent) origParent.insertBefore(seat, origNext) }
      }, [])
      if (!view || !view.blueprint) return h('div', { style: T.empty },
        h('div', { style: { marginBottom: '10px' } }, '暂无项目蓝图。'),
        h('button', { style: T.back, onClick: () => fetch('/project-board/api/auto-init', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ root: (view && view.cwd) || undefined }) }).then(() => location.reload()) }, '⚡ 无模型自动建板（扫描仓库）'),
        h('div', { style: { ...T.sub, marginTop: '8px' } }, '或让 Agent 用 project_init 生成／手写 .dsh-project/blueprint.json 后刷新。'),
      )
      const effView = autoMap ? { ...view, autoSync: lastSync, tasks: Object.fromEntries(Object.entries(view.tasks || {}).map(([id, t]) => [id, autoMap[id] ? { ...t, status: autoMap[id] } : t])) } : { ...view, autoSync: lastSync }
      const tree = buildTree(effView, false)
      const syncProps = { syncOn, onToggleSync: toggleSync, onManualSync: doSync }
      if (!stack.length) return h(FolderView, { view: effView, node: tree, ...syncProps, onOpen: (ch) => setStack([ch]), onBack: () => setStack([]) })
      const node = stack[stack.length - 1]
      if (node.kind === 'file') return h(CodeView, { view: effView, node, onBack: () => setStack(stack.slice(0, -1)) })
      return h(FolderView, { view: effView, node, ...syncProps, onOpen: (ch) => setStack([...stack, ch]), onBack: () => setStack(stack.slice(0, -1)) })
    }

    function Ring({ pct, color }) {
      const r = 13, C = 2 * Math.PI * r
      return h('svg', { width: 34, height: 34, viewBox: '0 0 34 34', className: 'pb-ring', style: { flexShrink: 0 } },
        h('circle', { cx: 17, cy: 17, r, fill: 'none', stroke: 'var(--dsw-alias-bg-layer-2)', strokeWidth: 4 }),
        h('circle', { cx: 17, cy: 17, r, fill: 'none', stroke: color, strokeWidth: 4, strokeLinecap: 'round', strokeDasharray: `${(pct / 100) * C} ${C}`, transform: 'rotate(-90 17 17)' }),
        h('text', { x: 17, y: 17, textAnchor: 'middle', dominantBaseline: 'central', fontSize: 9, fontWeight: 700, fill: 'var(--dsw-alias-label-primary)', style: { fontVariantNumeric: 'tabular-nums' } }, pct),
      )
    }

    function DockStrip(props) {
      useTick(3000)
      const view = props.useProjection('projectBoard')
      if (!view || !view.blueprint) return null
      const c = view.counts || { total: 0, done: 0, running: 0 }
      const pct = blendedPct(view)
      const runId = Object.keys(view.tasks).find(id => view.tasks[id].status === 'running')
      const rt = runId ? (view.blueprint.tasks || []).find(t => t.id === runId) : null
      const color = c.running > 0 ? C.running : pct >= 100 ? C.done : C.running
      const agg = Object.values(view.taskMetrics || {}).reduce((a, x) => ({ elapsed: a.elapsed + (x.elapsedMs || 0), used: a.used + (x.tokensUsed || 0), est: a.est + (x.tokensEst || 0) }), { elapsed: 0, used: 0, est: 0 })
      return h('div', { style: { display: 'flex', justifyContent: 'center', padding: '6px 12px' } },
        h(TechStyle),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', width: '100%', maxWidth: '560px', padding: '8px 14px', borderRadius: '14px', border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)', boxShadow: '0 1px 4px rgba(0,0,0,.25)' } },
          h(Ring, { pct, color }),
          h('div', { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' } },
            h('span', { style: { fontSize: '12px', fontWeight: 600, color: 'var(--dsw-alias-label-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, rt ? '⠋ ' + rt.title : (pct >= 100 ? '✓ 全部完成' : '待命')),
            h('span', { style: { fontSize: '10px', color: 'var(--dsw-alias-label-secondary)', whiteSpace: 'nowrap' } }, `耗 ${fmtMs(agg.elapsed)} · ${fmtTok(agg.used)} tok · 估 ${fmtTok(agg.est)} tok`),
          ),
          h('span', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)', whiteSpace: 'nowrap' } }, `${c.done}/${c.total} · 还需 ` + fmtMs(view.eta && view.eta.ms)),
        ),
      )
    }

    const Icon = ({ size }) => h('svg', { width: size || 16, height: size || 16, viewBox: '0 0 16 16', 'aria-hidden': true },
      h('rect', { x: 1, y: 1, width: 6, height: 14, rx: 1, fill: 'currentColor', opacity: .9 }),
      h('rect', { x: 9, y: 1, width: 6, height: 6, rx: 1, fill: 'currentColor', opacity: .5 }),
      h('rect', { x: 9, y: 9, width: 6, height: 6, rx: 1, fill: 'currentColor', opacity: .5 }))

    return {
      inject: ['slots', 'layout'],
      apply(ctx) {
        // embed 模式（?pbembed=1）：shell 已只渲染真实对话主栏，插件唔注册看板、唔加隐藏 CSS
        if (new URLSearchParams(location.search).has('pbembed')) return
        // web 版文件夹按钮（reveal-in-folder 无桌面桥接）→ 改开右栏文件浏览
        const onDirClick = (e) => {
          const wrap = e.target.closest && e.target.closest('[data-open-target="directory"]')
          if (!wrap) return
          const btn = e.target.closest('button')
          if (!btn || btn.getAttribute('aria-haspopup') === 'menu') return
          e.preventDefault()
          e.stopPropagation()
          ctx.layout.openRightbar(true, false)
        }
        document.addEventListener('click', onDirClick, true)
        goChat = () => {
          // 切换到「对话」视图（放大聊天）：优先点击头部页签，回退 selectPanel
          try {
            const els = Array.from(document.querySelectorAll('button, [role="tab"], a'))
            const tab = els.find(e => (e.textContent || '').trim() === '对话' && e.offsetParent)
            if (tab) { tab.click(); return }
          } catch {}
          ctx.layout.selectPanel('conversation')
        }
        // 合二为一：看板作为对话默认视图，内含真实对话+输入；底部独立 composer/dock 于看板激活时隐藏
        ctx.slots.inject('conversation.view', () => ctx.slots.register({ name: 'conversation.view', id: 'project-board', order: -1, label: () => '看板' }, BoardPage))
      },
    }
  },
})
