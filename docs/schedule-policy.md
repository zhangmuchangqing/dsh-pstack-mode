# 调度策略

PStack 暴露 DSH 的 `schedule_create`、`schedule_list`、`schedule_view` 和 `schedule_edit`，但调度工具的宿主服务是 Host-wide 的：列表、查看、修改和删除都可能触及其他 Session 创建的任务。

## 允许

- 用户明确要求的一次性提醒或短期、可查询、可取消的工作区检查；
- 查看任务状态、核对 `updatedAt`、在用户已授权的同一任务上暂停/恢复或删除；
- 交付时报告 task id、目标 Session、RRULE、下一次时间和未执行项。

## 默认禁止

没有用户明确要求时，不创建或修改 recurring schedule、定时发布、部署、外部消息、账户操作、破坏性清理或长期后台任务。`never` 审批策略只改变审批询问行为，不扩大这些操作的业务授权。

Delegated subagent 即使看到 schema 也会被宿主工具以 `subagent_session` 拒绝；独立 `pstack_review` 同样不提供调度工具。
