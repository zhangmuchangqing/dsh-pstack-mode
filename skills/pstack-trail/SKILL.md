---
name: pstack-trail
description: 为长任务、自主运行或明确要求留痕的任务追加本地决策、证据及暂停检查点，支持换会话后恢复。
disable-model-invocation: false
user-invocable: true
---

# PStack 决策记录

长任务、自主运行或明确要求留痕时可使用本技能。只有任务范围允许写入该记录时才新建或追加；仅调查、审计和仅方案默认把检查点留在回复中。读取已有记录可用于交接或恢复。每个重大决策、验证、阻塞、撤回或暂停形成一条记录。简短操作可归到同一条记录，由主代理汇总并单独写入。下文格式用于持久化记录；最终会话输出按 [报告协议](../pstack-runbook/references/report.md)，引用记录和检查编号，不重复复制整份记录。

## 位置与写入

从当前 DSH 工作区根目录定位，默认使用 `.dsh/pstack/trails/<task-slug>.md`。`<task-slug>` 用小写英文字母、数字和连字符。同一任务沿用既有路径。新任务遇到同名文件时先核对任务，必要时加后缀。

写入前确认目标解析后仍在当前授权工作区。用户明确指定工作区内位置时优先使用。Git 工作区用 `git ls-files --` 和 `git check-ignore --` 检查路径，只使用未跟踪文件。优先使用默认路径下已忽略的文件，其次使用工作区内合适的已忽略位置。两者均无法使用时，在默认目录保留未跟踪的本地记录，并在交接时说明路径及未跟踪状态。默认文件名已被跟踪时，改用未跟踪的同目录文件名。保持 Git 忽略规则和暂存区原状。若用户要求本次不新增文件，或没有符合范围的写入位置，在会话里给出检查点。

## Markdown 格式

首次建立文件时写下面的头。后续只追加条目。旧结论有误或证据失效时追加 `supersedes` 指向旧条目，保留旧内容。

```markdown
# PStack Trail — <task-slug>
- schema: 1
- objective: <可检验的完成条件>
- scope: <允许的路径和动作>

## <id> <time> <kind>
- decision: <实际决定、验证或暂停状态>
- why: <决定的依据>
- baseline: <分支与 HEAD，加相关未提交状态或摘要，或非 Git 版本标识>
- evidence: <路径、命令、哈希或最小观察结果指针，或 none>
- verdict: <VERIFIED | FAILED | INCONCLUSIVE | OPEN>
- next: <下一步，或 none>
- supersedes: <旧条目 id，或 none>
```

`id` 用从 `001` 开始的递增编号，`time` 用含时区的 ISO 8601，`kind` 从 `decision`、`verification`、`blocker`、`revert`、`pause`、`resume` 中选。每个字段占一行。证据只记可复核的最少信息，先去除令牌、凭据、个人数据和原始日志正文。`evidence` 只放指针，不贴日志正文、不复制其它文档内容（引用而非复制）。暂停条目写清相关未提交变更、已通过检查、未决风险和恢复第一步。

## 换会话恢复

优先采用用户给出的记录路径或交接路径。读取记录头、最近一次暂停条目及其后的条目，再核对当前工作区、分支、HEAD、相关未提交变更及证据是否可读。

继承结论必须在 `decision` 开头标注来源。`[inherited]` 和 `[re-run]` 只是证据来源标记，不属于 `verdict` 的取值；`verdict` 始终只使用模板中的四个状态。

- 原样沿用旧条目的结论 → 标 `[inherited]`，并写明继承自哪条 `id`。
- 本次实际重跑过 → 标 `[re-run]`，附本次命令与观察结果，`verdict` 由本次结果判定。

**`verdict` 不得直接沿用**：版本、输入、环境或验收条件有任何变化时，受影响的旧结论一律视为待确认，复跑必要检查后再标 `[re-run]`；未复跑的条目标 `[inherited]` 且 `verdict: INCONCLUSIVE`，不得写成新证据。满足写入条件时，追加带 `supersedes` 的 `resume` 或 `verification` 条目。缺证据时使用 `INCONCLUSIVE`，按 `next` 从第一个尚未证实的步骤开始。
