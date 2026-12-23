# Changelog

本文件记录 dsh-project-board 逐版本变更。格式参考 [Keep a Changelog](https://keepachangelog.com/)，版本遵循 [SemVer](https://semver.org/)。

## [0.6.17] - 2026-12-22

### Added
- 项目介绍（README）新增「AI 卡片（AI Usage Card）」章节：列出全部功能与使用方式并含当前版本号，供 AI 搜索/读取、在用户不会用时教学（发布前门禁 `ai-card` 会检查）。

## [0.6.16] - 2026-12-22

### Changed
- 统一双语命名：英文在前、中文在后（Project Board · 项目白盒看板）；README 标题、包描述、meta 与关键词改为中英双语，便于中英文搜索。

## [0.6.15] - 2026-12-18

### Fixed
- `client.js` 模块注册 id 由开发期名字 `@local/dsh-project-board` 改为发布名 `@chendb888/dsh-project-board`（与 PR #3 同修复；npm 安装后浏览器端模块可正常加载）。
- `package.json` 增加 `repository` 字段（指向本仓库），DSH 官方插件市场（awesome-dsh-plugin）的 npm 探测可据此把 npm 包映射到仓库并统计市场下载量。

## [0.6.3] - 2026-11-22

### Added
- 补充 **README.md**（功能特性 + 安装 + 使用 + 版本更新说明）与 **CHANGELOG.md**（逐版本变更），纳入 npm 发布文件。
- 完善上架材料：用户可在 npm/GitHub 看到完整项目说明与更新内容（落实发布说明硬门禁）。

### Notes
- 0.3.0–0.6.2 的迭代明细见 `docs/baseline/16_迭代变更记录与现状基线.md`（V2.14–V2.49：对话镜像富渲染、依赖 SVG 流程图、动态进度、即时活动流、语音交互等）。

## [0.2.0] - 2026-11-20

### Added
- 语音输入：SpeechRecognition → composer，语音转文字直接输入。
- 自动播报：speechSynthesis 朗读新回复。
- 依赖关系 SVG 流程图（节点 + 箭头 + 状态色）。
- 进度动态加载百分比（类似游戏读条，done=100%）。
- 最新对话即时可见：tool/call 即刻记入活动流（running），tool/result 更新同一条。

### Changed
- 对话镜像默认置底（useLayoutEffect），往上拉看旧消息。
- 重发 npm（@chendb888/dsh-project-board@0.2.0）+ 推 GitHub + 更新官方市场条目。

## [0.1.0] - 2026-11-20

### Added
- 首次正式发布到 npm（@chendb888/dsh-project-board）。
- 蓝图初始化（project_init / project_bootstrap，文档门控）。
- 实时白盒看板：任务卡、进度环、板块分组、散任务时间序。
- 代码下钻：编辑卡 + diff、编号跳转、可点击开文档。
- 依赖 DAG、关键路径高亮、燃尽图。
- 面板内蓝图编辑、人工确认/重开闸门、证据门。
- 导游解说旁路（因果链）。

[0.2.0]: https://github.com/chendb888/dsh-project-board/releases/tag/v0.2.0
[0.1.0]: https://github.com/chendb888/dsh-project-board/releases/tag/v0.1.0
