/**
 * 项目图谱（Graphify 只读接入，项目四 · 图谱板块）
 *
 * 不进入任务状态机、不写蓝图 / 会话事件。只读 <root>/graphify-out/graph.json，
 * 给看板返回裁剪后的子图：
 *  - 全项目总览：与「项目总览」同源同序的板块图（每个蓝图板块一个气泡）；
 *    代码归属优先取设计文档解析出的模块→路径索引（design-docs.js），
 *    其次任务 scope / region.codeRoots，未归属代码进「其他」气泡。
 *  - 任务视图：任务 scope 文件命中的代码节点 + 1-hop 影响面
 *
 * 路由：
 *  GET  /project-board/api/graph?root=&taskId=&files=
 *  POST /project-board/api/graph-refresh  { root }
 */
import { readFileSync, existsSync, statSync } from 'node:fs'
import { join, resolve, relative, isAbsolute } from 'node:path'
import { spawn } from 'node:child_process'
import { homedir } from 'node:os'
import { parseDesignDocs, normPath, trimPrefix, pathsOverlap, fileInModulePath, sectionModuleWeights, modulesForFile } from './design-docs.js'

const MAX_OVERVIEW_LINKS = 160
const MAX_NODES = 150
const MAX_EDGES = 400
const MAX_SEEDS = 80

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(body)
}

function query(req) {
  try {
    return new URL(req.url, 'http://localhost').searchParams
  } catch {
    return new URLSearchParams()
  }
}

function sameOrigin(req) {
  const origin = req.headers.origin
  if (!origin) return true
  try {
    return new URL(origin).host === req.headers.host
  } catch {
    return false
  }
}

function readBody(req) {
  return new Promise((done, reject) => {
    let data = ''
    req.on('data', (c) => { data += c; if (data.length > 1e6) reject(new Error('body-too-large')) })
    req.on('end', () => { try { done(JSON.parse(data || '{}')) } catch { done({}) } })
    req.on('error', reject)
  })
}

export const norm = (p) => String(p == null ? '' : p).replace(/\\/g, '/').replace(/^\.\//, '')

const parseLine = (loc) => {
  const m = String(loc == null ? '' : loc).match(/L(\d+)/)
  return m ? Number(m[1]) : null
}

export function graphFile(root) {
  return join(root, 'graphify-out', 'graph.json')
}

/** 读取 graph.json；缺文件返回 null，解析失败抛错。 */
export function loadGraph(root) {
  const file = graphFile(root)
  if (!existsSync(file)) return null
  const st = statSync(file)
  const data = JSON.parse(readFileSync(file, 'utf8'))
  return { file, mtimeMs: st.mtimeMs, size: st.size, data }
}

/** scope 命中：精确文件，或目录前缀（scope 以 / 结尾或本身就是目录前缀）。 */
export function matchesScope(file, scope) {
  const f = norm(file)
  if (!f) return false
  for (const raw of scope || []) {
    const s = norm(String(raw == null ? '' : raw).split(':')[0])
    if (!s) continue
    if (f === s) return true
    const prefix = s.endsWith('/') ? s : s + '/'
    if (f.startsWith(prefix)) return true
  }
  return false
}

/** 源文件是否在图谱生成之后被改过（过期提示，只抽查图中出现过的文件）。 */
export function staleInfo(root, graph) {
  const cutoff = graph.mtimeMs
  const seen = new Set()
  let newer = 0
  let checked = 0
  const rootAbs = resolve(root)
  for (const n of graph.data.nodes || []) {
    const f = n.source_file ? norm(n.source_file) : ''
    if (!f || seen.has(f)) continue
    seen.add(f)
    const abs = resolve(root, f)
    const rel = relative(rootAbs, abs)
    if (rel.startsWith('..') || isAbsolute(rel)) continue
    try {
      const st = statSync(abs)
      checked++
      if (st.mtimeMs > cutoff + 1000) newer++
    } catch { /* 文件已删：不计入过期 */ }
  }
  return { stale: newer > 0, newerFiles: newer, checkedFiles: checked }
}

function readBlueprint(root) {
  try {
    return JSON.parse(readFileSync(join(root, '.dsh-project', 'blueprint.json'), 'utf8'))
  } catch {
    return null
  }
}

function summarize(graph) {
  const d = graph.data
  const nodes = d.nodes || []
  const links = d.links || d.edges || []
  const files = new Set()
  for (const n of nodes) if (n.source_file) files.add(norm(n.source_file))
  const comms = new Set()
  for (const n of nodes) if (n.community != null) comms.add(String(n.community))
  return {
    nodes: nodes.length,
    links: links.length,
    files: files.size,
    communities: comms.size,
    graphifyVersion: (d.graph && d.graph.graphify_version) || null,
  }
}

function basePayload(graph, extra) {
  const st = extra.root ? staleInfo(extra.root, graph) : { stale: false, newerFiles: 0, checkedFiles: 0 }
  const docIndex = extra.root ? parseDesignDocs(extra.root) : { docsCount: 0, docsDigest: null, maxMtimeMs: 0, modules: [] }
  const docStale = docIndex.docsCount > 0 && docIndex.maxMtimeMs > graph.mtimeMs + 1000
  return {
    ok: true,
    updatedAt: graph.mtimeMs,
    stale: st.stale,
    newerFiles: st.newerFiles,
    checkedFiles: st.checkedFiles,
    docStale,
    designDocs: {
      count: docIndex.docsCount,
      modules: docIndex.modules.length,
      digest: docIndex.docsDigest,
      updatedAt: docIndex.maxMtimeMs || null,
      stale: docStale,
    },
    summary: summarize(graph),
    ...extra.payload,
  }
}

/**
 * 总览：与「项目总览」同构的板块图。
 * 可见板块规则与客户端 buildTree 一致（至少有一个任务的 section，顺序沿用蓝图）；
 * 每板块一个气泡（无代码也为空气泡），代码归属优先设计文档模块路径，其次任务 scope / region.codeRoots。
 */
function buildOverview(graph, root) {
  const d = graph.data
  const rawNodes = d.nodes || []
  const rawLinks = d.links || d.edges || []
  const bp = readBlueprint(root)
  const allTasks = bp && Array.isArray(bp.tasks) ? bp.tasks : []
  const regions = (bp && bp.layout && Array.isArray(bp.layout.regions)) ? bp.layout.regions : []
  const docIndex = parseDesignDocs(root)
  const weights = sectionModuleWeights(bp, docIndex.modules)
  const visible = (bp && Array.isArray(bp.sections) ? bp.sections : [])
    .map((s) => ({ s, tasks: allTasks.filter((t) => t.sectionId === s.id) }))
    .filter((x) => x.tasks.length > 0)
  const visibleWeights = new Map(visible.map((x) => [x.s.id, weights.get(x.s.id) || new Map()]))

  const contentPath = (n) => (n.source_file ? norm(n.source_file) : '')
  const files = []
  for (const n of rawNodes) {
    if (n.external) continue
    const f = contentPath(n)
    if (f && !files.includes(f)) files.push(f)
  }
  const assignFile = (file) => {
    const fileMods = modulesForFile(file, docIndex.modules)
    let best = null
    visible.forEach((x) => {
      const map = visibleWeights.get(x.s.id)
      let docScore = 0
      for (const id of fileMods) if (map.has(id)) docScore = Math.max(docScore, map.get(id))
      const scopes = new Set()
      for (const t of x.tasks) for (const raw of t.scope || []) {
        const p = trimPrefix(String(raw == null ? '' : raw).split(':')[0])
        if (p) scopes.add(p)
      }
      let exact = 0
      let dirScore = 0
      for (const p of scopes) {
        if (p === file) exact = 1
        else if (file.startsWith(p + '/')) dirScore = Math.max(dirScore, 3 + Math.min(3, p.length / 12))
      }
      let regionScore = 0
      for (const r of regions) {
        if (!(r.sectionIds || []).includes(x.s.id)) continue
        for (const raw of r.codeRoots || []) {
          const cr = trimPrefix(raw)
          if (cr && (cr === file || file.startsWith(cr + '/'))) regionScore = Math.max(regionScore, 2)
        }
      }
      const score = docScore + (exact ? 12 : 0) + dirScore + regionScore
      if (score > 0 && (!best || score > best.score)) best = { sectionId: x.s.id, score }
    })
    return best
  }
  const ownedBy = new Map()
  for (const f of files) ownedBy.set(f, assignFile(f))
  // 同目录继承：未被 scope / 文档直接命中的文件（如测试）跟随同目录已被归属的文件
  for (const f of files) {
    if (ownedBy.get(f)) continue
    const dir = f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : ''
    const sibling = files.find((g) => {
      if (g === f || !ownedBy.get(g)) return false
      if (!dir) return !g.includes('/')
      return g.startsWith(dir + '/') && !g.slice(dir.length + 1).includes('/')
    })
    if (sibling) ownedBy.set(f, ownedBy.get(sibling))
  }
  const EXTRA = '__other__'
  const sectionNodes = new Map(visible.map((x) => [x.s.id, []]))
  const otherNodes = []
  for (const n of rawNodes) {
    if (n.external) continue
    const own = ownedBy.get(contentPath(n))
    if (own && sectionNodes.has(own.sectionId)) sectionNodes.get(own.sectionId).push(n)
    else otherNodes.push(n)
  }
  const makeBubble = (id, label, list, extra = {}) => {
    const fset = new Set()
    for (const n of list) { const f = contentPath(n); if (f) fset.add(f) }
    const samples = list
      .filter((n) => n.source_file)
      .slice()
      .sort((a, b) => (a.source_file || '').localeCompare(b.source_file || ''))
      .slice(0, 6)
      .map((n) => ({ label: n.label || n.id, file: norm(n.source_file), line: parseLine(n.source_location) }))
    return {
      id, kind: 'section', label,
      size: list.length,
      files: fset.size,
      fileList: [...fset].slice(0, 24),
      sample: samples,
      ...extra,
    }
  }
  const moduleTitle = new Map(docIndex.modules.map((m) => [m.id, m.title]))
  const nodes = visible.map((x) => makeBubble('s:' + x.s.id, x.s.title || x.s.id, sectionNodes.get(x.s.id), {
    sectionId: x.s.id,
    taskCount: x.tasks.length,
    modules: [...visibleWeights.get(x.s.id).keys()].sort().map((id) => ({ id, title: moduleTitle.get(id) || id })),
  }))
  if (otherNodes.length) {
    nodes.push(makeBubble('s:' + EXTRA, '其他 · 未归属代码', otherNodes, {
      sectionId: EXTRA, taskCount: 0, modules: [], other: true,
    }))
  }
  const groupOf = new Map()
  for (const [sec, list] of sectionNodes) for (const n of list) groupOf.set(n.id, 's:' + sec)
  for (const n of otherNodes) groupOf.set(n.id, 's:' + EXTRA)
  const agg = new Map()
  for (const l of rawLinks) {
    if (l.relation === 'contains') continue
    const a = groupOf.get(l.source)
    const b = groupOf.get(l.target)
    if (!a || !b || a === b) continue
    const [x, y] = a < b ? [a, b] : [b, a]
    const key = x + '|' + y
    let e = agg.get(key)
    if (!e) { e = { a: x, b: y, count: 0, conf: new Set(), rels: new Set() }; agg.set(key, e) }
    e.count++
    e.conf.add(l.confidence || 'EXTRACTED')
    if (l.relation) e.rels.add(l.relation)
  }
  const links = [...agg.values()]
    .sort((p, q) => q.count - p.count)
    .slice(0, MAX_OVERVIEW_LINKS)
    .map((e) => ({
      source: e.a,
      target: e.b,
      relation: [...e.rels].slice(0, 4).join(','),
      confidence: e.conf.size === 1 ? [...e.conf][0] : 'MIXED',
      count: e.count,
    }))
  return basePayload(graph, {
    root,
    payload: {
      mode: 'overview',
      by: 'section',
      focus: null,
      nodes,
      links,
      truncated: false,
      sectionModules: Object.fromEntries(visible.map((x) => [x.s.id, [...visibleWeights.get(x.s.id).keys()].sort()])),
    },
  })
}

function readBlueprintTasks(root) {
  const bp = readBlueprint(root)
  return bp && Array.isArray(bp.tasks) ? bp.tasks : []
}

/** 任务视图：scope 命中节点 + 1-hop 影响面子图。 */
function buildTaskGraph(graph, root, taskId, filesParam) {
  const d = graph.data
  const rawNodes = d.nodes || []
  const rawLinks = d.links || d.edges || []

  const allById = new Map()
  for (const n of rawNodes) allById.set(n.id, n)

  const extraFiles = String(filesParam || '').split(/[|,]/).map((s) => norm(s.trim())).filter(Boolean)
  let title = ''
  let scope = []
  if (taskId) {
    const task = readBlueprintTasks(root).find((t) => t.id === taskId)
    if (task) {
      title = task.title || taskId
      scope = (task.scope || []).map((s) => norm(String(s).split(':')[0])).filter(Boolean)
    } else {
      title = taskId
    }
  }
  scope = [...new Set([...scope, ...extraFiles])]

  const seedIds = []
  for (const n of rawNodes) {
    if (n.external || !n.source_file) continue
    if (matchesScope(n.source_file, scope)) seedIds.push(n.id)
  }
  seedIds.sort()
  const seeds = new Set(seedIds.slice(0, MAX_SEEDS))

  const adjacency = new Map()
  const addAdj = (a, b) => {
    if (!adjacency.has(a)) adjacency.set(a, new Set())
    adjacency.get(a).add(b)
  }
  for (const l of rawLinks) {
    if (l.relation === 'contains') continue
    if (!allById.has(l.source) || !allById.has(l.target)) continue
    addAdj(l.source, l.target)
    addAdj(l.target, l.source)
  }

  const included = new Set(seeds)
  for (const id of [...seeds]) {
    for (const nb of adjacency.get(id) || []) {
      if (included.size >= MAX_NODES) break
      const nbNode = allById.get(nb)
      if (!nbNode || nbNode.external) continue
      included.add(nb)
    }
  }

  const nodes = []
  for (const id of included) {
    const n = allById.get(id)
    if (!n) continue
    nodes.push({
      id: n.id,
      label: n.label || n.id,
      file: n.source_file ? norm(n.source_file) : '',
      line: parseLine(n.source_location),
      community: n.community != null ? String(n.community) : null,
      kind: n._callable ? 'symbol' : 'concept',
      focus: seeds.has(n.id),
      hop: seeds.has(n.id) ? 0 : 1,
    })
  }
  const links = []
  for (const l of rawLinks) {
    if (l.relation === 'contains') continue
    if (!included.has(l.source) || !included.has(l.target)) continue
    if (links.length >= MAX_EDGES) break
    links.push({
      source: l.source,
      target: l.target,
      relation: l.relation || 'relates',
      confidence: l.confidence || 'EXTRACTED',
      confidence_score: l.confidence_score != null ? l.confidence_score : null,
      file: l.source_file ? norm(l.source_file) : '',
      line: parseLine(l.source_location),
      count: 1 + (Array.isArray(l.also_seen) ? l.also_seen.length : 0),
    })
  }

  return basePayload(graph, {
    root,
    payload: {
      mode: 'task',
      focus: {
        taskId: taskId || null,
        title,
        scopeFiles: scope,
        matched: seeds.size,
        matchedTotal: seedIds.length,
        includedNodes: nodes.length,
        totalNodes: rawNodes.filter((n) => !n.external).length,
      },
      nodes,
      links,
      truncated: seedIds.length > MAX_SEEDS || included.size >= MAX_NODES || links.length >= MAX_EDGES,
    },
  })
}

export function buildGraphPayload(root, graph, opts = {}) {
  const taskId = opts.taskId || ''
  const filesParam = opts.filesParam || ''
  if (taskId || filesParam) return buildTaskGraph(graph, root, taskId, filesParam)
  return buildOverview(graph, root)
}

/* ---------------- 重新提取（graphify extract . --code-only） ---------------- */

let extracting = false

export function findGraphifyBin() {
  const candidates = []
  if (process.env.GRAPHIFY_BIN) candidates.push(process.env.GRAPHIFY_BIN)
  if (process.platform === 'win32') {
    candidates.push(join(process.env.USERPROFILE || homedir(), '.local', 'bin', 'graphify.exe'))
  }
  for (const c of candidates) if (existsSync(c)) return c
  return process.platform === 'win32' ? 'graphify.exe' : 'graphify'
}

function runGraphify(root) {
  return new Promise((done) => {
    let child
    let out = ''
    let err = ''
    let settled = false
    const finish = (result) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      done(result)
    }
    const timer = setTimeout(() => {
      try { child && child.kill() } catch {}
      finish({ ok: false, code: -1, stdout: out.slice(-4000), stderr: err.slice(-4000), error: 'timeout' })
    }, 180000)
    try {
      child = spawn(findGraphifyBin(), ['extract', '.', '--code-only'], {
        cwd: root, windowsHide: true, env: { ...process.env },
      })
    } catch (e) {
      finish({ ok: false, code: -1, stdout: '', stderr: '', error: String((e && e.message) || e) })
      return
    }
    child.stdout.on('data', (c) => { out = (out + c).slice(-8000) })
    child.stderr.on('data', (c) => { err = (err + c).slice(-8000) })
    child.on('error', (e) => finish({ ok: false, code: -1, stdout: out.slice(-4000), stderr: err.slice(-4000), error: String((e && e.message) || e) }))
    child.on('close', (code) => finish({ ok: code === 0, code, stdout: out.slice(-4000), stderr: err.slice(-4000) }))
  })
}

export function registerGraphRoutes(ctx) {
  const reg = (path, handler) => ctx.effect(() => {
    try {
      return ctx.webServer.register({ kind: 'exact', path, handler })
    } catch {
      return () => {}
    }
  })

  reg('/project-board/api/graph', (req, res) => {
    if (!sameOrigin(req)) return sendJson(res, 403, { error: 'cross-origin' })
    const q = query(req)
    const root = q.get('root')
    if (!root) return sendJson(res, 400, { error: 'missing-root' })
    if (!existsSync(root)) return sendJson(res, 400, { error: 'bad-root' })
    let graph
    try { graph = loadGraph(root) } catch (e) {
      return sendJson(res, 200, { ok: false, error: 'parse-error', message: String((e && e.message) || e) })
    }
    if (!graph) return sendJson(res, 200, { ok: false, error: 'no-graph' })
    try {
      return sendJson(res, 200, buildGraphPayload(root, graph, {
        taskId: q.get('taskId') || '',
        filesParam: q.get('files') || '',
      }))
    } catch (e) {
      return sendJson(res, 500, { error: 'graph-failed', message: String((e && e.message) || e) })
    }
  })

  reg('/project-board/api/graph-refresh', async (req, res) => {
    if (!sameOrigin(req)) return sendJson(res, 403, { error: 'cross-origin' })
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method-not-allowed' })
    const body = await readBody(req)
    const root = body.root
    if (!root || !existsSync(root)) return sendJson(res, 400, { error: 'bad-root' })
    if (extracting) return sendJson(res, 409, { error: 'extracting' })
    extracting = true
    try {
      const r = await runGraphify(root)
      let updatedAt = null
      let summary = null
      try {
        const g = loadGraph(root)
        if (g) { updatedAt = g.mtimeMs; summary = summarize(g) }
      } catch {}
      return sendJson(res, 200, { ...r, updatedAt, summary })
    } finally {
      extracting = false
    }
  })
}
