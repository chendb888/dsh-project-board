/**
 * 设计语义解析（DPV-UVM-019 Phase 2）
 *
 * 从设计文档中确定性提取（只读、零模型）：
 *  - mermaid flowchart       → 业务流程步骤与流转边（03）
 *  - mermaid stateDiagram    → 状态机状态与转换（03）
 *  - mermaid erDiagram       → ER 实体与关系（04）
 *  - 数据字典字段表            → 实体字段、类型/必填/约束/来源（05）
 *  - 工具/路由标题（含 MOD-xx） → 接口节点与模块→接口关系（06）
 *
 * 每个节点/边都带 source { doc, anchor }，便于跨层反查与导游引用。
 */
import { collectDesignDocs } from './design-docs.js'

const clean = (s) => String(s == null ? '' : s).replace(/`/g, '').replace(/\s+/g, ' ').trim()
const anchorAt = (content, index) => {
  const before = content.slice(0, index)
  const lines = before.split(/\r?\n/)
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/^#{1,6}\s+(.+?)\s*$/)
    if (m) return clean(m[1])
  }
  return ''
}

function parseFlow(code, diagramIdx, anchor, doc) {
  const nodes = []
  const edges = []
  const nodeMap = new Map()
  const edgeList = []
  const ensure = (id, label) => {
    const key = String(id || '').trim()
    if (!key) return null
    if (!nodeMap.has(key)) {
      const lab = clean(label) || key
      nodeMap.set(key, { key, label: lab })
    } else if (label && nodeMap.get(key).label === key) {
      nodeMap.get(key).label = clean(label)
    }
    return key
  }
  const parseNode = (token) => {
    let t = token.trim().replace(/;$/, '').replace(/^&+|\&+$/g, '').trim()
    if (!t) return []
    // C & D 这类并列节点
    const parts = []
    let depth = 0, buf = ''
    for (const ch of t) {
      if ('[{('.includes(ch)) depth++
      else if (']})'.includes(ch)) depth = Math.max(0, depth - 1)
      if (ch === '&' && depth === 0) { parts.push(buf); buf = '' } else buf += ch
    }
    parts.push(buf)
    return parts.map((p) => p.trim()).filter(Boolean).map((part) => {
      const m = part.match(/^([A-Za-z_][\w-]*)\s*(.*)$/s)
      if (!m) return ensure(part, part)
      const id = m[1]
      let rest = (m[2] || '').trim()
      if (!rest) return ensure(id, id)
      // 去掉形状外壳：[] {} () ([]) (()) 等
      const inner = rest.replace(/^[\[\(\{]+/, '').replace(/[\]\)\}]+$/, '').trim()
      return ensure(id, inner || id)
    }).filter(Boolean)
  }
  for (const raw of code.split(/\r?\n/).slice(1)) {
    const line = raw.trim()
    if (!line || line.startsWith('%%') || /^(classDef|class|linkStyle|click|style|subgraph|end|direction)\b/.test(line)) continue
    const normalized = line.replace(/-->\|([^|]+)\|/g, '-- $1 -->')
    const arrowRe = /\s*--\s*([^-\n]+?)\s*-->\s*|\s*-->\s*|\s*-\.->\s*|\s*==>\s*/g
    const segs = []
    const labels = []
    let last = 0
    let m
    while ((m = arrowRe.exec(normalized)) !== null) {
      segs.push(normalized.slice(last, m.index))
      labels.push(m[1] ? clean(m[1]) : '')
      last = m.index + m[0].length
    }
    if (!labels.length) continue
    segs.push(normalized.slice(last))
    const nodeGroups = segs.map(parseNode)
    for (let i = 0; i < nodeGroups.length - 1; i++) {
      for (const a of nodeGroups[i]) for (const b of nodeGroups[i + 1]) {
        if (a && b) edgeList.push({ from: a, to: b, label: labels[i] || '' })
      }
    }
  }
  for (const n of nodeMap.values()) {
    nodes.push({
      id: `flow:${diagramIdx}:${encodeURIComponent(n.key)}`,
      kind: 'flow_step', layer: 'design', title: n.label, key: n.key,
      source: { doc, anchor }, meta: { diagram: anchor || `flow-${diagramIdx}` },
    })
  }
  const idxOf = (key) => `flow:${diagramIdx}:${encodeURIComponent(key)}`
  for (const e of edgeList) {
    edges.push({
      from: idxOf(e.from), to: idxOf(e.to), kind: 'flow_edge', label: e.label,
      source: { doc, anchor }, provenance: 'design-doc', confidence: 'EXTRACTED',
    })
  }
  return { nodes, edges, title: anchor || `业务流程 ${diagramIdx + 1}` }
}

function parseState(code, diagramIdx, anchor, doc) {
  const nodes = []
  const edges = []
  const labels = new Map()
  const add = (name) => {
    const k = String(name || '').trim()
    if (!k) return null
    if (!labels.has(k)) labels.set(k, k === '[*]' ? '起点/终点 [*]' : k)
    return k
  }
  for (const raw of code.split(/\r?\n/).slice(1)) {
    const line = raw.trim()
    if (!line || line.startsWith('%%') || /^(direction|note|state\s+.*\{|\})/.test(line)) continue
    const colon = line.indexOf(':')
    const left = (colon >= 0 ? line.slice(0, colon) : line).trim()
    const label = colon >= 0 ? clean(line.slice(colon + 1).replace(/<br\s*\/?>/gi, ' / ')) : ''
    const pm = left.match(/^([^\-]+?)\s*-->\s*(.+)$/)
    if (!pm) continue
    const froms = pm[1].split('/').map((s) => s.trim()).filter(Boolean)
    const tos = pm[2].split('/').map((s) => s.trim()).filter(Boolean)
    for (const f of froms) for (const t of tos) {
      const a = add(f), b = add(t)
      if (a && b) edges.push({ from: a, to: b, label })
    }
  }
  const idxOf = (name) => `state:${diagramIdx}:${encodeURIComponent(name)}`
  for (const name of labels.keys()) {
    nodes.push({
      id: idxOf(name), kind: 'state', layer: 'design', title: labels.get(name), key: name,
      source: { doc, anchor }, meta: { machine: anchor || `state-${diagramIdx}`, terminal: name === '[*]' },
    })
  }
  const outEdges = edges.map((e) => ({
    from: idxOf(e.from), to: idxOf(e.to), kind: 'transition', label: e.label,
    source: { doc, anchor }, provenance: 'design-doc', confidence: 'EXTRACTED',
  }))
  return { nodes, edges: outEdges, title: anchor || `状态机 ${diagramIdx + 1}` }
}

function parseER(code, diagramIdx, anchor, doc) {
  const nodes = []
  const edges = []
  const entities = new Map()
  const ensure = (name) => {
    const k = clean(name)
    if (!entities.has(k)) entities.set(k, `entity:${diagramIdx}:${encodeURIComponent(k)}`)
    return entities.get(k)
  }
  for (const raw of code.split(/\r?\n/).slice(1)) {
    const line = raw.trim()
    if (!line || line.startsWith('%%')) continue
    const m = line.match(/^([A-Za-z_][\w]*)\s+([|}o{]+)--([|}o{]+)\s+([A-Za-z_][\w]*)\s*:\s*(.+)$/)
    if (!m) continue
    const a = ensure(m[1]), b = ensure(m[4])
    const label = clean(m[5]).replace(/^"|"$/g, '')
    edges.push({ from: a, to: b, kind: 'er_relation', label, cardinality: `${m[2]}--${m[3]}`, source: { doc, anchor }, provenance: 'design-doc', confidence: 'EXTRACTED' })
  }
  for (const [name, id] of entities) {
    nodes.push({ id, kind: 'entity', layer: 'design', title: name, key: name, source: { doc, anchor }, meta: {} })
  }
  return { nodes, edges, title: anchor || `ER ${diagramIdx + 1}` }
}

function parseDictionary(doc, docIdx, content) {
  const nodes = []
  const edges = []
  const entities = new Map()
  let h2 = '', h3 = ''
  const lines = content.split(/\r?\n/)
  const ensureEntity = (name) => {
    const key = h3 ? `${h2} › ${h3}` : h2 || '未分组'
    if (!entities.has(key)) {
      const id = `entity:dict:${docIdx}:${entities.size}`
      entities.set(key, id)
      nodes.push({ id, kind: 'entity', layer: 'design', title: clean(h3 || h2 || '未分组'), key: clean(h3 || h2), source: { doc, anchor: key }, meta: { section: h2, subsection: h3 } })
    }
    return entities.get(key)
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const mh2 = line.match(/^##\s+(.+)$/)
    if (mh2) { h2 = clean(mh2[1]); h3 = ''; continue }
    const mh3 = line.match(/^###\s+(.+)$/)
    if (mh3) { h3 = clean(mh3[1]); continue }
    if (!/^\|\s*字段\s*\|/.test(line.trim())) continue
    const header = line.split('|').slice(1, -1).map((c) => c.trim())
    const sep = lines[i + 1] || ''
    if (!/^\s*\|[\s:|-]+\|\s*$/.test(sep)) continue
    const entityId = ensureEntity()
    let j = i + 2
    let fieldNo = 0
    for (; j < lines.length; j++) {
      const row = lines[j].trim()
      if (!row.startsWith('|')) break
      const cells = row.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
      const name = clean(cells[0])
      if (!name || /^[-—\s]+$/.test(name)) continue
      const fieldId = `field:${docIdx}:${entities.size}:${fieldNo++}:${encodeURIComponent(name)}`
      const meta = {}
      header.forEach((h, k) => { meta[clean(h)] = clean(cells[k] || '') })
      nodes.push({
        id: fieldId, kind: 'field', layer: 'design', title: name, key: name,
        source: { doc, anchor: h3 ? `${h2} › ${h3}` : h2 },
        meta: { entity: clean(h3 || h2), type: clean(cells[1] || ''), required: clean(cells[2] || ''), constraint: clean(cells[3] || ''), from: clean(cells[4] || ''), columns: meta },
      })
      edges.push({ from: entityId, to: fieldId, kind: 'has_field', label: clean(cells[1] || ''), source: { doc, anchor: h3 ? `${h2} › ${h3}` : h2 }, provenance: 'design-doc', confidence: 'EXTRACTED' })
    }
    i = j - 1
  }
  return { nodes, edges }
}

function parseInterfaces(doc, docIdx, content) {
  const nodes = []
  const edges = []
  for (const raw of content.split(/\r?\n/)) {
    const m = raw.match(/^#{3,4}\s+(?:[\d.]+\s+)?([A-Za-z_][\w.-]*)\s*（([^）]*)）/)
    if (!m) continue
    const mods = [...m[2].matchAll(/MOD-\d+/g)].map((x) => x[0])
    if (!mods.length) continue
    const id = `interface:${encodeURIComponent(m[1])}`
    nodes.push({
      id, kind: 'interface', layer: 'design', title: m[1], key: m[1],
      source: { doc, anchor: clean(raw.replace(/^#{3,4}\s+/, '')) },
      meta: { note: clean(m[2]) },
    })
    for (const modId of mods) edges.push({ from: `module:${modId}`, to: id, kind: 'exposes', label: m[1], source: { doc, anchor: m[1] }, provenance: 'design-doc', confidence: 'EXTRACTED' })
  }
  return { nodes, edges }
}

/** 解析全部设计语义 → 节点/边（不含模块/任务本身；模块 id 约定为 module:<MOD-xx>）。 */
export function parseDesignSemantics(root) {
  const docs = collectDesignDocs(root)
  const nodes = []
  const edges = []
  const diagrams = []
  let counter = 0
  for (let di = 0; di < docs.length; di++) {
    const doc = docs[di]
    const anchor = (idx) => anchorAt(doc.content, idx)
    const blockRe = /```mermaid\r?\n([\s\S]*?)```/g
    let bm
    while ((bm = blockRe.exec(doc.content)) !== null) {
      const code = bm[1]
      const first = (code.split(/\r?\n/).find((l) => l.trim()) || '').trim()
      const anc = anchor(bm.index)
      let res = null
      if (/^(flowchart|graph)\b/.test(first)) res = parseFlow(code, counter, anc, doc.rel)
      else if (/^stateDiagram/.test(first)) res = parseState(code, counter, anc, doc.rel)
      else if (/^erDiagram\b/.test(first)) res = parseER(code, counter, anc, doc.rel)
      if (res) {
        nodes.push(...res.nodes)
        edges.push(...res.edges)
        diagrams.push({ idx: counter, type: /^flowchart|^graph/.test(first) ? 'flow' : /^stateDiagram/.test(first) ? 'state' : 'er', title: res.title, nodeCount: res.nodes.length, edgeCount: res.edges.length, source: { doc: doc.rel, anchor: anc } })
        counter++
      }
    }
    // 数据字典：含「字段」表头的文档
    if (/^\|\s*字段\s*\|/m.test(doc.content)) {
      const r = parseDictionary(doc.rel, di, doc.content)
      nodes.push(...r.nodes)
      edges.push(...r.edges)
    }
    // 接口：带 MOD 标注的标题
    if (/#{3,4}\s+[\d.]+\s+[A-Za-z_]/.test(doc.content) && /MOD-\d+/.test(doc.content)) {
      const r = parseInterfaces(doc.rel, di, doc.content)
      nodes.push(...r.nodes)
      edges.push(...r.edges)
    }
  }
  // 去重（同 id 只留首个）并给边编号
  const nodeById = new Map()
  for (const n of nodes) if (!nodeById.has(n.id)) nodeById.set(n.id, n)
  const edgeSeen = new Set()
  const outEdges = []
  for (const e of edges) {
    const k = `${e.from}|${e.to}|${e.kind}|${e.label || ''}`
    if (edgeSeen.has(k)) continue
    edgeSeen.add(k)
    outEdges.push({ id: `se:${outEdges.length}`, ...e })
  }
  const counts = {}
  for (const n of nodeById.values()) counts[n.kind] = (counts[n.kind] || 0) + 1
  return { nodes: [...nodeById.values()], edges: outEdges, diagrams, counts }
}
