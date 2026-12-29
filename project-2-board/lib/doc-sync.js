/**
 * 三方同步器：设计文档结果 + 真实文件夹结构 + 项目蓝图（DPV-UVM-019 §3）
 *
 * - 解析设计文档得到模块（MOD）与文档任务（t-xxx）
 * - 扫描真实文件夹结构，对齐「文档预期路径 / 实际文件」
 * - 与现有蓝图比较：补齐文档定义但蓝图缺失的任务/板块、按真实文件补全 scope
 * - 已确认蓝图不直接覆盖，只写 proposals 待人工批准；未确认蓝图直接落盘
 *
 * 路由：POST /project-board/api/doc-sync  { root }
 * 工具：project_sync
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { join, basename, relative, resolve, isAbsolute } from 'node:path'
import {
  parseDesignDocs, normPath, trimPrefix, pathsOverlap, sectionModuleWeights,
} from './design-docs.js'
import { computeDigest, validateBlueprint, defaultLayout } from '../../contracts/validator.js'

export const SCAN_IGNORE = new Set([
  '.git', 'node_modules', '.dsh-project', 'graphify-out', 'dist', 'dist-publish', 'build', 'out',
  'coverage', '.next', '.cache', '.turbo', '.venv', '__pycache__',
])

export function scanFolders(root) {
  const dirs = []
  const files = []
  const walk = (dir, relBase, depth) => {
    if (depth > 8 || files.length > 30000) return
    let entries = []
    try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return }
    for (const e of entries) {
      if (e.name.startsWith('.') || SCAN_IGNORE.has(e.name)) continue
      const p = join(dir, e.name)
      const rel = normPath(relBase ? relBase + '/' + e.name : e.name)
      if (e.isDirectory()) { dirs.push(rel); walk(p, rel, depth + 1) }
      else if (e.isFile()) files.push(rel)
    }
  }
  walk(root, '', 0)
  dirs.sort()
  files.sort()
  return { scannedAt: Date.now(), dirs: [...new Set(dirs)], files: [...new Set(files)] }
}

/** 把文档里的路径 token（含目录/*、花括号、裸文件名、路径后缀）解析成真实存在的文件。 */
export function resolveOutputFiles(tokens, folders, { maxPerToken = 80, maxTotal = 200 } = {}) {
  const out = []
  const seen = new Set()
  const add = (f) => { if (out.length >= maxTotal || seen.has(f)) return; seen.add(f); out.push(f) }
  const fileSet = new Set(folders.files)
  const dirSet = new Set(folders.dirs)
  for (const raw of tokens || []) {
    const tok = normPath(raw)
    if (!tok) continue
    if (tok.includes('{') || tok.includes('*')) {
      const idx = tok.search(/[\*{]/)
      const prefix = trimPrefix(tok.slice(0, idx))
      if (!prefix) continue
      const list = folders.files.filter((f) => f === prefix || f.startsWith(prefix + '/'))
      for (const f of list.slice(0, maxPerToken)) add(f)
      continue
    }
    const clean = trimPrefix(tok)
    if (fileSet.has(clean)) { add(clean); continue }
    if (dirSet.has(clean)) {
      for (const f of folders.files.filter((x) => x.startsWith(clean + '/')).slice(0, maxPerToken)) add(f)
      continue
    }
    const suffix = '/' + clean
    const matches = folders.files.filter((f) => f === clean || f.endsWith(suffix) || (!clean.includes('/') && f.split('/').pop() === clean))
    for (const f of matches.slice(0, maxPerToken)) add(f)
  }
  return out
}

function buildResolver(folders) {
  const fileSet = new Set(folders.files)
  const dirSet = new Set(folders.dirs)
  const filesUnder = (p) => {
    const q = trimPrefix(p)
    if (!q) return []
    return folders.files.filter((f) => f === q || f.startsWith(q + '/'))
  }
  const dirExists = (p) => {
    const q = trimPrefix(p)
    return !!q && (dirSet.has(q) || folders.files.some((f) => f === q || f.startsWith(q + '/')))
  }
  return { fileSet, dirSet, filesUnder, dirExists }
}

function resolveModulePaths(mod, resolver) {
  const matched = []
  const missing = []
  const files = new Set()
  for (const raw of mod.paths || []) {
    const p = normPath(raw)
    let found = false
    if (p.includes('{') || p.includes('*')) {
      const idx = p.search(/[\*{]/)
      const prefix = trimPrefix(p.slice(0, idx))
      if (prefix && resolver.dirExists(prefix)) {
        found = true
        for (const f of resolver.filesUnder(prefix)) files.add(f)
      }
    } else {
      const clean = trimPrefix(p)
      if (resolver.fileSet.has(clean)) { found = true; files.add(clean) }
      else if (resolver.dirExists(clean)) { found = true; for (const f of resolver.filesUnder(clean)) files.add(f) }
    }
    if (found) matched.push(p)
    else missing.push(p)
  }
  return { matched, missing, files: [...files].sort() }
}

function readBlueprint(root) {
  try {
    return JSON.parse(readFileSync(join(root, '.dsh-project', 'blueprint.json'), 'utf8'))
  } catch {
    return null
  }
}

function taskScopePaths(task) {
  return (task.scope || []).map((s) => trimPrefix(String(s == null ? '' : s).split(':')[0])).filter(Boolean)
}

function scopeCovers(scope, file) {
  for (const raw of scope || []) {
    const p = String(raw == null ? '' : raw)
    if (p.includes('*') || p.includes('{')) {
      const idx = p.search(/[\*{]/)
      const prefix = trimPrefix(p.slice(0, idx))
      if (prefix && (file === prefix || file.startsWith(prefix + '/'))) return true
      continue
    }
    const clean = trimPrefix(p.split(':')[0])
    if (clean && (file === clean || file.startsWith(clean + '/'))) return true
  }
  return false
}

function moduleIdsForTask(task, docTask, modules) {
  const paths = [...taskScopePaths(task), ...((docTask && docTask.outputs) || []).map((p) => trimPrefix(p))]
  const ids = new Set()
  for (const p of paths) {
    if (!p) continue
    for (const m of modules) if ((m.paths || []).some((mp) => pathsOverlap(p, mp))) ids.add(m.id)
  }
  return [...ids]
}

export function runDocSync(root) {
  if (!root || !existsSync(root)) return { ok: false, error: 'bad-root' }
  const now = Date.now()
  const docIndex = parseDesignDocs(root)
  const folders = scanFolders(root)
  const resolver = buildResolver(folders)
  const original = readBlueprint(root)
  const bp = original
    ? JSON.parse(JSON.stringify(original))
    : { version: 2, project: { name: basename(root), domain: 'generic', objective: '由设计文档与文件夹结构同步生成', createdAt: now, confirmedAt: null }, sections: [], tasks: [] }
  if (!Array.isArray(bp.sections)) bp.sections = []
  if (!Array.isArray(bp.tasks)) bp.tasks = []

  const modulesReport = docIndex.modules.map((mod) => {
    const res = resolveModulePaths(mod, resolver)
    return { id: mod.id, title: mod.title, desc: mod.desc, keywords: mod.keywords, paths: mod.paths, docs: mod.docs, matchedPaths: res.matched, missingPaths: res.missing, files: res.files }
  })
  const moduleById = new Map(modulesReport.map((m) => [m.id, m]))
  const weights = sectionModuleWeights(bp, docIndex.modules)
  const visibleSections = bp.sections.filter((s) => bp.tasks.some((t) => t.sectionId === s.id))

  const sectionScoreForModules = (moduleIds) => {
    let best = null
    for (const s of visibleSections) {
      const map = weights.get(s.id)
      if (!map) continue
      let total = 0
      for (const id of moduleIds) total += map.get(id) || 0
      if (total > 0 && (!best || total > best.total)) best = { id: s.id, total }
    }
    return best ? best.id : null
  }

  const addedSections = []
  const ensureSection = (id, title, codeRoots = []) => {
    if (bp.sections.some((s) => s.id === id)) return id
    const sec = { id, title, order: bp.sections.length + 1 }
    bp.sections.push(sec)
    addedSections.push({ id, title })
    if (bp.layout && Array.isArray(bp.layout.regions)) {
      let rid = 'r-sync-' + id.replace(/^sec-/, '')
      let n = 1
      while (bp.layout.regions.some((r) => r.id === rid)) rid = 'r-sync-' + id.replace(/^sec-/, '') + '-' + (++n)
      bp.layout.regions.push({
        id: rid, title, sectionIds: [id], viz: 'progress-cards', span: 'half',
        codeRoots: [...new Set(codeRoots)].filter((p) => p && !p.includes('*') && !p.includes('{')).slice(0, 10),
        assetRoots: [],
      })
    }
    return id
  }

  const docById = new Map(docIndex.tasks.map((t) => [t.id, t]))
  const bpIds = new Set(bp.tasks.map((t) => t.id))
  const addedTasks = []

  // 1) 现有任务按文档产出物 + 真实文件补全 scope
  const scopeUpdates = []
  for (const task of bp.tasks) {
    const dt = docById.get(task.id)
    if (!dt || !dt.outputs.length) continue
    const files = resolveOutputFiles(dt.outputs, folders).filter((f) => !scopeCovers(task.scope || [], f))
    if (!files.length) continue
    const add = files.slice(0, 40)
    task.scope = [...new Set([...(task.scope || []), ...add])]
    scopeUpdates.push({ taskId: task.id, added: add })
  }

  // 2) 文档写明但蓝图缺失的任务 → 待开发任务
  const newDocTasks = docIndex.tasks.filter((t) => !bpIds.has(t.id))
  for (const dt of newDocTasks) {
    const mods = modulesReport.filter((m) => (m.paths || []).some((mp) => dt.outputs.some((op) => pathsOverlap(op, mp)))).map((m) => m.id)
    let sectionId = sectionScoreForModules(mods)
    if (!sectionId && mods.length) {
      const m = moduleById.get(mods[0])
      sectionId = ensureSection('sec-sync-' + m.id.toLowerCase(), m.title, m.matchedPaths.filter((p) => !p.includes('*')))
    }
    if (!sectionId) sectionId = ensureSection('sec-doc-plan', '设计文档与计划')
    let id = dt.id
    let k = 1
    while (bpIds.has(id) || bp.tasks.some((t) => t.id === id)) { id = dt.id + '-sync' + (k++) }
    const deps = dt.dependsOn.filter((d) => bpIds.has(d) || newDocTasks.some((x) => x.id === d))
    const done = /^(done|完成)$/i.test(dt.docStatus || '')
    const blocked = /^(blocked|阻塞)$/i.test(dt.docStatus || '')
    const task = {
      id,
      sectionId,
      title: dt.title || id,
      description: dt.description || `来自设计文档任务 ${dt.id}（${dt.docs.join(', ')}）`,
      acceptance: dt.acceptance || '按设计文档验收',
      dependsOn: [...new Set(deps)].filter((d) => d !== id),
      scope: resolveOutputFiles(dt.outputs, folders).slice(0, 200),
      estimateMinutes: null,
      status: done ? 'done' : (blocked ? 'blocked' : 'pending'),
      evidence: done ? { kind: 'manual', summary: '设计文档记录为完成（' + dt.docs.join(', ') + '）', at: now } : null,
    }
    bp.tasks.push(task)
    bpIds.add(id)
    addedTasks.push({ id, title: task.title, sectionId, status: task.status, source: 'doc-task' })
  }

  // 3) 模块覆盖：文档定义但没有任何任务覆盖的模块 → 生成待开发任务
  const covered = new Set()
  for (const t of bp.tasks) {
    const dt = docById.get(t.id)
    for (const id of moduleIdsForTask(t, dt, modulesReport)) covered.add(id)
  }
  for (const mod of modulesReport) {
    if (covered.has(mod.id)) continue
    // 已由同步器生成过的模块任务（scope 可能为空）也视为已覆盖，保证幂等
    const marker = '设计文档模块 ' + mod.id
    const already = bp.tasks.some((t) => t.id === 't-sync-' + mod.id.toLowerCase() || t.id.startsWith('t-sync-' + mod.id.toLowerCase() + '-') || String(t.description || '').includes(marker))
    if (already) { covered.add(mod.id); continue }
    let sectionId = sectionScoreForModules([mod.id])
    if (!sectionId) {
      const roots = mod.matchedPaths.filter((p) => !p.includes('*') && !p.includes('{'))
      sectionId = ensureSection('sec-sync-' + mod.id.toLowerCase(), mod.title, roots)
    }
    let id = 't-sync-' + mod.id.toLowerCase()
    let k = 1
    while (bpIds.has(id) || bp.tasks.some((t) => t.id === id)) { id = 't-sync-' + mod.id.toLowerCase() + '-' + (++k) }
    const task = {
      id,
      sectionId,
      title: `实现「${mod.title}」`,
      description: `由设计文档模块 ${mod.id} 自动生成${mod.desc ? '：' + mod.desc : ''}（${mod.docs.join(', ')}）`,
      acceptance: `模块 ${mod.id}（${mod.title}）与设计文档一致，并通过验证`,
      dependsOn: [],
      scope: mod.files.slice(0, 200),
      estimateMinutes: null,
      status: 'pending',
      evidence: null,
    }
    bp.tasks.push(task)
    bpIds.add(id)
    covered.add(mod.id)
    addedTasks.push({ id, title: task.title, sectionId, status: task.status, source: 'module' })
  }

  if (!bp.layout) bp.layout = defaultLayout(bp)
  bp.digest = computeDigest(bp)

  // 4) 差异报告：缺失路径 / 未归属真实文件
  const missingPaths = []
  for (const mod of modulesReport) for (const p of mod.missingPaths) missingPaths.push({ moduleId: mod.id, path: p })
  const taskScopes = bp.tasks.flatMap((t) => taskScopePaths(t))
  const regionRoots = ((bp.layout && bp.layout.regions) || []).flatMap((r) => r.codeRoots || [])
  const undocumentedFiles = folders.files.filter((f) => {
    for (const m of modulesReport) if ((m.paths || []).some((p) => scopeCovers([p], f))) return false
    if (taskScopes.some((s) => scopeCovers([s], f))) return false
    if (regionRoots.some((r) => scopeCovers([r], f))) return false
    return true
  })
  const undocumentedDirs = [...new Set(undocumentedFiles.map((f) => f.includes('/') ? f.split('/')[0] + '/' : '(root)'))]

  // 5) 校验草稿
  const v = validateBlueprint(bp)
  const errors = Array.isArray(v) ? v : (v && v.errors) || []
  if (errors.length) {
    return { ok: false, error: 'invalid-blueprint', errors: errors.map((e) => e.message || e), docs: { count: docIndex.docsCount, modules: modulesReport.length, tasks: docIndex.tasks.length } }
  }

  const changed = addedTasks.length > 0 || addedSections.length > 0 || scopeUpdates.length > 0
  const confirmed = !!(original && original.project && original.project.confirmedAt != null)
  let proposalId = null
  let pending = false
  let applied = false

  if (changed) {
    if (!existsSync(join(root, '.dsh-project'))) mkdirSync(join(root, '.dsh-project'), { recursive: true })
    if (confirmed) {
      const id = 'prop-' + now
      const dir = join(root, '.dsh-project', 'proposals')
      mkdirSync(dir, { recursive: true })
      let baseDigest = null
      try { baseDigest = original ? computeDigest(original) : null } catch {}
      writeFileSync(join(dir, id + '.json'), JSON.stringify({ id, status: 'pending', at: now, source: 'doc-sync', baseDigest, blueprint: bp, summary: { addedTasks: addedTasks.length, scopeUpdates: scopeUpdates.length, addedSections: addedSections.length } }, null, 2) + '\n', 'utf8')
      proposalId = id
      pending = true
    } else {
      mkdirSync(join(root, '.dsh-project'), { recursive: true })
      writeFileSync(join(root, '.dsh-project', 'blueprint.json'), JSON.stringify(bp, null, 2) + '\n', 'utf8')
      applied = true
    }
  }

  const message = `设计文档 ${docIndex.docsCount} 份（${modulesReport.length} 模块 / ${docIndex.tasks.length} 任务）· 实际目录 ${folders.dirs.length} 目录 / ${folders.files.length} 文件 · 新增任务 ${addedTasks.length}、板块 ${addedSections.length}、scope 补充 ${scopeUpdates.length} · 缺失路径 ${missingPaths.length}、未归属文件 ${undocumentedFiles.length}` + (pending ? ` · 已生成提案 ${proposalId}（待人工批准）` : (applied ? ' · 已同步落盘' : ' · 已一致'))

  const result = {
    ok: true,
    changed,
    pending,
    applied,
    proposalId,
    docs: { count: docIndex.docsCount, digest: docIndex.docsDigest, modules: modulesReport.length, tasks: docIndex.tasks.length },
    folders: { dirs: folders.dirs.length, files: folders.files.length },
    modules: modulesReport.map((m) => ({ id: m.id, title: m.title, matchedPaths: m.matchedPaths, missingPaths: m.missingPaths, files: m.files.length })),
    missingPaths,
    undocumentedFiles: undocumentedFiles.slice(0, 40),
    undocumentedDirs,
    addedSections,
    addedTasks,
    scopeUpdates,
    message,
  }
  try {
    mkdirSync(join(root, '.dsh-project'), { recursive: true })
    writeFileSync(join(root, '.dsh-project', 'doc-sync.json'), JSON.stringify({
      syncedAt: now, docsDigest: docIndex.docsDigest, docsCount: docIndex.docsCount,
      modules: modulesReport.length, folders: { dirs: folders.dirs.length, files: folders.files.length },
      addedTasks: addedTasks.map((t) => t.id), addedSections: addedSections.map((s) => s.id),
      scopeUpdates: scopeUpdates.map((u) => u.taskId), proposalId, pending, applied,
    }, null, 2) + '\n', 'utf8')
  } catch { /* 报告落盘失败不影响同步结果 */ }
  return result
}

/* ---------------- HTTP 路由 / Agent 工具 ---------------- */

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(body)
}
function sameOrigin(req) {
  const origin = req.headers.origin
  if (!origin) return true
  try { return new URL(origin).host === req.headers.host } catch { return false }
}
function readBody(req) {
  return new Promise((done) => {
    let data = ''
    req.on('data', (c) => { data += c; if (data.length > 1e6) data = data.slice(0, 1e6) })
    req.on('end', () => { try { done(JSON.parse(data || '{}')) } catch { done({}) } })
    req.on('error', () => done({}))
  })
}

export function registerDocSyncRoutes(ctx) {
  const reg = (path, handler) => ctx.effect(() => {
    try { return ctx.webServer.register({ kind: 'exact', path, handler }) } catch { return () => {} }
  })
  reg('/project-board/api/doc-sync', async (req, res) => {
    if (!sameOrigin(req)) return sendJson(res, 403, { error: 'cross-origin' })
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method-not-allowed' })
    const body = await readBody(req)
    const root = body.root
    if (!root || !existsSync(root)) return sendJson(res, 400, { error: 'bad-root' })
    try {
      return sendJson(res, 200, runDocSync(root))
    } catch (e) {
      return sendJson(res, 500, { ok: false, error: 'sync-failed', message: String((e && e.message) || e) })
    }
  })
}

export function createDocSyncTool(ctx) {
  return {
    name: 'project_sync',
    description: '根据设计文档（模块/路径/任务）与真实文件夹结构同步项目蓝图：补齐文档定义但蓝图缺失的板块/任务、按实际文件补全 scope；已确认蓝图只生成 proposals 待人工批准，不直接覆盖。',
    parameters: {
      type: 'object',
      properties: { root: { type: 'string', description: '项目根目录（缺省取当前会话/活跃项目）' } },
      additionalProperties: false,
    },
    output: { schema: { type: 'object' }, render: (_a, v) => [{ type: 'text', text: (v && v.message) || '同步完成' }] },
    async execute(args = {}, exec) {
      let cwd = args.root
      if (!cwd) {
        const s = exec && exec.agent && exec.agent.session && exec.agent.session.header
        cwd = s && s.cwd
      }
      if (!cwd) return { ok: false, error: 'NO_CWD' }
      try {
        const a = JSON.parse(readFileSync(join(cwd, '.dsh-project', 'active.json'), 'utf8'))
        if (a && a.root && !args.root) cwd = a.root
      } catch { /* 无 active.json → 会话 cwd */ }
      return runDocSync(cwd)
    },
  }
}
