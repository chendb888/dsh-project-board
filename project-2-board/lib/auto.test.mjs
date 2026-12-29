/** 零模型自动模式测试：确定性蓝图生成 + 进度同步（无模型）。 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { autoBlueprint, autoSync } from './auto.js'

const R = join(process.env.TEMP || '/tmp', 'dsh-auto-test-' + Date.now())
const setup = () => {
  rmSync(R, { recursive: true, force: true })
  mkdirSync(join(R, 'docs'), { recursive: true })
  mkdirSync(join(R, 'src', 'util'), { recursive: true })
  mkdirSync(join(R, 'test'), { recursive: true })
  writeFileSync(join(R, 'docs', 'readme.md'), '# hi\nl2')
  writeFileSync(join(R, 'test', 'a.test.js'), 'test(1)')
  writeFileSync(join(R, 'src', 'util', 'x.js'), '// TODO: fix bug\nexport const a=1')
}
test('autoBlueprint 确定性生成四类任务（无模型）', () => {
  setup()
  const bp = autoBlueprint(R)
  assert.ok(bp.tasks.length >= 4)
  assert.ok(bp.sections.length >= 4)
  assert.equal(bp.generatedBy, 'auto-no-model')
  assert.ok(bp.template, '应带模板标识')
  const doc = bp.tasks.find(t => t.sectionId === 'sec-auto-doc')
  const testT = bp.tasks.find(t => t.sectionId === 'sec-auto-test')
  const todo = bp.tasks.find(t => t.sectionId === 'sec-auto-todo')
  assert.equal(doc.status, 'done')
  assert.equal(testT.status, 'done')
  assert.equal(todo.status, 'pending')
  rmSync(R, { recursive: true, force: true })
})
test('autoSync：TODO 注释消失→done；模块近期改动→running', () => {
  setup()
  const bp = autoBlueprint(R)
  autoSync(R, bp)
  const mod = bp.tasks.find(t => t.sectionId === 'sec-auto-mod')
  assert.equal(mod.status, 'running') // 刚写入 mtime 近期
  // 移除 TODO → done
  writeFileSync(join(R, 'src', 'util', 'x.js'), 'export const a=1')
  autoSync(R, bp)
  const todo = bp.tasks.find(t => t.sectionId === 'sec-auto-todo')
  assert.equal(todo.status, 'done')
  rmSync(R, { recursive: true, force: true })
})
test('autoSync：模块含测试文件→done（测试覆盖信号）', () => {
  setup()
  writeFileSync(join(R, 'src', 'util', 'x.test.js'), 'test(1)')
  const bp = autoBlueprint(R)
  autoSync(R, bp)
  const mod = bp.tasks.find(t => t.sectionId === 'sec-auto-mod')
  assert.equal(mod.status, 'done')
  rmSync(R, { recursive: true, force: true })
})
test('autoSync：文档删除→pending', () => {
  setup()
  const bp = autoBlueprint(R)
  rmSync(join(R, 'docs', 'readme.md'))
  autoSync(R, bp)
  const doc = bp.tasks.find(t => t.sectionId === 'sec-auto-doc')
  assert.equal(doc.status, 'pending')
  rmSync(R, { recursive: true, force: true })
})

test('autoSync：不修改设计文档/人工蓝图的状态（仅零模型自动蓝图生效）', () => {
  setup()
  const bp = {
    version: 2,
    project: { name: 'manual', domain: 'generic', objective: 'x', createdAt: 1, confirmedAt: 2 },
    sections: [{ id: 'sec-core', title: '核心模块', order: 1 }],
    tasks: [{ id: 't-1', sectionId: 'sec-core', title: '尚未实现的模块', description: 'x', acceptance: 'y', dependsOn: [], scope: ['docs/readme.md'], estimateMinutes: null, status: 'pending', evidence: null }],
  }
  const changed = autoSync(R, bp)
  assert.equal(changed, 0)
  assert.equal(bp.tasks[0].status, 'pending')
  rmSync(R, { recursive: true, force: true })
})
