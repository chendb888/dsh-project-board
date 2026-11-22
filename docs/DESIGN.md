# ⚠️ 已废弃（SUPERSEDED）

本文档为 v0.1 单体设计稿，已被用户否决（"这是三个项目，我希望你可以解构" + "需要做好文档再开始"）。

**权威文档已迁移至：**
- 总纲：`../MASTER-PLAN.md`（三项目解构 + 需求基线 R1–R12 + 里程碑）
- 共享契约：`../contracts/*.schema.md`
- 项目一（建模器）：`../project-1-architect/docs/01~08`
- 项目二（看板）：`../project-2-board/docs/01~08`
- 项目三（导游·二期）：`../project-3-guide/docs/01~08`

本文件仅作历史留痕，不再维护。以下为原文。

---

# DSH 项目可视化插件 · 设计文档（已废弃 v0.1）

版本：v0.1（已废弃）
日期：2026-09-18
状态：**SUPERSEDED by MASTER-PLAN.md v0.2**

---

## 1. 背景与问题

长任务（游戏开发、复杂软件工程等）在 DSH 中运行时是黑盒：

- 不知道项目被拆成了哪些板块、每个板块做到哪一步；
- 不知道 Agent 当前在干什么、下一步打算干什么、还剩多少步、大概还要多久；
- 任务"完成"没有证据，模型自报 done 不可信；
- 点不进具体板块看产物（代码/文件），也没有伴随式解说。

GitHub 调研结论（已核实）：没有单一成品覆盖全部需求，但三块拼图各有现成项目可借鉴：

| 需求块 | 最接近的开源项目 | 可借鉴点 |
|---|---|---|
| 蓝图/计划权威 + 防跑偏 | [hoyyang/dsh-plan-board](https://github.com/hoyyang/dsh-plan-board) | 机器权威文件 `.plan-board/plan.board.json`、证据门、人审门 |
| 实时执行白盒 | [KevinZhangNothing/dsh-task-graph](https://github.com/KevinZhangNothing/dsh-task-graph)、[xiaohui-zhangxh/dsh-task-map](https://github.com/xiaohui-zhangxh/dsh-task-map) | 会话事件投影 → SVG 图谱/甘特、SSE 实时尾随 |
| 边做边说/导游 | [oxygenforce/dsh-agent-activity](https://github.com/oxygenforce/dsh-agent-activity)、[s-an-shu/dsh-progress-narrator](https://github.com/s-an-shu/dsh-progress-narrator) | "为了…"因果行、播报协议 |

本插件定位：**通用（领域无关）的项目级白盒看板**，不是单会话轨迹回放，也不是工作流编排器。

## 2. 目标与非目标

### 首期目标（本期交付）

1. **领域无关的蓝图初始化**：Agent 根据实际任务把项目结构化分解为「板块 → 任务树」，含依赖与验收标准，落盘为项目内机器可读契约文件；用户可在面板查看/确认/调整。
2. **实时白盒看板**：在 DSH Web UI 渲染板块全貌、每个任务的状态（PENDING / RUNNING / DONE / BLOCKED）、当前动作、已完成/剩余计数、动态 ETA。**数据来自真实会话事件与任务状态流转，而非模型自报。**
3. **点入审查**：点任意任务可查看其产物（改动的文件列表/代码片段）与执行历史（工具调用时间线）。
4. 用本插件项目自身的开发过程作为第一个验证场景；安装进当前 web profile 并在 http://127.0.0.1:3080 验证可见可用。

### 非目标（本期不做，留扩展位）

- 导游解说栏（第二期）：本期只在任务详情里预留 `explanation` 字段与 UI 占位区。
- 多会话/团队聚合视图、跨项目总目录。
- 自动执行调度（插件不驱动 Agent 干活，只观测与约束；干活仍由现有 Agent 循环负责）。
- 死循环熔断/自动回滚（先做"打转检测"的可视化提示，不做自动干预）。

## 3. 总体架构

```
┌─────────────────────────── DSH Host ───────────────────────────┐
│                                                                 │
│  蓝图契约文件                    会话事件日志（唯一事实源）        │
│  <项目>/.dsh-project/            session events:                │
│    blueprint.json   ◄──┐          tool/call · tool/result       │
│    events.jsonl        │          todo/write · turn/* · step/*  │
│                        │          workspace/changes             │
│  Host 半 (index.js)    │          projectboard/change (本插件)   │
│  ├─ 工具 ×4 ───────────┘                    │                   │
│  │   project_init / project_update          ▼                   │
│  │   task_claim / task_done         sessionProjections           │
│  ├─ 投影 unit: 'projectBoard'  ◄── fold(apply) 纯函数            │
│  │   state = 蓝图快照 + 任务状态 + 活动流 + 计时                  │
│  │   wire.view → Client                                         │
│  └─ HTTP 路由 /project-board/api/* （蓝图读写、文件内容、历史）    │
│                                                                 │
└──────────────────────────────┬──────────────────────────────────┘
                               │ wire.view（框架推送，无轮询）
┌──────────────────────────────▼──────────────────────────────────┐
│  Client 半 (client.js)                                          │
│  ├─ conversation.view 注册「项目看板」页签（会话级）              │
│  ├─ conversation.input.dock 注册迷你进度条（常驻一行）            │
│  └─ 三栏布局：板块树 │ 任务详情/产物 │ 导游占位（二期）            │
└─────────────────────────────────────────────────────────────────┘
```

关键决策（依据本机 DSH 源码核实）：

- **D1 · 会话日志是唯一事实源。** 任务状态变更通过本插件工具写入会话事件（`session.append`），投影从事件折叠得出；重启/fork/重放后状态可重建。蓝图结构本身落盘在项目目录（跨会话持久），但"谁在做什么、做到哪"以会话事件为准。
- **D2 · 自定义事件必须带 `ignorable: true`。** 本机 `KNOWN_SESSION_EVENT_TYPES` 不含插件类型；持久化读路径对未知且非 ignorable 的事件会拒绝打开会话。因此本插件追加的事件类型为 `projectboard/change`，并以 ignorable 标记写入（纯信息性记录，丢失不影响会话重建）。⚠️ 实现时需验证 `Session.append` 是否允许传 ignorable；若不允许，则改用**已有事件承载**（见 §5.3 备选方案），绝不写会导致会话无法重开的事件。
- **D3 · 用 `ctx.sessionProjections.register` 而非自行订阅 `session/event`。** 框架驱动增量折叠、缓存检查点、wire 推送；Client 用标准 `useProjection('projectBoard')` 读取，零客户端折叠。
- **D4 · UI 走 slot，不走 iframe。** 页面注册到 `conversation.view`（与"对话/轨迹"并列的页签），迷你条注册到 `conversation.input.dock`。样式只用 `--dsw-alias-*` 主题令牌，不 import 任何 Harness Client 包。
- **D5 · 完成必须有证据。** `task_done` 强制要求 evidence（文件路径/命令输出摘要/测试结论），无证据拒绝标 DONE——借鉴 plan-board 的证据门。这是"看板不骗人"的核心。

## 4. 蓝图契约（blueprint.json）

位置：`<项目根>/.dsh-project/blueprint.json`（随项目进 git，人可读可改）。

```jsonc
{
  "version": 1,
  "project": {
    "name": "我的游戏",
    "domain": "game",            // 自由字符串，仅用于展示与模板匹配
    "objective": "一句话总目标",
    "createdAt": 1758000000000,
    "confirmedAt": null           // 用户在面板确认后填时间戳；null=草案
  },
  "sections": [                   // 板块（领域无关：游戏=资产/角色/技能/经济；软件=前端/后端/DB/测试）
    {
      "id": "sec-assets",
      "title": "游戏资产",
      "description": "贴图、音频、动画的注册与加载管线",
      "order": 1
    }
  ],
  "tasks": [
    {
      "id": "t-001",
      "sectionId": "sec-assets",
      "title": "建立资产 ID 注册表",
      "description": "按数据字典定义 assetId → 路径映射，缺失时降级占位符",
      "dependsOn": [],            // 任务 id 列表；构成 DAG，提交时校验无环
      "acceptance": "注册表 JSON 通过 schema 校验；加载缺失资产不崩溃",
      "scope": ["assets/registry.json", "src/assets/**"],  // 预期改动范围（glob），用于产物归组与越界提示
      "estimateMinutes": 30,      // 可选，Agent 预估；ETA 优先用实测均值
      "status": "pending",        // pending | running | done | blocked（权威值由事件折叠覆盖，此处为初始/离线快照）
      "evidence": null            // done 时必填：{ kind, summary, files[], at }
    }
  ]
}
```

约束：

- id 全局唯一；`dependsOn` 只能引用存在的任务；提交时做环检测（DFS），有环拒绝写入。
- `sections` 为空时允许"扁平任务列表"模式（小项目不必强行分板块）。
- 蓝图修改（增删任务/改依赖）走 `project_update` 工具 → 写文件 + 追加事件；面板上的手动编辑走 HTTP 路由 → 同样追加事件留痕。**所有变更可追溯。**

## 5. 状态机与事件设计

### 5.1 任务生命周期

```
pending ──task_claim──► running ──task_done(evidence)──► done
   ▲                      │
   │                      ├──task_block(reason)──► blocked
   │                      │                          │
   └──────unblock─────────┴──────────────────────────┘
```

- 同一会话同时最多 N 个 running（默认 1，Config 可调；并行子代理场景放宽）。
- `task_claim` 校验依赖：所有 dependsOn 必须 done，否则拒绝并返回阻塞原因。
- `task_done` 校验证据非空；证据里的文件路径会与会话中真实 write/edit 记录交叉核对，**声称改了但日志里没有的文件会被标黄警告**（不阻断，但看板可见）。
- 状态流转全部经工具 → 事件 → 投影，模型不能绕过工具直接改状态。

### 5.2 事件载荷（`projectboard/change`，ignorable）

```jsonc
{
  "v": 1,
  "op": "init" | "update" | "claim" | "done" | "block" | "unblock" | "confirm",
  "taskId": "t-001",          // init/update/confirm 时为 null
  "at": 1758000000000,
  "payload": { /* op 相关：蓝图全文 / evidence / reason */ }
}
```

投影 fold 规则（纯函数，同步）：

- `init`/`update`：替换蓝图快照（last-write-wins）。
- `claim/done/block/unblock`：更新对应任务状态 + 记录 startedAt/endedAt。
- 其他事件照常折叠：`tool/call`+`tool/result` 配对 → 当前动作与活动流（保留最近 64 条）；`write/edit` 结果 → 按 scope 归组到任务的产物列表；`turn/end` → 清理未配对调用；`todo/write` → 并存展示（不映射，两个视角）。
- 无关事件返回同一引用（Object.is 门控，零下游开销）。

### 5.3 备选方案（若 append 不接受 ignorable）

不新增事件类型，改为：工具执行时把变更**写入蓝图文件**（文件即权威），同时利用已有的 `tool/call`/`tool/result` 事件本身携带的工具名与参数重建状态——投影识别 `projectboard_*` 工具调用即可还原全部流转。此方案完全符合"从已有事件派生"的实践守则，代价是蓝图文件成为双写源（文件 + 事件参数），以事件参数为准、文件为离线镜像。**实现时先验证 D2，不行立即切此方案，不阻塞进度。**

### 5.4 ETA 与打转检测

- ETA：`剩余任务数 × 已完成任务实测平均耗时`；不足 3 个样本时用 estimateMinutes 兜底；显示为区间（±50%）而非假精确倒计时。
- 打转检测：同一任务 running 期间，相同工具+相同目标连续重复 ≥3 次 → 看板该任务标琥珀色"疑似打转"，详情列出重复序列。只提示，不自动干预。

## 6. Agent 工具（4 个）

| 工具 | 作用 | 关键校验 |
|---|---|---|
| `project_init` | 传入完整蓝图（sections+tasks），落盘+事件；已存在则拒绝（防覆盖），改用 update | 环检测、id 唯一、schema |
| `project_update` | 增删改任务/板块/依赖；结构变更需用户在面板确认后才对后续 claim 生效（人审门，借鉴 plan-board L2） | 环检测、待批队列 |
| `task_claim` | 领取下一个可做任务，标 running | 依赖就绪、并发上限 |
| `task_done` | 附证据标 done；或 `task_block` 语义合并于此（status 参数） | 证据非空、文件交叉核对 |

工具描述中写明使用纪律：新会话/压缩后先读蓝图（`project_init` 的返回或 HTTP GET），按依赖顺序 claim→干活→done，禁止跳步。另注册一段 `systemPrompt.section` 简短提示（仅当项目存在蓝图时注入）。

## 7. UI 设计

### 7.1 入口

- **会话页签**：`conversation.view` 注册 id=`project-board`，label「项目看板」，与"对话/轨迹"并列。
- **常驻迷你条**：`conversation.input.dock` 注册一行：`▣ 我的游戏 · 资产管线 3/8 · ⠋ 正在写 registry.json · 剩 5 步 ≈25min`，点击跳转看板页签。无蓝图时不渲染。

### 7.2 看板页（三栏）

```
┌────────────┬──────────────────────────────┬──────────────┐
│ 板块树      │ 任务详情                      │ 导游（二期）  │
│            │                              │              │
│ ▾ 资产 3/8 │ t-001 建立资产ID注册表  [DONE]│  占位卡片：   │
│   ✓ t-001  │ 验收：…                      │  "解说将在    │
│   ⠋ t-002  │ 证据：registry.json ✓核对     │   二期接入"   │
│   ○ t-003  │ 产物：assets/registry.json    │              │
│ ▸ 角色 0/5 │       src/assets/loader.ts   │  explanation │
│ ▸ 经济 0/4 │ 历史：14:02 claim → 14:05    │  字段预留     │
│            │       write×3 → 14:19 done   │              │
│ 总进度 3/17│ 代码预览（点文件展开，只读）   │              │
│ ETA ≈2.1h  │                              │              │
└────────────┴──────────────────────────────┴──────────────┘
```

- 状态色：done=绿、running=蓝脉冲、blocked=红、pending=灰、疑似打转=琥珀。全部用主题令牌。
- 顶部横幅：蓝图未确认 → 「草案：请在面板确认蓝图后开工」+ 确认按钮；有待批结构变更 → diff 预览 + 批准/驳回。
- 代码预览：HTTP 路由读文件（限项目内、限大小 256KB、只读），简单等宽渲染，不做语法高亮（首期）。
- 空态：无蓝图时显示引导文案「让 Agent 执行 project_init 生成项目蓝图」+ 一键复制提示词按钮。

### 7.3 主题与无障碍

- 仅 `--dsw-alias-*` 令牌；暗/亮主题跟随宿主。
- Tab 焦点、Enter/Space 选择、aria-label；`prefers-reduced-motion` 关闭脉冲动画。

## 8. 包结构与安装

```
E:\DSH任务可视化插件\
  docs/DESIGN.md            ← 本文档
  package.json              ← @local/dsh-project-board, dsh.bundle + dsh.client
  cordis.patch.yml          ← insert 一行
  index.js                  ← Host 半（ESM，无构建链）
  client.js                 ← Client 半（CJS factory，仅 require('react')）
  lib/blueprint.js          ← 契约校验/环检测（Host/测试共享纯模块）
  lib/projection.js         ← fold 纯函数
  locale/{en,zh}.json       ← 插件元数据
  icon.svg
  test/*.test.mjs           ← node:test：fold 黄金测试 + 契约校验
```

安装：`plugin_manager install_bundle target=E:\DSH任务可视化插件`（本地目录，无 npm 发布）。卸载不删除项目内 `.dsh-project/` 数据。

## 9. 验证计划

1. `node --check` 全部 JS；`node --test` 投影/契约单测（含：环检测拒绝、无证据 done 拒绝、依赖未就绪 claim 拒绝、fork 重放一致性）。
2. 安装后 `application: applied`；Inspect 查询确认 `projectBoard` 投影注册、slot 占用无 crash。
3. **自举验证**：在本会话用 `project_init` 把"本插件开发"自身写成蓝图（板块：契约/Host/Client/验证），随开发推进 claim/done，看板实时反映。
4. 浏览器验证 limitation：本环境无浏览器控制工具，将以 Inspect 活体槽位查询 + 投影 wire 值核对代替截图；明确告知用户需刷新页面目视确认。

## 10. 风险与开放问题

| # | 风险 | 对策 |
|---|---|---|
| R1 | `Session.append` 可能不接受 ignorable 标记 | §5.3 备选方案，实现第一步就验证 |
| R2 | 投影 key 未在 SessionProjectionMap 类型表中（JS 插件无类型合并） | 运行时注册即可（register 泛型第二重载允许新 key）；wire.view 必选 |
| R3 | 长会话活动流膨胀 | 活动流上限 64 条 + 聚合计数；产物列表每任务上限 32 文件 |
| R4 | 蓝图文件被外部手改与事件不一致 | 以事件折叠为权威；HTTP GET 返回时附文件 digest，不一致则看板提示"文件已外部修改，以会话状态为准" |
| R5 | 多会话同项目并发写蓝图 | 文件写入带 version 乐观锁；冲突拒绝并提示 reload |

## 11. 里程碑

- M1：契约模块 + 投影 fold + 单测（纯逻辑，可独立验收）
- M2：Host 工具 ×4 + HTTP 路由 + 安装激活
- M3：Client 看板页 + 迷你条 + 主题适配
- M4：自举验证 + GUI 核对 + 缺陷修复

---

**请确认以下决策点后开工：**

1. 蓝图存放位置 `<项目>/.dsh-project/blueprint.json` 是否 OK？（还是你希望叫别的名字/放别处）
2. 完成必须附证据（D5）+ 结构变更人审门，这两道闸门首期就要，还是先松后紧？
3. 看板作为会话页签（与对话/轨迹并列）+ 输入框上方迷你条，这个形态是否符合你的预期？
4. 首期不做导游解说、只留占位，是否接受？