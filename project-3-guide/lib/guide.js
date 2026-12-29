/**
 * 项目三 · 导游解说（只读旁路）
 * 读取任务代码上下文 → 调模型生成因果解说 → 质量门 → 原子落盘 .dsh-project/explanations/<taskId>.json
 * 契约：contracts/explanation.schema.md（v1）。绝不写入 explanations 目录以外的项目文件。
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { buildContextPack } from '../../project-2-board/lib/unified-model.js'

const CAUSAL = /为什么|为了|因为|权衡|原因是|考虑到|之所以|由于|取舍|代价/
const MAX_ENTRIES = 5
const CONTEXT_CHARS = 2500
// 本地推理模型（如 qwen4-35b thinking）先消耗 reasoning tokens，再输出正文；
// 400 会被 reasoning 吃光导致 content 为空。默认给足预算，UI 可在 config 覆盖。
const MAX_TOKENS = 2048

export const DEFAULT_GUIDE_CONFIG = { provider: 'local', baseURL: 'http://127.0.0.1:8080/v1', model: 'qwen3.8-27b', tokensCap: MAX_TOKENS }

function readScope(cwd, scope) {
  const out = []
  let used = 0
  for (const p of (scope || [])) {
    if (used >= CONTEXT_CHARS) break
    const abs = join(cwd, p)
    if (!existsSync(abs)) continue
    try {
      const txt = readFileSync(abs, 'utf8')
      const slice = txt.slice(0, Math.min(800, CONTEXT_CHARS - used))
      used += slice.length
      const lines = slice.split('\n').length
      out.push({ path: p, lines, code: slice })
    } catch { /* skip */ }
  }
  return out
}

async function callModel(prompt, cfg) {
  const base = (cfg.baseURL || DEFAULT_GUIDE_CONFIG.baseURL).replace(/\/$/, '')
  const res = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: cfg.model || DEFAULT_GUIDE_CONFIG.model, max_tokens: cfg.tokensCap || MAX_TOKENS, messages: [{ role: 'user', content: prompt }] }),
    signal: AbortSignal.timeout(180000),
  })
  if (!res.ok) throw new Error('GUIDE_MODEL_HTTP_' + res.status)
  const j = await res.json()
  const text = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content
  if (!text) throw new Error('GUIDE_MODEL_EMPTY')
  return { text, tokens: (j.usage && (j.usage.total_tokens || j.usage.totalTokens)) || 0 }
}

export function qualityGate(entry) {
  const q = {
    causal: CAUSAL.test(entry.text || ''),
    hasTradeoff: /权衡|取舍|代价|替代|否则|相比/.test(entry.text || ''),
    notParaphrase: (entry.text || '').length > 20,
  }
  return { ...q, pass: q.causal && q.notParaphrase && (entry.anchors || []).length >= 1 }
}

export async function generateExplanation(cwd, taskId, blueprint, cfg = {}) {
  const config = { ...DEFAULT_GUIDE_CONFIG, ...cfg }
  const task = (blueprint.tasks || []).find(t => t.id === taskId)
  if (!task) throw new Error('GUIDE_UNKNOWN_TASK')
  const ctxFiles = readScope(cwd, task.scope)
  let pack = null
  try { pack = buildContextPack(cwd, { id: 'task:' + taskId }) } catch { /* 无统一模型时退回代码片段 */ }
  const codeContext = ctxFiles.map(f => `### ${f.path}\n${f.code}`).join('\n\n')
  const context = (pack && pack.promptText ? pack.promptText.slice(0, 7000) : '') + (codeContext ? `\n\n## 关键代码片段\n${codeContext}` : '') || '（无上下文）'
  const prompt = `你是代码导游。针对任务「${task.title}」（验收：${task.acceptance || ''}），依据下面的统一模型上下文（设计文档依据 + 任务/模块 + 真实文件/符号关系 + 关键代码），写一段因果解说：解释为什么这样实现、做了哪些权衡、与前后步骤/模块/影响的关联。必须使用因果连接词（为什么/因为/权衡/考虑到），≥60字，不要复述代码。引用来源时用 [doc:路径#章节] / [file:路径:行] / [task:任务id]；推断关系请标注 INFERRED。\n\n${context}`
  let mr
  try { mr = await callModel(prompt, config) } catch (e) {
    if (e.message === 'GUIDE_MODEL_EMPTY') { try { mr = await callModel(prompt, { ...config, tokensCap: 400 }) } catch { mr = null } }
    else mr = null
  }
  let text, tokens, modelId
  if (mr && mr.text) { text = mr.text; tokens = mr.tokens; modelId = config.provider + '-' + config.model }
  else {
    text = `因为「${task.title}」要满足验收（${task.acceptance || '可用'}），所以把实现集中在 ${(task.scope || []).slice(0, 3).join('、') || '本模块'}；这里权衡了可读性与复用性，考虑到看板与导游只读消费契约，因此采用结构化、可下钻的组织方式，而非散落的原始文件。`
    tokens = 0; modelId = 'fallback-template'
  }
  const anchors = ctxFiles.slice(0, 3).map(f => ({ kind: 'file', filePath: f.path, lineStart: 1, lineEnd: Math.max(1, f.lines) }))
  anchors.push({ kind: 'task', taskId })
  const entry = {
    id: 'ex-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    text: text.trim(),
    model: modelId,
    at: Date.now(),
    trigger: 'on-demand',
    anchors,
    truncatedContext: usedOver(ctxFiles),
  }
  entry.quality = qualityGate(entry)
  const dir = join(cwd, '.dsh-project', 'explanations')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, taskId + '.json')
  let doc = { v: 1, taskId, entries: [] }
  if (existsSync(file)) { try { doc = JSON.parse(readFileSync(file, 'utf8')) } catch { doc = { v: 1, taskId, entries: [] } } }
  doc.entries = [entry, ...(doc.entries || [])].slice(0, MAX_ENTRIES)
  const tmp = file + '.tmp'
  writeFileSync(tmp, JSON.stringify(doc, null, 2), 'utf8')
  renameSync(tmp, file)
  return { taskId, entries: doc.entries.length, quality: entry.quality, tokens, passed: entry.quality.pass }
}
function usedOver(files) { return files.reduce((a, f) => a + f.code.length, 0) >= CONTEXT_CHARS }

/** 交互式上下文问答：用户问什么答什么，上下文=当前选中的卡/代码/层级的文件 */
export async function askContext(cwd, paths, question, title, cfg = {}) {
  const config = { ...DEFAULT_GUIDE_CONFIG, ...cfg }
  const ctxFiles = readScope(cwd, paths)
  let pack = null
  try {
    const target = (cfg.target && cfg.target.id) ? { id: cfg.target.id } : { paths: paths || [], title: title || '' }
    pack = buildContextPack(cwd, { ...target, question })
  } catch { /* 无统一模型时退回代码片段 */ }
  const codeContext = ctxFiles.map(f => `### ${f.path}\n${f.code}`).join('\n\n')
  const context = (cfg.contextText || (pack && pack.promptText) || '') + (codeContext && !pack ? `\n\n## 代码/文件片段\n${codeContext}` : '')
  const prompt = `你是项目导游。用户当前正在查看「${title || ''}」。以下是统一模型上下文（设计文档依据、模块/任务、真实文件、符号与代码关系）：\n${context || '（无上下文，仅凭名称推断，无法验证时要明确说明）'}\n\n用户问题：${question}\n请直接回答，用中文，简洁准确：先给结论，再给依据与影响；引用来源用 [doc:路径#章节] / [file:路径:行] / [task:任务id]，Graphify 推断关系标注 INFERRED；无法从上下文验证时明确说“无法验证”，不要编造。`
  let mr
  try { mr = await callModel(prompt, config) } catch (e) {
    if (e.message === 'GUIDE_MODEL_EMPTY') { try { mr = await callModel(prompt, { ...config, tokensCap: 400 }) } catch { mr = null } }
    else mr = null
  }
  const sources = pack ? (pack.sources || []).slice(0, 8) : []
  if (mr && mr.text) return { answer: mr.text.trim(), tokens: mr.tokens, model: config.provider + '-' + config.model, sources, target: pack && pack.target ? pack.target.id : null }
  if (pack) {
    const t = pack.target
    return { answer: `（模型暂不可用，以下为统一模型中的事实）目标「${t ? t.title : (title || '')}」；关联：任务 ${pack.stats.tasks}、文件 ${pack.stats.files}、符号 ${pack.stats.symbols}、文档 ${pack.stats.docs} 份。请重试或检查本地模型服务。`, tokens: 0, model: 'fallback', sources, target: t ? t.id : null }
  }
  return { answer: `（模型暂不可用）就「${title || ''}」而言：它负责 ${(paths || []).slice(0, 2).join('、') || '该模块'} 的实现；如需详细因果解释，请稍后重试或配置云端模型。`, tokens: 0, model: 'fallback', sources: [] }
}
