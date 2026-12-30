# Changelog

本文件记录 `@chendb888/dsh-project-board`（项目白盒看板）逐版本变更。
格式参考 [Keep a Changelog](https://keepachangelog.com/)，版本遵循 [SemVer](https://semver.org/)。
迭代内部编号（V2.x）与发布版本对照见 `docs/baseline/16_迭代变更记录与现状基线.md`。

## [0.6.23] - 2026-12-29

### Added
- 补充开源协议声明：新增 LICENSE（MIT）文件，package.json 增加 `"license": "MIT"` 字段，npm / GitHub / 魔搭 均可见协议。

## [0.6.22] - 2026-12-29

### Fixed
- 重新发布 0.6.22：把 README 的 AI 卡片（AI Usage Card）补进 npm 包与魔搭仓库的 README——0.6.21 发布时 AI 卡片只写进了 GitHub，npm/魔搭 用的快照 README 仍是旧版。功能与 0.6.21 相同（文件星图、项目图谱 Bento、统一模型与 AI 导游、设计文档同步等）。

## [0.6.21] - 2026-12-29

### Changed
- **文件星图**：文件依赖视图由环形气泡图重做为深空星座星图（页签更名「文件星图」）。确定性力导向布局让同一数据始终落在同一片星空；按顶层目录归为 5 个彩色星团，节点大小由代码符号数与依赖度决定，带光晕、星芒与选中轨道环；深空星尘、银河尘带、星云与轨道弧线分层渲染。
- **星图交互**：34 个文件标签全部经碰撞避让放置、无重复重叠；点击星体在右侧查看详情并聚焦其直接依赖（其他星体淡出），双击打开源码；支持拖动平移与 ＋/－/⟲ 缩放（1–2.6×），保留 EXTRACTED 实线 / INFERRED 虚线图例及目录星团统计。
- 新增布局预览 [docs/images/file-star-map-preview.png](docs/images/file-star-map-preview.png)。

## [0.6.20] - 2026-12-29

### Fixed
- **蓝图证据门修复**：`autoSync` 的“按文件存在/测试覆盖自动标 done”现在只对 `generatedBy=auto-*` 的零模型自动蓝图生效；设计文档驱动/人工确认的蓝图不再被自动改写状态，避免批准提案后新生成的任务被无证据标为 `done` 而通不过校验。修复后 `t-sync-mod-01` 恢复为 `pending`、蓝图 `digest` 重算，全量测试恢复通过。
- **板块 Bento 卡片收尾**：板块标题独占首行，MOD 标签移到数字下方（大卡片显示全称标签、小卡片只显示编号），避免长板块名被徽标挤成省略号。

## [0.6.19] - 2026-12-29

### Changed
- **项目图谱「板块总览」重做**：由环形气泡图改为按代码节点规模排布的 Bento 模块地图——每板块一张卡片（大数字代码节点数、文件数、节点占比进度条、设计模块 MOD 标签；大板块跨两行突出显示，其余板块 2×2 网格）；无代码板块收进底部「暂无代码节点」虚线标签栏；跨板块依赖以摘要行展示。修复旧版散落小虚线圆、球大小失衡、标签重叠与大片空白。

## [0.6.18] - 2026-12-29

### Added
- **统一模型（DPV-UVM-019 Phase 2/3）**：`design-semantics.js` 解析设计文档 Mermaid 流程图、状态机、ER 图、数据字典字段表与带 MOD 标注的接口；`unified-model.js` 合成设计语义 + 蓝图任务/板块 + 真实文件 + Graphify 符号/调用边 + 跨层推断链接（标 INFERRED），产出 `.dsh-project/unified-model.json` 与文件级依赖图。
- **模块上下文包与导航/导游**：`buildContextPack` / `GET /project-board/api/context` / 新 Agent 工具 `project_context`（按模块、任务、文件、符号、状态、实体、字段取上下文）；`guide_ask` / `guide_explain` 改读统一上下文包，回答要求带 `[doc:路径#章节]` / `[file:路径:行]` / `[task:id]` 来源，推断关系标 INFERRED。
- **统一视图 UI**：项目图谱卡新增页签「板块总览 / 业务流程 / 状态转换 / ER·数据字典 / 文件依赖」；统一节点详情显示来源与关联（可点开文件、跳转节点）；详情侧栏支持「问导游」并展示回答来源。
- **提案安全**：提案记录生成时蓝图 `baseDigest`；批准前校验，若蓝图在提案后已被更新返回 409 并拒绝覆盖；提案列表与看板提案条展示差异摘要（新增/修改/删除任务与板块）。

### Fixed
- 修复 `/project-board/api/proposals` 的 POST 从 query 而非 body 取 root 导致批准/拒绝返回 `missing-root` 的问题。
- 文档任务路径 token 过滤噪声，减少无效输出路径。

## [0.6.17] - 2026-12-29

### Added
- **设计文档驱动同步（DPV-UVM-019 Phase 1）**：
  - `design-docs.js`：确定性解析设计文档的模块表 / 代码架构树（MOD 标注与路径继承）/ ORC 任务表（标题、依赖、产出物、验收、状态）。
  - `doc-sync.js`：扫描真实文件夹结构，与设计文档、现有蓝图对齐；补齐文档定义但蓝图缺失的任务/板块、按真实文件补全 scope；已确认蓝图只生成 `proposals` 待人工批准，未确认蓝图直接落盘；输出缺失路径与未归属文件报告。
  - 新工具 `project_sync` 与 `POST /project-board/api/doc-sync`；看板图谱卡新增「同步文档」按钮与设计文档状态/过期提示。
- 设计基线新增 `19_统一可视化与文件关系设计说明书.md`（DPV-UVM-019）。

### Changed
- **项目图谱总览 = 项目总览板块**：按蓝图可见板块分组（同序同名、每板块一个气泡、无代码板块保留为虚线圈）；代码归属优先使用设计文档模块→路径索引，其次任务 scope / region.codeRoots，未归属代码进「其他」气泡。

## [0.6.16] - 2026-12-29

### Added
- **项目图谱板块（Graphify 只读接入）**：根视图原「小工具」卡片替换为「项目图谱」。
  - `GET /project-board/api/graph`：全项目 community 级模块总览；按任务 scope 命中代码节点 + 1-hop 影响面子图（≤150 节点裁剪，剔除 external 与 contains 噪声边）。
  - `POST /project-board/api/graph-refresh`：在本机运行 `graphify extract . --code-only`（纯 AST，不调用模型）重建 `graphify-out/graph.json`。
  - 显示图谱更新时间与过期提示（源文件 mtime 晚于图谱）；边区分 EXTRACTED（实线）/ INFERRED（虚线）；点节点打开现有 CodeView；任务下拉按 scope 高亮，支持节点/文件搜索与任务编号跳转。
  - 燃尽图与任务流程图折叠进「项目总览」；图谱不进入任务状态机、不写蓝图/会话事件。
- `project-2-board/lib/graph.js` 与 6 个图谱路由测试。

### Fixed
- `client.js` 客户端模块注册 id 统一为包名 `@chendb888/dsh-project-board`（修复 profile 内注册 id 与包名不一致导致看板页签不加载）。

## [0.6.11] - 2026-11-28

### Fixed
- **投影依赖字段防御**：`dependsOn`/`scope` 非数组（误传字符索引对象）时安全规范化，修复板块依赖图崩溃致视图空白。
- **task_add 入口规范化**：依赖/范围自动转数组。

### Changed
- 投影 stateVersion 升级触发干净重建，蓝图结构变更即时生效。

## [0.6.4] - 2026-11-22

### Added
- **事件驱动自动同步**：投影在 `tool/result`、`turn/end`、`assistant/message` 即时触发 autoSync，任务完成即同步进度（不再仅靠 20s 轮询）。
- **同步开关 + 手动同步**：`sync-config.json` 控制自动同步开/关；总览面板新增 🔄 手动同步与开/关按钮；20s 轮询作为备份。

### Changed
- 自动同步与手动/事件驱动协同，避免重复刷新。

### 更新位置
![0.6.4 更新位置](https://raw.githubusercontent.com/chendb888/dsh-project-board/main/docs/images/update-0.6.4.png)

① 右上同步控制区（事件驱动同步 + 🔄手动 + 开/关）；② 板块进度卡（任务完成即时同步 + 动态进度条）。红虚线框 = 更新区域。

## [0.6.3] - 2026-11-22

### Added
- 补充 **README.md**（功能特性 + 安装 + 使用 + 版本更新说明）与 **CHANGELOG.md**（逐版本变更），纳入 npm 发布文件。
- 完善上架材料：用户可在 npm/GitHub/DSH 市场看到完整项目说明与更新内容。

## [0.6.2] - 2026-11-22

### Added
- **自动同步全覆盖**：autoSync 覆盖所有有 scope 的任务（不覆盖真实 running 任务）。
- **文档总览同步**：总览显示 ⚡ 自动同步状态 + 基线版本；补齐 02/08/11/17 现状基线文档。

![0.6.2 更新位置](https://raw.githubusercontent.com/chendb888/dsh-project-board/main/docs/images/update-0.6.2.png)

## [0.6.1] - 2026-11-22

### Added
- **零散任务计量**：`metricsOf` 回退 activity（真实 t0/t1 耗时）+ TOOL_EST 工具估算；done 卡显示实耗/估算。

### Changed
- 重装 tgz bundle 验证。

![0.6.1 更新位置](https://raw.githubusercontent.com/chendb888/dsh-project-board/main/docs/images/update-0.6.1.png)

## [0.6.0] - 2026-11-22

### Added
- **M6 完成**：
  - `auto-enh`：模块按测试覆盖/构建信号判定 done。
  - `spd`：领域模板（web-app / library / docs / default）+ PDF 文本提取建板。
- 测试增至 60 绿。

![0.6.0 更新位置](https://raw.githubusercontent.com/chendb888/dsh-project-board/main/docs/images/update-0.6.0.png)

## [0.5.0] - 2026-11-22

### Added
- **零模型自动模式**：`auto.js` 确定性扫描生成蓝图（文档/测试/模块/TODO）+ auto-sync 按文件/测试/TODO 真实信号判进度（20s）。
- 无需 Agent init/claim/done；⚡ 自动建板按钮。
- 新增 18 自动模式设计文档；全量 56 测试绿（+auto3）。

![0.5.0 更新位置](https://raw.githubusercontent.com/chendb888/dsh-project-board/main/docs/images/update-0.5.0.png)

## [0.4.0] - 2026-11-21

### Added
- **正式开源**：MIT LICENSE + package license=MIT；GitHub 公开 + npm 公开。
- **依赖 SVG 流程图**：节点 + 箭头 + 状态色，横向布局（左→右，层=列），可横滚。
- **动态加载进度**：类似游戏读条每秒上升，done=100%。
- **编号跳转 / 关键路径高亮 / 燃尽图 / 依赖 DAG**；面板内蓝图编辑。
- **最新对话即时可见**：tool/call 即刻记入活动流（running）。
- **导游即场交互**：每层级 🧭 卡问答框（输入+问+🎤）→ /api/ask → 质量门 → answer。
- **对话框常驻**：跨层级/跨页保留真实 composer，锁定当前任务上下文。
- **真实用量计量**：对接 DSH sessionTokens（去重 input+output）；metrics.json 持久化每任务实耗/用量/状态，跨会话准确；移除假 20k 预估。

### Fixed
- 右栏文件夹按钮（web 无桌面桥接）→ 改开右栏文件浏览。
- 二层对话框缺输入 → 保留 composer 引用重搬。

![0.4.0 更新位置](https://raw.githubusercontent.com/chendb888/dsh-project-board/main/docs/images/update-0.4.0.png)

## [0.2.0] - 2026-11-20

### Added
- **语音输入**（SpeechRecognition → composer）+ **自动播报**（speechSynthesis 读新回复）。
- 零散任务面板改"做过+当前按时间序"（activity 卡 + live + adhoc），当前第一、做过最新在前。
- "增强"改"小工具"大白话说明；依赖关系用任务标题逐行显示「先做《X》→才能做《Y》」。

## [0.1.0] - 2026-11-20

### Added
- 首次正式发布到 npm（`@chendb888/dsh-project-board`，scope 防占名）。
- 蓝图初始化（`project_init` / `project_bootstrap`，文档门控）。
- 实时白盒看板：任务卡、进度环、板块分组、散任务时间序。
- 代码下钻：编辑卡 + diff、编号跳转、可点击开文档。
- 人工确认/重开闸门、证据门（无证据不得 done）。
- 导游解说旁路（因果链）。

---

## 维护说明（Maintenance）

### 版本发布流程
1. 改动代码后跑测试：`node --test`（当前 60 绿）。
2. 更新本 CHANGELOG（新增版本条目）+ README 版本更新说明 + `docs/baseline/16_迭代变更记录`（V2.x 对照）。
3. bump `package.json` version（patch 自动 +0.0.1，遵循 SemVer）。
4. staging 公开包：`@chendb888/dsh-project-board`（去 private），`npm pack --dry-run` 核对文件清单（须含 README/CHANGELOG/locale/icon）。
5. `npm publish --registry=https://registry.npmjs.org --access public`（token 需 package write + bypass 2fa）。
6. 推 GitHub + 更新官方市场条目（awesome-dsh-plugin 目录，PR 合并即上架）。
7. 发布后核实：npm readme 非空、镜像同步、市场条目描述完整。

### 上架材料清单（发布说明硬门禁）
- **README.md**：功能 + 安装 + 使用 + 版本更新说明（npm 自动展示）。
- **CHANGELOG.md**：逐版本变更。
- **locale/en.json + zh.json**：meta.title / meta.description。
- **icon.svg**：图标。
- **GitHub**：description + topics + 根目录 README/CHANGELOG。
- 缺 README/CHANGELOG 不得发布（项目管家 FR2.9 门禁）。

### 数据与兼容
- 蓝图结构落盘 `.dsh-project/`；运行时状态以会话事件日志为唯一事实源。
- 投影 `stateVersion` 升级会触发干净重建（蓝图结构变更时递增）。
- 依赖字段 `dependsOn`/`scope` 须为数组（投影已做防御规范化）。
- 卸载不删除项目内 `.dsh-project/` 数据。

### 已知限制
- HTTP 路由（`/project-board/api/*`）已有同源校验；官方市场曾标注需 DSH 访问检查，后续可加鉴权。
- 自动同步不覆盖真实 running 任务，避免与 Agent 操作冲突。

## 许可

MIT
