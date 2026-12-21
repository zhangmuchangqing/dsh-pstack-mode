# 持久终端策略

DSH 0.3.0-rc.4 提供 owner-scoped persistent Bash/PowerShell 包，但它们注册的模型工具名仍是 `bash`/`pwsh`，与 PStack 的 one-shot shell 同名。由于 PStack 还必须为 `pstack_review` 提供可控的 shell 能力，默认预设不挂载 persistent shell；否则实现 Agent 和独立审查 Agent 会共享无法仅凭工具名区分的持久状态。

持久终端是后续独立 profile/preset 的集成项，而不是本 rc.7 默认能力。该独立集成必须同时提供 terminal、terminal-bash、subprocess、sandbox/sandbox-policy、working-directory、output-retention 和 timeout 服务，并为审查角色采用不同的工具命名或独立 preset。当前候选将此项记录为 `INCONCLUSIVE`，保留 one-shot `bash`/`pwsh`，不把安装包存在误报为已启用。

## 生命周期

- 第一次调用才创建 shell；后续调用保留 cwd、导出的环境变量、函数和后台作业。
- 每个 Agent 拥有独立 shell，命令按 Agent 串行执行。
- `exit`、超时、取消或不确定的 PTY 状态会关闭并重置 shell；下一次调用从 Session 当前目录重新开始。
- DSH 进程退出不会保留终端；任务结束时应报告仍在运行的会话和进程。

## 安全边界

持久 shell 不是审批或 sandbox 的替代品。它仍受当前 Session 的 sandbox 和权限策略约束。启动 dev server 或其他长进程前，应说明命令、生命周期和停止方式；只停止当前会话创建且可识别归属的进程，无法确认归属时只报告不自动杀掉。

交互式 stdin、全屏终端应用以及含原始控制字符的命令不在 persistent shell 的可靠契约内，应使用终端工具、文件工具或明确的替代流程。Windows 上 PowerShell 的 prompt/readiness 由 backend 管理，不要重定义 `prompt`。
