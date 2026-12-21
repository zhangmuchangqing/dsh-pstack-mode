# PStack 增强能力策略

本文件记录 `1.5.0-rc.7` 中 PStack 对 DSH 0.3.0-rc.4 已安装能力的接入边界。它是工程策略，不替代 DSH 宿主的权限、sandbox、审批或工具实现。持久终端包的安装存在性已核对，但不等于默认预设已启用。

## 能力矩阵

| 能力 | 预设入口 | 真实前提 | PStack 边界 |
| --- | --- | --- | --- |
| 计划 | `/plan`、`exit_plan_mode` | `@deepseek-ai/dsh-plan-mode` 与 Session projection | 只要求先规划；计划模式本身不阻止写入 |
| Cordis 取证 | `cordis_inspect` | Host 已挂载 `@deepseek-ai/dsh-cordis-host-runner` | 只读；不能调用 service、改 profile 或安装插件 |
| 调度 | `schedule_create/list/view/edit` | 当前 profile/Host 只挂载一次 `@deepseek-ai/dsh-schedule` service；PStack 不重复注册它 | 创建/修改只在用户明确要求时进行；review Agent 不可用；没有 Host service 时标为 `INCONCLUSIVE` |
| 持久 shell | **未在默认 PStack 预设启用** | DSH 0.3.0-rc.4 的 `dsh-terminal`、对应 `dsh-terminal-bash` 和 subprocess/sandbox backend；官方 persistent 工具仍注册同名 `bash`/`pwsh` | 为避免 `pstack_review` 与实现 Agent 共享同名持久 shell，默认只保留 one-shot `bash`/`pwsh`；需要持久 shell 时应使用独立、明确隔离的 profile/preset |
| 文档 | `document_render/convert/recalculate` | profile/Host 只挂载一次 Office kit；PStack 的 `dsh-skill-office` provider 成功加载 `office` skill；输入可读 | 工具只在成功加载 `office` skill 后出现；转换文件必须复制并验证；缺少 skill/provider/Office kit 时标为 `INCONCLUSIVE` |

## 不做的事

- 不自动安装缺失插件，不把 package 名称存在视为运行时能力已启用。
- 不把 `never` 审批策略解释为 GitHub push、PR、npm publish、部署、外部消息或长期 recurring schedule 的用户授权。
- 不让普通 `subagent` 代替 `pstack_review` 的独立验证。
- 不把文档工具的 Host-side LibreOffice/Poppler 处理误报为受 sandbox 完全隔离。

## 验收要求

静态检查确认计划、Cordis、调度、文档声明、唯一 ID 和原有能力保留。持久 shell 的官方包虽然能从 DSH 0.3.0-rc.4 安装锚点解析，但由于其模型工具与 one-shot shell 使用同名 `bash`/`pwsh`，本预设不默认挂载；在没有独立角色隔离策略前，该项验收标为 `INCONCLUSIVE`。真实 Desktop 验收还应分别记录：计划进入/退出、Cordis 查询、一次性任务创建/查询/取消、Office skill 激活后的文档操作，以及未加载 provider 时的失败信息。
