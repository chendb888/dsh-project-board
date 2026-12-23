# Project Board · 项目白盒看板

> **Project Board · 项目白盒看板** — a domain-agnostic DSH project visualization plugin: blueprint-driven layout, real-time task status/progress/ETA, code drill-down (edit card + diff), dependency DAG, critical path, burndown chart and guide sidecar.

> 领域无关的 DSH 项目可视化插件：蓝图驱动即时布局、实时任务状态/进度/ETA、代码下钻（编辑卡+diff）、依赖 DAG、关键路径、燃尽图、导游旁路。像经营店铺一样看清你的项目全貌。

## AI 卡片（AI Usage Card） · Project Board · 项目白盒看板

> 给 AI 阅读的功能说明（类似项目 /help）。用户问「看板怎么用 / 不会用 / 有哪些功能」时，AI 先读本卡片。

- 项目：Project Board · 项目白盒看板
- 包名：@chendb888/dsh-project-board
- 适用版本：v0.6.17
- 源码：https://github.com/chendb888/dsh-project-board

### 功能清单（全部功能）
- **蓝图驱动看板**：`project_init` / `project_bootstrap` 结构化分解（板块 → 任务树 + 依赖 + 验收 + scope + 估算），文档门控。
- **实时白盒看板**：任务卡、进度环、板块分组、散任务时间序；状态 / 当前动作 / ETA 实时刷新。
- **代码下钻**：点入代码 / 编辑卡（文档可点击）、编号跳转、diff 预览。
- **依赖可视化**：依赖 DAG、关键路径高亮、燃尽图。
- **人工确认闸门**：蓝图编辑、人工确认/重开、证据门（无证据不得 done）。
- **导游解说**：因果链旁路解说（为什么这样设计 / 卡在哪 / 下一步）。
- **语音交互**：语音输入（SpeechRecognition → 输入框）+ 自动播报（speechSynthesis 朗读新回复）。
- **重启不丢态**：从会话事件日志重建，DSH 重启 / 会话 fork 后看板完整恢复。

### 如何使用
1. 安装：`dsh plugin --profile web add @chendb888/dsh-project-board`
2. 打开：在 DSH 对话界面打开项目看板页签；或对 AI 说「打开项目看板」。
3. 常用操作：
   - 新建项目蓝图：对 AI 说「给这个项目建个看板」→ AI 调用 `project_init` / `project_bootstrap`。
   - 看进度：看板卡片显示任务状态/进度/ETA；点卡片看详情与代码下钻。
   - 语音：输入框旁「🎤」语音输入，工具条「🔊 播报开 / 🔇 播报关」切换自动朗读。
4. 不会用怎么办（给 AI 的指引）：按上面功能清单逐条解释，给出第一步操作示例；需要新建/更新任务时调用看板的 `project_* / task_*` 工具。


## 0.6.17 更新说明

- 项目介绍 README 新增「AI 卡片（AI Usage Card）」章节：全部功能 + 如何使用 + v0.6.17，供 AI 读取并教用户使用（发布前门禁要求）。
- 包描述/meta 双语与读卡流程保持一致。

## 0.6.16 更新说明

- 统一双语命名格式：英文在前、中文在后（Project Board · 项目白盒看板）；README 标题、包描述、meta 与关键词改为中英双语。

## 功能特性

- **蓝图驱动看板**：`project_init` / `project_bootstrap` 结构化分解（板块→任务树+依赖+验收+scope+估算），文档门控。
- **实时白盒看板**：任务卡、进度环、板块分组、散任务时间序；状态/当前动作/ETA 实时刷新。
- **代码下钻**：点入代码/编辑卡（可点击开文档）、编号跳转、diff 预览。
- **依赖可视化**：依赖 DAG（SVG 流程图）、关键路径高亮、燃尽图。
- **人工确认闸门**：蓝图编辑、人工确认/重开、证据门（无证据不得 done）。
- **导游解说**：因果链旁路解说（为什么这样设计/卡在哪/下一步）。
- **语音交互**（0.2.0+）：语音输入（SpeechRecognition→composer）+ 自动播报（speechSynthesis 读新回复）。
- **重启不丢态**：状态从会话事件日志重建，DSH 重启/会话 fork 后看板完整恢复。

## 安装

```bash
dsh plugin --profile web add @chendb888/dsh-project-board
```

或在 DSH 插件管理器安装 `@chendb888/dsh-project-board`。

## 使用

1. 在项目目录对话：`project_bootstrap` 扫描生成蓝图（文档先行）或 `project_init` 手动分解。
2. 人工确认蓝图后，`task_claim` 领取任务、`task_done` 附证据完成。
3. 打开「看板」视图页签查看实时进度、依赖 DAG、关键路径。
4. 点任务卡下钻代码/编辑卡；导游旁路提供因果解说。

## 版本更新说明

### 0.6.15（2026-12-18）
- 修复 `client.js` 注册 id 为发布名 `@chendb888/dsh-project-board`；`package.json` 补 `repository` 字段，便于 DSH 官方插件市场统计下载量。

### 0.6.3（2026-11-22）
- 📝 补充 **README + CHANGELOG** 项目说明文档并纳入 npm 发布，用户可在 npm/GitHub 看到完整功能说明与逐版本更新内容。
- 0.3.0–0.6.2 迭代明细见 `docs/baseline/16_迭代变更记录与现状基线.md`。

### 0.2.0（2026-11-20）
- ✨ 新增**语音输入**（SpeechRecognition→composer）与**自动播报**（speechSynthesis 读新回复）。
- ✨ 依赖关系改 **SVG 流程图**（节点+箭头+状态色）；进度改**动态加载%**。
- ✨ 最新对话**即时可见**（tool/call 即刻记入活动流）。
- 📦 重发 npm + 推 GitHub + 更新官方市场条目。

### 0.1.0（2026-11-20）
- 🎉 首次正式发布到 npm（`@chendb888/dsh-project-board`）。
- 蓝图初始化、实时白盒看板、代码下钻、编号跳转、关键路径、燃尽图、依赖 DAG、面板内蓝图编辑、人工确认/重开闸门、导游解说。

> 完整迭代记录见 [`docs/baseline/16_迭代变更记录与现状基线.md`](docs/baseline/16_迭代变更记录与现状基线.md)。

## 数据与隐私

- 蓝图结构落盘项目目录 `.dsh-project/`；运行时状态以会话事件日志为唯一事实源。
- 卸载不删除项目内 `.dsh-project/` 数据。

## 许可

MIT