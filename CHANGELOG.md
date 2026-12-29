# 变更日志

每节记录用户可见变化和重要兼容范围。不要改写已发布版本条目；新发布追加新节。

## 1.5.0-rc.9 — 2026-12-29

- 修复 DSH 0.4.0-rc.1 的安装兼容声明，保留 `next` 已有的计划、Cordis、调度和文档能力。
- 移除 DSH 已退役的 `workflow` 行；保留 `subagent`、`subagent_fork` 和独立审查 `pstack_review`。可选结构化审查不再依赖已移除的 Host 提示词顺序或子代理 `outputSchema` 能力声明。

## 1.5.0-rc.7 — 2026-12-21

- 为 `pstack` 预设接入经过运行时核对的计划模式、只读 `cordis_inspect`、受控调度，以及按 Office skill 激活的文档工具；保留 one-shot Bash/PowerShell。
- 持久 Bash/PowerShell 包已核对可从 DSH 安装锚点解析，但因与 one-shot 工具注册同名、无法在当前 `pstack_review` 角色中安全区分，未在默认 preset 启用，记录为后续独立 profile/preset 的 INCONCLUSIVE 项。
- 保留 `pstack_review` 的独立验证、原有文件系统安全配置、workflow/todo/goal/web/present 能力和远程发布边界；调度、发布、部署、外部消息、递归调度和破坏性清理仍不因 `never` 审批策略而自动获权。
- 增加配置静态回归、能力策略文档和 npm `test` 入口。当前仍是候选版本；Office 工具和持久终端需要在真实 Desktop 会话中按宿主能力继续验证。
- 因新增官方包均以 DSH 0.3.0-rc.4 为严格 peer 基线，兼容范围收窄为 `>=0.3.0-rc.4 <0.4.0`；需要 0.2.x 或 0.3.0-rc.3 的用户应继续使用 rc.6。

## 1.5.0-rc.6 — 2026-12-18

- 修正 DSH 0.3.0-rc.3 之后的同一 0.3.x 版本被精确版本声明误判为不兼容的问题；同时放宽 0.2.x 到 0.2.2-rc.5 及以上。
- 保留候选状态；已在 DSH 0.3.0-rc.4 真实 Electron 环境通过运行时、生命周期及结构化回报回归，更高版本的行为仍需实测；真实模型 held-out 效果尚未评测。

## 1.5.0-rc.5 — 2026-12-17

- 增加 MIT 许可证和公开发包元数据，公开包名改为 `dsh-pstack-mode`。
- 同步 Cordis 包名和技能资源路径，保留 `pstack` 预设 ID 与 `pstack_review` 入口。
- 提供 npm 直接安装；旧 `@local/dsh-pstack-mode` 压缩包用户需先移除旧包。
- 继续作为候选版本发布；真实模型 held-out 效果尚未评测。

## 1.5.0-rc.4 — 2026-12-17

- 整理贡献指南、维护入口和 GitHub 静态/打包检查，插件运行行为不变。
- 提供 GitHub Release 预构建压缩包，供社区插件市场直接安装。
- 继续作为候选版本发布；真实模型 held-out 效果尚未评测。

## 1.5.0-rc.3 — 2026-12-17

- 修复 DSH `0.3.0-rc.3` 兼容声明，同时保留 `0.2.2-rc.5` 的声明。
- Agent 预设及本地化显示名称更新为“psatck编程模式”。
- 保留 `pstack` 预设 ID、`@local/dsh-pstack-mode` 包名与 `pstack_review` 入口。
- 发布为候选版本；真实模型 held-out 效果尚未评测。

## 1.5.0-rc.2

- 加入 PStack 工程流程、独立验证策略、评测定义和按需 UI 设计资料。
- 本节只概述现有发行记录；历史细节以对应 Git tag 和提交为准。
