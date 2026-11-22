# 决策记录 · D2 会话事件方案定案

日期：2026-09-18
状态：**已定案**（源码核实）

## 问题

设计曾计划让工具追加自定义事件 `projectboard/change`（带 `ignorable: true`）到会话日志，投影据此折叠任务状态。

## 源码核实结论

1. `Session.append(type, data, opts)` 的 `opts`（`SurfaceIntent`）只携带 `surfaceOp` 与 `sourceEventSeqs`，**不携带 `ignorable`**。
   - 见 `packages/core/session/src/index.ts` `append()`：构造事件对象为 `{ type, seq, time, data, ...surfaceMetadataSnapshot }`，无 `ignorable` 字段。
2. 持久化读取路径 `restoreReleasedV4Artifact`（`session-format-v3-to-v4/src/validation.ts`）：
   ```js
   if (!knownEventTypes.has(event.type) && event['ignorable'] !== true) {
     throw new SessionFormatUnsupportedMigrationError('unknown event type ... not marked ignorable; refusing to interpret the log')
   }
   ```
3. `KNOWN_SESSION_EVENT_TYPES` 是仓库内 `SessionEventMap` 的**生成清单**，不含第三方插件的运行时事件类型。

**结论**：第三方插件无法通过公开 `append` API 写入带 `ignorable` 的自定义事件。若强行 append 自定义类型，会话重启后会被拒绝重开（数据损坏风险）。首派插件（goal/change、schedule/change）无此问题，因为它们的事件在生成清单里。

## 定案：备选方案转为唯一方案

**不新增任何会话事件类型。** 任务状态完全从**已有的 KNOWN 事件**折叠重建：

| 需求 | 承载事件（KNOWN） | 折叠方式 |
|---|---|---|
| 蓝图初始化/更新 | `tool/call`（name=`project_init`/`project_update`） | 解析 arguments 重建 sections/tasks/layout |
| 任务领取 | `tool/call`（name=`task_claim`，args={taskId}） | 标记 running + startedAt |
| 任务完成/阻塞 | `tool/call`（name=`task_done`，args={taskId,status,evidence,reason}） | 标记 done/blocked + evidence |
| 当前动作 | `tool/call` + `tool/result`（配对 by callId） | 活动流 + 当前动作 + 耗时 |
| 产物归组 | `tool/result`（write/edit 的 path） | 按 task.scope + region.codeRoots 归组 |
| 计划视图 | `todo/write` | 并存展示 |
| 计时/清理 | `turn/start` `turn/end` `step/start` `step/end` | 未配对清理 + turn 边界 |

**蓝图文件职责重划**：
- `blueprint.json`：跨会话的**结构权威**（sections/tasks/layout/依赖/验收）。任务 `status` 字段保留为离线快照，运行时以投影折叠为权威。
- `board-events.jsonl`：跨会话审计流（只追加），供项目三导游消费与冷启动对照。**不参与会话日志重建。**

**一致性铁律**：投影（会话日志折叠）是唯一运行时权威；蓝图文件是结构离线镜像；两者不一致时以投影为准并在 UI 提示。

## 影响

- 投影 fold 只依赖 KNOWN 事件 → 无重启损坏风险、无 fork 重放兼容问题。
- 工具无需写会话事件，只需写文件（蓝图 + board-events）+ 返回结果；`tool/call` 事件本身已记录调用。
- 完全符合 practices.md "从已有事件派生状态" 的原则。

## 相关文档同步

- `project-2-board/docs/06-code-arch.md`：DSH 集成点"ignorable 探针"段落改为"已定案，无自定义事件"。
- `MASTER-PLAN.md` §5.3 备选方案：升级为唯一方案。