/**
 * 设计文档结构提取（项目四 · 文档驱动同步，DPV-UVM-019 §3）
 *
 * 从设计文档中确定性解析（零模型、只读）：
 *  - 模块表：| MOD-01 | 领域结构化建模器 | 责任描述 |
 *  - 代码架构文件树：带 MOD-xx 标注的目录/文件（子项继承目录标号）
 *  - 文档任务：### t-xxx 标题 / ORC 编排表行 / 进度表行 / 增补任务行
 *  - 章节括号声明：如 （contracts/validator.js，MOD-05）
 *
 * 文档目录优先 docs/baseline/*.md，否则递归 docs/**\/*.md。
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

export const normPath = (p) => String(p == null ? '' : p).replace(/\\/g, '/').replace(/^\.\//, '')
export const trimPrefix = (p) => normPath(p).replace(/\/+$/, '')

/** 从模块名称派生可匹配板块标题的关键词（去括号、取空格前的主体）。 */
export function moduleKeywords(title) {
  const raw = String(title == null ? '' : title).trim()
  const noParen = raw.replace(/[（(][^）)]*[）)]/g, '').trim()
  const head = noParen.split(/\s+/)[0]
  const out = new Set()
  for (const k of [raw, noParen, head]) if (k && k.length >= 2) out.add(k)
  return [...out]
}

/** 抽取文本中的任务 id（要求左边界不是字母/数字/_/-，避免 project-2-board 之类误命中）。 */
export function taskIdsIn(text) {
  const out = new Set()
  const re = /(^|[^A-Za-z0-9_-])(t-[a-z0-9][a-z0-9-]*)/gi
  for (const m of String(text == null ? '' : text).matchAll(re)) out.add(m[2])
  return [...out]
}

/** 收集设计文档（docs/baseline 优先，否则 docs 递归）。 */
export function collectDesignDocs(root) {
  const docsDir = join(root, 'docs')
  const baseline = join(docsDir, 'baseline')
  const out = []
  const walk = (dir, relBase, depth) => {
    if (depth > 6) return
    let entries = []
    try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return }
    for (const e of entries) {
      if (e.name.startsWith('.') || e.name === 'node_modules' || e.name === 'images' || e.name === 'assets') continue
      const p = join(dir, e.name)
      const rel = relBase ? relBase + '/' + e.name : e.name
      if (e.isDirectory()) walk(p, rel, depth + 1)
      else if (/\.md$/i.test(e.name)) out.push('docs/' + rel)
    }
  }
  if (existsSync(baseline)) {
    let es = []
    try { es = readdirSync(baseline, { withFileTypes: true }) } catch {}
    const md = es.filter((e) => e.isFile() && /\.md$/i.test(e.name)).map((e) => e.name).sort()
    if (md.length) for (const name of md) out.push('docs/baseline/' + name)
  }
  if (!out.length && existsSync(docsDir)) walk(docsDir, '', 0)
  const docs = []
  for (const rel of out) {
    try {
      const abs = join(root, rel)
      const st = statSync(abs)
      if (!st.isFile() || st.size > 2 * 1024 * 1024) continue
      docs.push({ rel, content: readFileSync(abs, 'utf8'), mtimeMs: st.mtimeMs, size: st.size })
    } catch { /* 跳过不可读文档 */ }
  }
  return docs
}

const STATUS_CELL = /^(done|pending|running|blocked|完成|进行中|阻塞|待做|正在做)$/i
const cleanTitle = (s) => String(s == null ? '' : s).replace(/[✅🔄⏳❌✔️]+\s*$/u, '').trim()

function pathTokens(s) {
  const out = []
  const re = /[A-Za-z0-9_.\-]+(?:\/[\*A-Za-z0-9_.\-{}]+)+\/?|\b[A-Za-z0-9_\-]+\.(?:js|mjs|cjs|ts|tsx|json|md|yml|yaml|py|css|html|vue|go|rs)\b/g
  for (const m of String(s == null ? '' : s).matchAll(re)) {
    const raw = m[0]
    const tok = normPath(raw)
    const noSlash = tok.replace(/\/+$/, '')
    const last = noSlash.split('/').pop() || ''
    const keep = raw.endsWith('/') || tok.includes('/*') || /\.[A-Za-z0-9]{1,8}$/.test(last)
    if (keep && tok.length > 1) out.push(tok)
  }
  return out
}
const looksLikePaths = (cell) => String(cell || '').includes('/') && /^[A-Za-z0-9_.\-*{}/, +\\]+$/.test(String(cell || ''))

function titleFromDescription(desc) {
  let t = String(desc || '').trim()
  if (!t) return ''
  t = t.split(/[，,。；;（(]/)[0].trim()
  return t.length > 32 ? t.slice(0, 30) + '…' : t
}

/** 解析设计文档 → 模块索引 + 文档任务清单。 */
export function parseDesignDocs(root) {
  const docs = collectDesignDocs(root)
  const modules = new Map()
  const pathEntries = []
  const ensure = (id) => {
    if (!modules.has(id)) modules.set(id, { id, title: id, desc: '', keywords: [id], paths: new Set(), docs: new Set() })
    return modules.get(id)
  }
  const addPath = (id, p, doc) => {
    const m = ensure(id)
    if (p) m.paths.add(p)
    if (doc) m.docs.add(doc)
  }
  const taskMap = new Map()
  const ensureTask = (id) => {
    if (!taskMap.has(id)) {
      taskMap.set(id, { id, title: '', dependsOn: new Set(), outputs: new Set(), acceptance: '', description: '', docStatus: '', docs: new Set() })
    }
    return taskMap.get(id)
  }

  const hash = createHash('sha256')
  let maxMtime = 0
  for (const d of docs) {
    hash.update(d.rel).update('\0').update(d.content).update('\0')
    if (d.mtimeMs > maxMtime) maxMtime = d.mtimeMs
    const lines = d.content.split(/\r?\n/)

    // 1) 模块表：| MOD-01 | 名称 | 责任 |
    for (const line of lines) {
      const m = line.match(/^\|\s*(MOD-\d+)\s*\|\s*([^|]+?)\s*\|(.*)$/)
      if (!m) continue
      const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
      const mod = ensure(m[1])
      if (mod.title === m[1] || !mod.title) {
        mod.title = m[2].trim()
        mod.keywords = moduleKeywords(mod.title)
      }
      if (!mod.desc && cells[2] && !/^[-—]+$/.test(cells[2])) mod.desc = cells[2]
      mod.docs.add(d.rel)
    }

    // 2) 文档任务：标题 / 表格行
    for (const line of lines) {
      const hm = line.match(/^#{2,4}\s+(t-[a-z0-9][a-z0-9-]*)\s*(?:[·:：\-—]\s*)?(.*)$/i)
      if (hm) {
        const task = ensureTask(hm[1])
        const title = cleanTitle(hm[2])
        if (title) task.title = title
        if (/[✅✔️]/u.test(hm[2])) task.docStatus = 'done'
        task.docs.add(d.rel)
        continue
      }
      const trimmed = line.trim()
      if (!trimmed.startsWith('|') || !taskIdsIn(trimmed).length) continue
      const cells = trimmed.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
      const pureIds = []
      const titledIds = []
      cells.forEach((cell, i) => {
        const exact = cell.match(/^(t-[a-z0-9][a-z0-9-]*)$/i)
        if (exact) { pureIds.push({ i, id: exact[1] }); return }
        const withTitle = cell.match(/^(t-[a-z0-9][a-z0-9-]*)\s+(.+)$/i)
        if (withTitle) titledIds.push({ i, id: withTitle[1], title: cleanTitle(withTitle[2]) })
      })
      // 多个「t-id 标题」并列的单元格 → 一行声明多个任务（如 t-m7-scatter | t-m7-cover | ...）
      if (titledIds.length >= 2 && pureIds.length === 0) {
        for (const x of titledIds) {
          const task = ensureTask(x.id)
          if (x.title && !task.title && x.title.length >= 2 && !/^[/\-]/.test(x.title)) task.title = x.title
          task.docs.add(d.rel)
        }
        continue
      }
      const dc = titledIds.length === 1 ? titledIds[0] : (pureIds[0] || titledIds[0])
      if (!dc) continue
      const task = ensureTask(dc.id)
      if (dc.title && !task.title && dc.title.length >= 2 && !/^[/\-]/.test(dc.title)) task.title = dc.title
      task.docs.add(d.rel)
      for (const p of pureIds) if (p.id.toLowerCase() !== dc.id.toLowerCase()) task.dependsOn.add(p.id)
      let descCell = ''
      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i]
        if (i === dc.i || !cell) continue
        if (STATUS_CELL.test(cell)) { if (!task.docStatus) task.docStatus = cell; continue }
        const ids = taskIdsIn(cell)
        if (ids.length) {
          const rest = cell.replace(/t-[a-z0-9][a-z0-9-]*/gi, '').replace(/[\s,，、/→>+\-—–|]/g, '')
          if (!rest) {
            for (const id of ids) if (id.toLowerCase() !== dc.id.toLowerCase()) task.dependsOn.add(id)
            continue
          }
        }
        if (i > dc.i) for (const p of pathTokens(cell)) task.outputs.add(p)
        if (!descCell && cell.length >= 6 && !looksLikePaths(cell) && !/^\d+\s*m$/i.test(cell) && !/^[—\-]+$/.test(cell)) descCell = cell
      }
      if (descCell && !task.description) task.description = descCell
      if (cells.length >= 5) {
        const last = cells[cells.length - 1]
        if (last && last !== descCell && !STATUS_CELL.test(last) && !/^[—\-]+$/.test(last) && !/^\d+\s*m$/i.test(last)) task.acceptance = last
      }
    }

    // 3) 围栏代码树（仅处理含 MOD 标注的块）
    const blocks = [...d.content.matchAll(/```[a-zA-Z0-9]*\r?\n([\s\S]*?)```/g)].map((x) => x[1])
    for (const block of blocks) {
      if (!/MOD-\d+/.test(block)) continue
      const stack = []
      let inTree = false
      for (const raw of block.split(/\r?\n/)) {
        if (!raw.trim()) continue
        const indent = raw.match(/^\s*/)[0].length
        const body = raw.trim()
        const mm = body.match(/^(\S+)\s*(.*)$/)
        if (!mm) continue
        const token = mm[1]
        const ann = mm[2] || ''
        // 代码树根行：Windows 盘符根（E:\repo\）、indent 0 的 "root/"、"./" 等
        const rootLike = !ann && indent === 0 && (/^[A-Za-z]:[\\/]/.test(token) || token.endsWith('/') || token.endsWith('\\'))
        if (!inTree && rootLike) { inTree = true; stack.length = 0; continue }
        if (!inTree) continue
        while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop()
        const parent = stack.length ? stack[stack.length - 1].path : ''
        const isDir = token.endsWith('/') || token.endsWith('\\')
        const rel = normPath(token).replace(/\/+$/, '')
        if (!rel || rel === '.') continue
        const full = parent ? parent + '/' + rel : rel
        const own = [...ann.matchAll(/MOD-\d+/g)].map((x) => x[0])
        const inherited = stack.length ? [...stack[stack.length - 1].mods] : []
        const mods = [...new Set([...own, ...inherited])]
        if (isDir) stack.push({ indent, path: full, mods })
        if (mods.length) {
          pathEntries.push({ path: full, isDir, mods, doc: d.rel })
          for (const id of mods) addPath(id, isDir ? full + '/' : full, d.rel)
        }
      }
    }

    // 4) 标题/行内声明：如 （contracts/validator.js，MOD-05）
    for (const line of lines) {
      if (!/MOD-\d+/.test(line)) continue
      const mm = line.match(/（([^（）]*(?:\.js|\/)[^（）]*)）/u)
      if (!mm) continue
      const mods = [...mm[1].matchAll(/MOD-\d+/g)].map((x) => x[0])
      const p = normPath(mm[1].split(/[，,]/)[0].trim())
      if (!mods.length || !p || !(p.includes('/') || p.endsWith('.js'))) continue
      pathEntries.push({ path: p, isDir: false, mods, doc: d.rel })
      for (const id of mods) addPath(id, p, d.rel)
    }
  }

  const listed = [...modules.values()].sort((a, b) => a.id.localeCompare(b.id))
  const tasks = [...taskMap.values()].map((t) => {
    let title = t.title
    if (!title || title === t.id) title = titleFromDescription(t.description) || (t.outputs.size ? [...t.outputs][0].split('/').pop() : '') || t.id
    return {
      id: t.id,
      title,
      dependsOn: [...t.dependsOn].sort(),
      outputs: [...t.outputs].sort(),
      acceptance: t.acceptance || '',
      description: t.description || '',
      docStatus: t.docStatus || '',
      docs: [...t.docs].sort(),
    }
  })
  return {
    docsCount: docs.length,
    docsDigest: docs.length ? 'sha256:' + hash.digest('hex') : null,
    maxMtimeMs: maxMtime,
    modules: listed.map((m) => ({
      id: m.id,
      title: m.title,
      desc: m.desc,
      keywords: m.keywords,
      paths: [...m.paths].sort(),
      docs: [...m.docs].sort(),
    })),
    pathEntries,
    tasks,
  }
}

/** 路径是否与另一路径重叠（相等，或互为目录前缀）。 */
export function pathsOverlap(a, b) {
  const x = trimPrefix(a)
  const y = trimPrefix(b)
  if (!x || !y) return false
  return x === y || x.startsWith(y + '/') || y.startsWith(x + '/')
}

/** 文件是否落在模块声明的路径下（模块路径可为目录或文件）。 */
export function fileInModulePath(file, modPath) {
  const f = trimPrefix(file)
  const m = trimPrefix(modPath)
  if (!f || !m) return false
  return f === m || f.startsWith(m + '/')
}

/** 文件对应的设计文档模块 id 列表（按模块路径前缀）。 */
export function modulesForFile(file, modules) {
  return (modules || []).filter((m) => (m.paths || []).some((p) => fileInModulePath(file, p))).map((m) => m.id)
}

/**
 * 板块 ↔ 设计文档模块关联权重（标题关键词 10 > 任务 scope 重叠 4 > region.codeRoots 2）。
 * 返回 Map<sectionId, Map<moduleId, weight>>；只包含有任务的可见板块。
 */
export function sectionModuleWeights(bp, modules) {
  const out = new Map()
  const tasks = (bp && Array.isArray(bp.tasks)) ? bp.tasks : []
  const regions = (bp && bp.layout && Array.isArray(bp.layout.regions)) ? bp.layout.regions : []
  for (const s of (bp && Array.isArray(bp.sections)) ? bp.sections : []) {
    const st = tasks.filter((t) => t.sectionId === s.id)
    if (!st.length) continue
    const scopes = []
    for (const t of st) for (const raw of t.scope || []) {
      const p = trimPrefix(String(raw == null ? '' : raw).split(':')[0])
      if (p) scopes.push(p)
    }
    const sregions = regions.filter((r) => (r.sectionIds || []).includes(s.id))
    const mods = new Map()
    for (const m of modules || []) {
      let w = 0
      if ((m.keywords || []).some((k) => k && String(s.title || '').includes(k))) w = 10
      for (const p of m.paths || []) {
        if (scopes.some((sc) => pathsOverlap(sc, p))) w = Math.max(w, 4)
        if (sregions.some((r) => (r.codeRoots || []).some((cr) => pathsOverlap(cr, p)))) w = Math.max(w, 2)
      }
      if (w > 0) mods.set(m.id, w)
    }
    out.set(s.id, mods)
  }
  return out
}
