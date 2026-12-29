/**
 * 统一模型（DPV-UVM-019 Phase 2/3）
 *
 * 把设计语义（流程/状态/ER/字典/接口/模块）、计划层（蓝图板块/任务）、
 * 现实层（文件夹/文件/Graphify 符号与代码边）合成一份带 provenance 的图，
 * 并提供模块上下文包（buildContextPack）给导航与导游使用。
 *
 * 仅写派生缓存 .dsh-project/unified-model.json；不进入任务状态机。
 */
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync } from 'node:fs'
import { join, basename } from 'node:path'
import {
  parseDesignDocs, collectDesignDocs, sectionModuleWeights, normPath, trimPrefix, pathsOverlap,
} from './design-docs.js'
import { parseDesignSemantics } from './design-semantics.js'
import { loadGraph, buildGraphPayload } from './graph.js'
import { scanFolders, resolveOutputFiles } from './doc-sync.js'
import { computeDigest } from '../../contracts/validator.js'

const KINDS = ['design', 'plan', 'reality']

function readBlueprint(root) {
  try { return JSON.parse(readFileSync(join(root, '.dsh-project', 'blueprint.json'), 'utf8')) } catch { return null }
}
function parseLine(loc) {
  const m = String(loc == null ? '' : loc).match(/L(\d+)/)
  return m ? Number(m[1]) : null
}
const normalizeId = (s) => String(s == null ? '' : s).toLowerCase().replace(/\(\)$/g, '').replace(/[^a-z0-9]+/g, '').trim()

export function buildUnifiedModel(root, opts = {}) {
  if (!root || !existsSync(root)) return { ok: false, error: 'bad-root' }
  const now = Date.now()
  const bp = readBlueprint(root)
  const docIndex = parseDesignDocs(root)
  const semantics = parseDesignSemantics(root)
  const designDocs = collectDesignDocs(root)
  const folders = scanFolders(root)
  let graph = null
  let graphError = null
  try { graph = loadGraph(root) } catch (e) { graphError = String((e && e.message) || e) }
  let graphPayload = null
  if (graph) { try { graphPayload = buildGraphPayload(root, graph, {}) } catch { /* 图谱总览失败不阻塞统一模型 */ } }

  const nodes = new Map()
  const edges = []
  const seenEdges = new Set()
  const addNode = (n) => { if (!nodes.has(n.id)) nodes.set(n.id, { layer: n.layer, ...n }); return n.id }
  const addEdge = (e) => {
    if (!e.from || !e.to || e.from === e.to) return
    const k = [e.from, e.to, e.kind, e.label || ''].join('|')
    if (seenEdges.has(k)) return
    seenEdges.add(k)
    const { id: _id, ...rest } = e
    edges.push({ id: 'ue:' + (edges.length + 1), ...rest, from: e.from, to: e.to, kind: e.kind || 'relates', label: e.label || '', provenance: e.provenance || 'unified-model', confidence: e.confidence || 'EXTRACTED' })
  }

  // ---------- 计划层：蓝图板块/任务 ----------
  const tasks = (bp && Array.isArray(bp.tasks)) ? bp.tasks : []
  const sections = (bp && Array.isArray(bp.sections)) ? bp.sections : []
  const visibleSectionIds = new Set(sections.filter((s) => tasks.some((t) => t.sectionId === s.id)).map((s) => s.id))
  for (const s of sections) {
    if (!visibleSectionIds.has(s.id)) continue
    addNode({
      id: 'section:' + s.id, kind: 'section', layer: 'plan', title: s.title || s.id, key: s.id,
      source: { blueprint: '.dsh-project/blueprint.json', anchor: s.id },
      meta: { order: s.order, taskCount: tasks.filter((t) => t.sectionId === s.id).length },
    })
  }
  for (const t of tasks) {
    addNode({
      id: 'task:' + t.id, kind: 'task', layer: 'plan', title: t.title || t.id, key: t.id,
      source: { blueprint: '.dsh-project/blueprint.json', anchor: t.id },
      meta: { status: t.status || 'pending', description: t.description || '', acceptance: t.acceptance || '', sectionId: t.sectionId || null, evidence: t.evidence || null, estimateMinutes: t.estimateMinutes ?? null, scope: t.scope || [] },
    })
    if (t.sectionId && visibleSectionIds.has(t.sectionId)) addEdge({ from: 'section:' + t.sectionId, to: 'task:' + t.id, kind: 'contains' })
    for (const dep of t.dependsOn || []) if (tasks.some((x) => x.id === dep)) addEdge({ from: 'task:' + t.id, to: 'task:' + dep, kind: 'depends_on', label: dep, provenance: 'blueprint' })
  }

  // ---------- 设计层：模块/文档/语义 ----------
  for (const m of docIndex.modules) {
    addNode({
      id: 'module:' + m.id, kind: 'module', layer: 'design', title: m.title, key: m.id,
      source: { doc: (m.docs && m.docs[0]) || '', anchor: m.id },
      meta: { desc: m.desc || '', paths: m.paths || [], docs: m.docs || [] },
    })
  }
  const sectionModules = (graphPayload && graphPayload.sectionModules) || {}
  for (const [secId, mods] of Object.entries(sectionModules)) {
    if (!visibleSectionIds.has(secId)) continue
    for (const modId of mods || []) {
      if (docIndex.modules.some((m) => m.id === modId)) addEdge({ from: 'section:' + secId, to: 'module:' + modId, kind: 'groups_module', provenance: 'sync' })
    }
  }
  for (const d of designDocs) {
    addNode({ id: 'doc:' + d.rel, kind: 'doc', layer: 'design', title: basename(d.rel), key: d.rel, source: { doc: d.rel, anchor: '' }, meta: { rel: d.rel, bytes: d.size } })
  }
  for (const m of docIndex.modules) for (const d of m.docs || []) addEdge({ from: 'module:' + m.id, to: 'doc:' + d, kind: 'documented_in', provenance: 'design-doc' })
  const docTaskById = new Map(docIndex.tasks.map((t) => [t.id, t]))
  for (const t of tasks) {
    const dt = docTaskById.get(t.id)
    if (!dt) continue
    for (const d of dt.docs || []) if (nodes.has('doc:' + d)) addEdge({ from: 'task:' + t.id, to: 'doc:' + d, kind: 'specified_in', provenance: 'design-doc' })
  }
  for (const n of semantics.nodes) addNode(n)
  for (const e of semantics.edges) addEdge(e)
  // 状态机状态 ↔ 蓝图任务状态（同名的 EXTRACTED 内在关联；例如 done 状态治理所有 done 任务）
  for (const sn of semantics.nodes) {
    if (sn.kind !== 'state') continue
    const st = String(sn.key || '').toLowerCase()
    if (!['pending', 'running', 'done', 'blocked'].includes(st)) continue
    for (const t of tasks) {
      if (String(t.status || 'pending').toLowerCase() === st) {
        addEdge({ from: sn.id, to: 'task:' + t.id, kind: 'governs_status', label: sn.title, provenance: 'design-doc+blueprint', confidence: 'EXTRACTED' })
      }
    }
  }

  // ---------- 现实层：文件/Graphify 符号与边 ----------
  const addFile = (path) => {
    const p = normPath(path)
    if (!p) return null
    const id = 'file:' + p
    if (!nodes.has(id)) addNode({ id, kind: 'file', layer: 'reality', title: p.split('/').pop(), key: p, source: { path: p }, meta: { path: p } })
    return id
  }
  const graphNodes = graph && graph.data ? (graph.data.nodes || []) : []
  const graphLinks = graph && graph.data ? (graph.data.links || graph.data.edges || []) : []
  const symbolByGraphId = new Map()
  const symbolIndex = []
  const MAX_SYMBOLS = 1800
  for (const gn of graphNodes) {
    if (gn.external || !gn.source_file) continue
    if (symbolByGraphId.size >= MAX_SYMBOLS) break
    const file = normPath(gn.source_file)
    addFile(file)
    const sid = 'symbol:' + gn.id
    const line = parseLine(gn.source_location)
    addNode({
      id: sid, kind: 'symbol', layer: 'reality', title: gn.label || gn.id, key: gn.id,
      source: { path: file, line }, meta: { file, line, callable: !!gn._callable, community: gn.community ?? null },
    })
    addEdge({ from: 'file:' + file, to: sid, kind: 'defines', provenance: 'graphify' })
    symbolByGraphId.set(gn.id, sid)
    symbolIndex.push({ id: sid, norm: normalizeId(gn.label || gn.id), file })
  }
  for (const l of graphLinks) {
    if (l.relation === 'contains') continue
    const a = symbolByGraphId.get(l.source), b = symbolByGraphId.get(l.target)
    if (!a || !b) continue
    addEdge({
      from: a, to: b, kind: l.relation || 'relates', label: l.relation || '',
      provenance: 'graphify', confidence: l.confidence || 'EXTRACTED',
      source: l.source_file ? { path: normPath(l.source_file), line: parseLine(l.source_location) } : undefined,
    })
  }
  // 模块 → 真实文件（设计文档声明路径 ∩ 真实目录）
  for (const m of docIndex.modules) {
    const files = resolveOutputFiles(m.paths || [], folders, { maxPerToken: 300, maxTotal: 400 })
    for (const f of files) {
      const fid = addFile(f)
      addEdge({ from: 'module:' + m.id, to: fid, kind: 'maps_to_file', provenance: 'design-doc+folder', confidence: 'EXTRACTED' })
    }
  }
  // 任务 → scope 文件
  for (const t of tasks) {
    const files = resolveOutputFiles(Array.isArray(t.scope) ? t.scope : [], folders, { maxPerToken: 250, maxTotal: 250 })
    for (const f of files) {
      const fid = addFile(f)
      addEdge({ from: 'task:' + t.id, to: fid, kind: 'scope', provenance: 'blueprint' })
    }
  }

  // ---------- 跨层推断链接：语义节点 ↔ 代码符号/文件（INFERRED，显式标注） ----------
  const codeFiles = [...new Set(graphNodes.map((n) => n.source_file ? normPath(n.source_file) : '').filter(Boolean))]
  const textCache = new Map()
  const readCodeText = (p) => {
    if (textCache.has(p)) return textCache.get(p)
    let t = ''
    try {
      const abs = join(root, p)
      const st = statSync(abs)
      if (st.isFile() && st.size < 300 * 1024) t = readFileSync(abs, 'utf8')
    } catch {}
    textCache.set(p, t)
    return t
  }
  for (const n of semantics.nodes) {
    if (!['interface', 'flow_step', 'entity', 'field', 'state'].includes(n.kind)) continue
    const raw = String(n.key || n.title || '')
    const ident = normalizeId(raw)
    if (ident.length < 3) continue
    // 符号名称匹配
    const symHits = symbolIndex
      .filter((s) => s.norm === ident || (ident.length >= 4 && s.norm.includes(ident)))
      .slice(0, 3)
    for (const s of symHits) addEdge({ from: n.id, to: s.id, kind: 'inferred_symbol', label: '名称匹配', provenance: 'sync', confidence: 'INFERRED' })
    // 文件名匹配（如 flow_step: validator → contracts/validator.js）
    const fileHits = codeFiles.filter((f) => {
      const base = (f.split('/').pop() || '').replace(/\.[^.]+$/, '').toLowerCase()
      return base === ident || (ident.length >= 4 && base.includes(ident))
    }).slice(0, 2)
    for (const f of fileHits) addEdge({ from: n.id, to: 'file:' + f, kind: 'inferred_file', label: '文件名匹配', provenance: 'sync', confidence: 'INFERRED' })
    // 源码文本出现（接口名、状态名等）
    if (['interface', 'flow_step', 'entity'].includes(n.kind) && /^[A-Za-z_][\w-]{2,}$/.test(raw)) {
      const textHits = codeFiles.filter((f) => readCodeText(f).includes(raw)).slice(0, 2)
      for (const f of textHits) addEdge({ from: n.id, to: 'file:' + f, kind: 'referenced_in', label: '源码出现', provenance: 'sync', confidence: 'INFERRED' })
    }
  }

  // ---------- 文件级依赖图（供「文件依赖」视图） ----------
  const filesWithSymbols = new Map()
  for (const sid of symbolByGraphId.values()) {
    const n = nodes.get(sid)
    const f = n.meta.file
    filesWithSymbols.set(f, (filesWithSymbols.get(f) || 0) + 1)
  }
  const fileNodeList = codeFiles.filter((f) => filesWithSymbols.has(f)).map((f) => ({ id: 'file:' + f, label: f.split('/').pop(), path: f, symbols: filesWithSymbols.get(f) || 0 }))
  const fAgg = new Map()
  for (const [gid, sid] of symbolByGraphId) {
    const n = nodes.get(sid)
    for (const e of edges) {
      if (e.from !== sid || !String(e.to).startsWith('symbol:')) continue
      const t = nodes.get(e.to)
      if (!t) continue
      if (t.meta.file === n.meta.file) continue
      const key = n.meta.file + '→' + t.meta.file
      let a = fAgg.get(key)
      if (!a) { a = { source: n.meta.file, target: t.meta.file, count: 0, conf: new Set() }; fAgg.set(key, a) }
      a.count++
      a.conf.add(e.confidence || 'EXTRACTED')
    }
  }
  const fileGraph = {
    nodes: fileNodeList,
    links: [...fAgg.values()].map((a) => ({ source: 'file:' + a.source, target: 'file:' + a.target, count: a.count, confidence: a.conf.size === 1 ? [...a.conf][0] : 'MIXED' })),
  }

  // ---------- 汇总 ----------
  const nodeList = [...nodes.values()]
  const nodeKinds = {}, edgeKinds = {}
  for (const n of nodeList) nodeKinds[n.kind] = (nodeKinds[n.kind] || 0) + 1
  for (const e of edges) edgeKinds[e.kind] = (edgeKinds[e.kind] || 0) + 1
  let blueprintDigest = null
  if (bp) { try { blueprintDigest = computeDigest(bp) } catch {} }
  const model = {
    ok: true,
    version: 1,
    generatedAt: now,
    root,
    sources: {
      docs: { count: docIndex.docsCount, digest: docIndex.docsDigest, updatedAt: docIndex.maxMtimeMs || null, modules: docIndex.modules.length, tasks: docIndex.tasks.length },
      blueprint: bp ? { available: true, sections: sections.length, tasks: tasks.length, digest: blueprintDigest } : { available: false },
      folders: { dirs: folders.dirs.length, files: folders.files.length, scannedAt: folders.scannedAt },
      graph: { available: !!graph, updatedAt: graph ? graph.mtimeMs : null, error: graphError, nodes: graphNodes.length, links: graphLinks.length, stale: !!(graphPayload && graphPayload.stale) },
    },
    semantics: {
      counts: semantics.counts,
      diagrams: semantics.diagrams,
      flows: semantics.diagrams.filter((d) => d.type === 'flow'),
      stateMachines: semantics.diagrams.filter((d) => d.type === 'state'),
      erDiagrams: semantics.diagrams.filter((d) => d.type === 'er'),
    },
    summary: { nodes: nodeList.length, edges: edges.length, nodeKinds, edgeKinds, files: fileNodeList.length, symbols: symbolByGraphId.size },
    nodes: nodeList,
    edges,
    fileGraph,
  }
  if (opts.persist !== false) {
    try {
      mkdirSync(join(root, '.dsh-project'), { recursive: true })
      writeFileSync(join(root, '.dsh-project', 'unified-model.json'), JSON.stringify(model) + '\n', 'utf8')
    } catch { /* 缓存落盘失败不阻塞 */ }
  }
  return model
}

/* ================= 上下文包（模块上下文、导航、导游） ================= */

function docSnippet(root, docRel, anchor, maxChars = 900) {
  if (!docRel) return ''
  let txt = ''
  try { txt = readFileSync(join(root, docRel), 'utf8') } catch { return '' }
  let idx = 0
  if (anchor) {
    const lines = txt.split(/\r?\n/)
    let acc = 0, found = -1
    const target = String(anchor).split('›').pop().trim()
    for (const l of lines) {
      const m = l.match(/^#{1,6}\s+(.+?)\s*$/)
      if (m && (m[1].includes(target) || target.includes(m[1].trim()))) { found = acc; break }
      acc += l.length + 1
    }
    if (found >= 0) idx = found
    else if (target) {
      const pos = txt.indexOf(target)
      if (pos >= 0) {
        // 回退到 target 之前最近的 Markdown 标题，让摘录包含上下文
        const before = txt.slice(0, pos)
        const heads = [...before.matchAll(/^#{1,6}\s+.+$/gm)]
        const start = heads.length ? heads[heads.length - 1].index : Math.max(0, pos - 300)
        idx = start
      }
    }
  }
  const slice = txt.slice(idx, idx + maxChars)
  return slice.length >= maxChars ? slice + '…' : slice
}

export function buildContextPack(root, target = {}, modelOpt = null) {
  if (!root || !existsSync(root)) return { ok: false, error: 'bad-root', promptText: '', sources: [] }
  const m = modelOpt || buildUnifiedModel(root, { persist: false })
  if (!m || !m.ok) return { ok: false, error: 'model-unavailable', promptText: '', sources: [] }
  const byId = new Map(m.nodes.map((n) => [n.id, n]))
  const incident = new Map()
  for (const e of m.edges) {
    if (!incident.has(e.from)) incident.set(e.from, [])
    if (!incident.has(e.to)) incident.set(e.to, [])
    incident.get(e.from).push({ e, dir: 'out', other: e.to })
    incident.get(e.to).push({ e, dir: 'in', other: e.from })
  }
  let focus = null
  if (target && target.id && byId.has(target.id)) focus = byId.get(target.id)
  if (!focus && target && target.kind && target.key && byId.has(target.kind + ':' + target.key)) focus = byId.get(target.kind + ':' + target.key)
  if (!focus && Array.isArray(target.paths) && target.paths.length) {
    for (const p of target.paths) { const n = byId.get('file:' + normPath(p)); if (n) { focus = n; break } }
  }
  if (!focus && target.title) {
    const q = String(target.title).toLowerCase()
    focus = m.nodes.find((n) => (n.key || '').toLowerCase() === q || n.title.toLowerCase() === q) || m.nodes.find((n) => (n.key || '').toLowerCase().includes(q) || n.title.toLowerCase().includes(q)) || null
  }
  if (!focus && target.question) {
    const q = String(target.question).toLowerCase()
    const tops = m.nodes.filter((n) => n.title.toLowerCase().includes(q) || (n.key || '').toLowerCase().includes(q)).slice(0, 2)
    focus = tops[0] || null
  }
  if (!focus && Array.isArray(target.paths)) {
    // 没有具体节点但有文件路径：用文件节点作为上下文（Guide 旧调用兼容）
    const first = target.paths.map((p) => byId.get('file:' + normPath(p))).find(Boolean)
    focus = first || null
  }

  const selectedIds = new Set()
  if (focus) {
    selectedIds.add(focus.id)
    const firstHop = (incident.get(focus.id) || []).map((x) => x.other)
    for (const id of firstHop) {
      if (!byId.has(id)) continue
      // 对于 section/module 再带一层任务/文件，控制在预算内
      const n = byId.get(id)
      if (['task', 'file', 'module', 'section', 'interface', 'doc', 'entity', 'field', 'state', 'flow_step', 'symbol'].includes(n.kind)) selectedIds.add(id)
    }
    if (focus.kind === 'section' || focus.kind === 'module') {
      for (const id of firstHop) {
        for (const x of incident.get(id) || []) {
          const n = byId.get(x.other)
          if (n && ['task', 'file', 'symbol', 'interface', 'doc', 'section'].includes(n.kind)) selectedIds.add(n.id)
        }
      }
    }
  }
  const selNodes = [...selectedIds].map((id) => byId.get(id)).filter(Boolean)
  const selEdges = m.edges.filter((e) => selectedIds.has(e.from) && selectedIds.has(e.to)).slice(0, 120)
  const byKind = (kind) => selNodes.filter((n) => n.kind === kind)
  const tasksRel = byKind('task')
  const filesRel = byKind('file')
  const symsRel = byKind('symbol')
  const modsRel = byKind('module')
  const docsRel = [...new Set(selNodes.flatMap((n) => {
    const out = []
    if (n.source && n.source.doc) out.push(n.source.doc)
    if (n.kind === 'doc') out.push(n.key)
    return out
  }).filter(Boolean))].slice(0, 6)

  const lines = []
  lines.push('# 项目上下文包' + (focus ? `（目标：${focus.title}）` : ''))
  if (target && target.question) lines.push('用户问题：' + target.question)
  lines.push('\n## 1. 目标节点与来源')
  for (const n of (focus ? [focus] : selNodes.slice(0, 4))) {
    let src = ''
    if (n.source && n.source.doc) src = `doc:${n.source.doc}${n.source.anchor ? '#' + n.source.anchor : ''}`
    else if (n.source && n.source.path) src = `file:${n.source.path}${n.source.line ? ':' + n.source.line : ''}`
    else if (n.source && n.source.blueprint) src = `blueprint:${n.source.blueprint}`
    lines.push(`- [${n.kind}] ${n.title}${n.key && n.key !== n.title ? '（' + n.key + '）' : ''}${src ? ' — 来源 ' + src : ''}`)
    if (n.meta && n.meta.desc) lines.push(`  职责：${String(n.meta.desc).slice(0, 300)}`)
    if (n.meta && n.meta.status) lines.push(`  状态：${n.meta.status}${n.meta.acceptance ? '；验收：' + String(n.meta.acceptance).slice(0, 160) : ''}`)
    if (n.meta && (n.meta.type || n.meta.constraint)) lines.push(`  字段：类型 ${n.meta.type || '—'}；必填 ${n.meta.required || '—'}；约束 ${String(n.meta.constraint || '').slice(0, 120)}；来源 ${n.meta.from || '—'}`)
  }
  lines.push('\n## 2. 设计文档依据（可引用）')
  const sources = []
  for (const d of docsRel) {
    const anchor = (selNodes.find((n) => n.source && n.source.doc === d && n.source.anchor) || {}).source?.anchor || ''
    const snip = docSnippet(root, d, anchor, 900)
    if (snip) {
      lines.push(`### doc:${d}${anchor ? '#' + anchor : ''}`)
      lines.push(snip.split(/\r?\n/).slice(0, 18).join('\n'))
      sources.push({ type: 'doc', doc: d, anchor })
    }
  }
  lines.push('\n## 3. 相关模块（功能架构）')
  for (const n of modsRel.slice(0, 8)) lines.push(`- ${n.title}（${n.key}）: ${String(n.meta && n.meta.desc || '')}；声明路径 ${((n.meta && n.meta.paths) || []).slice(0, 4).join(', ')}`)
  const semRel = selNodes.filter((n) => ['interface', 'flow_step', 'state', 'entity', 'field'].includes(n.kind))
  if (semRel.length) {
    lines.push('\n## 3b. 相关接口与设计语义（流程/状态/ER/字典）')
    for (const n of semRel.slice(0, 16)) {
      let extra = ''
      if (n.kind === 'interface') extra = '（接口）'
      else if (n.kind === 'field') extra = ` · ${n.meta.type || ''}${n.meta.required ? ' · 必填 ' + n.meta.required : ''}${n.meta.constraint ? ' · ' + String(n.meta.constraint).slice(0, 80) : ''}`
      else if (n.kind === 'state') extra = '（状态）'
      else if (n.kind === 'entity') extra = '（实体）'
      lines.push(`- [${n.kind}] ${n.title}${extra}${n.source && n.source.anchor ? ' — doc#' + n.source.anchor : ''}`)
    }
  }
  lines.push('\n## 4. 相关任务（蓝图）')
  for (const n of tasksRel.slice(0, 12)) lines.push(`- ${n.title}（${n.key}）· ${n.meta.status || 'pending'}${n.meta.acceptance ? ' · 验收：' + String(n.meta.acceptance).slice(0, 120) : ''}`)
  lines.push('\n## 5. 相关真实文件')
  for (const n of filesRel.slice(0, 20)) lines.push(`- file:${n.key}`)
  lines.push('\n## 6. 相关代码符号与关系（Graphify）')
  for (const n of symsRel.slice(0, 20)) lines.push(`- ${n.title} @ file:${n.meta.file}${n.meta.line ? ':' + n.meta.line : ''}`)
  const edgesText = selEdges
    .map((e) => {
      const a = byId.get(e.from), b = byId.get(e.to)
      if (!a || !b) return null
      return `${a.title} —${e.kind}${e.label ? ':' + e.label : ''}（${e.confidence}）→ ${b.title}`
    })
    .filter(Boolean).slice(0, 25)
  if (edgesText.length) lines.push('\n## 7. 关系边')
  for (const t of edgesText) lines.push('- ' + t)
  lines.push('\n## 引用要求\n回答时请用 [doc:路径#章节]、[file:路径:行]、[task:任务id] 标注来源；推断关系要注明 INFERRED；无法从上下文验证时直接说明。')
  const promptText = lines.join('\n').slice(0, 9000)
  for (const n of selNodes) {
    if (n.kind === 'file') sources.push({ type: 'file', path: n.key })
    else if (n.source && n.source.path) sources.push({ type: 'file', path: n.source.path, line: n.source.line || null })
    else if (n.kind === 'task') sources.push({ type: 'task', id: n.key })
  }
  return {
    ok: true,
    target: focus || null,
    focusIds: [...selectedIds],
    nodes: selNodes,
    edges: selEdges,
    sources,
    promptText,
    stats: { nodes: selNodes.length, edges: selEdges.length, docs: docsRel.length, tasks: tasksRel.length, files: filesRel.length, symbols: symsRel.length },
  }
}

export function resolveContextTarget(model, query) {
  if (!model || !model.nodes) return null
  const q = String(query || '').trim().toLowerCase()
  if (!q) return null
  return model.nodes.find((n) => n.id.toLowerCase() === q)
    || model.nodes.find((n) => (n.key || '').toLowerCase() === q)
    || model.nodes.find((n) => n.title.toLowerCase() === q)
    || model.nodes.find((n) => n.title.toLowerCase().includes(q) || (n.key || '').toLowerCase().includes(q))
    || null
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
    req.on('data', (c) => { data += c; if (data.length > 4e6) data = data.slice(0, 4e6) })
    req.on('end', () => { try { done(JSON.parse(data || '{}')) } catch { done({}) } })
    req.on('error', () => done({}))
  })
}

export function registerUnifiedRoutes(ctx) {
  const reg = (path, handler) => ctx.effect(() => {
    try { return ctx.webServer.register({ kind: 'exact', path, handler }) } catch { return () => {} }
  })
  let uniCache = { root: null, at: 0, model: null }
  reg('/project-board/api/unified', (req, res) => {
    if (!sameOrigin(req)) return sendJson(res, 403, { error: 'cross-origin' })
    const q = new URL(req.url, 'http://localhost').searchParams
    const root = q.get('root')
    if (!root || !existsSync(root)) return sendJson(res, 400, { error: 'bad-root' })
    try {
      if (uniCache.root === root && uniCache.model && Date.now() - uniCache.at < 1500) return sendJson(res, 200, uniCache.model)
      const model = buildUnifiedModel(root)
      if (model && model.ok) uniCache = { root, at: Date.now(), model }
      return sendJson(res, 200, model)
    } catch (e) { return sendJson(res, 500, { ok: false, error: 'unified-failed', message: String((e && e.message) || e) }) }
  })
  reg('/project-board/api/context', async (req, res) => {
    if (!sameOrigin(req)) return sendJson(res, 403, { error: 'cross-origin' })
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method-not-allowed' })
    const body = await readBody(req)
    if (!body.root || !existsSync(body.root)) return sendJson(res, 400, { error: 'bad-root' })
    try { return sendJson(res, 200, buildContextPack(body.root, body.target || body, null)) } catch (e) { return sendJson(res, 500, { ok: false, error: 'context-failed', message: String((e && e.message) || e) }) }
  })
}

export function createContextTool(ctx) {
  return {
    name: 'project_context',
    description: '取某个模块/任务/文件/符号/流程/状态/实体/字段的完整上下文包（设计文档依据 + 蓝图任务 + 真实文件/符号/关系），用于导航与导游问答。target 可传节点 id（如 module:MOD-02、task:t-m2-projection、file:client.js）、节点标题或关键词。',
    parameters: {
      type: 'object',
      properties: {
        root: { type: 'string', description: '项目根目录（缺省取当前会话/活跃项目）' },
        target: { type: 'string', description: '模块/任务/文件/符号/流程/状态/实体/字段的 id、标题或关键词' },
        question: { type: 'string', description: '要回答的具体问题（可选）' },
      },
      additionalProperties: false,
    },
    output: { schema: { type: 'object' }, render: (_a, v) => [{ type: 'text', text: (v && v.promptText) || '（无上下文）' }] },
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
      } catch {}
      const model = buildUnifiedModel(cwd, { persist: false })
      const node = resolveContextTarget(model, args.target)
      if (!node) return { ok: false, error: 'target-not-found', message: `未找到目标：${args.target || '(空)'}`, promptText: '' }
      return buildContextPack(cwd, { id: node.id, question: args.question || '' }, model)
    },
  }
}
