# PStack 编程模式

DeepSeek Harness 的单一编程预设，整合需求澄清、实现、审查、独立验证与证据报告。当前版本为 **1.2.1**，已验证的 DSH 版本为 **0.2.2-rc.5**；包声明的兼容版本也为该版本。

## 安装

```sh
git clone https://github.com/zhangmuchangqing/dsh-pstack-mode.git
```

1. 在 DeepSeek Harness 中打开 **插件 → 添加插件**，选择本地目录安装，并选中克隆得到的 `dsh-pstack-mode` 目录。
2. 确认插件已启用，然后新建会话。
3. 在工作区旁的 **Agent 预设** 菜单选择 **PStack 编程模式**。

本项目通过本地目录作为 DSH bundle 安装，不需要在仓库内安装 npm 依赖。更新时在克隆目录执行 `git pull`，再通过 DSH 插件管理应用更新；更新后使用新建会话。

## 使用

新建会话后，在工作区旁边的 **Agent 预设** 菜单选择 **PStack 编程模式**。直接描述要完成的事情，给出验收条件更好。预设先选剧本，再按任务风险安排调查、实现、复查和验证。

可直接提交的任务

- 从零做一个本地清单应用，先完成添加与查看一条记录，并留下可重跑的验收步骤。
- 只读调查取消任务的调用链。用文件行号说明取消后如何处理迟到的结果。
- 修复空 CSV 导入时崩溃。先复现，再修根因，最后用同一份输入验证结果和错误提示。
- 保持命令行输出不变，迁移旧解析器的调用。先记录行为，再逐步迁移并对比输出。

对于多步修改，你会在首次写入前看到所选剧本、范围与验收方式，例如「缺陷修复。只改导入边界和回归测试，用同一份空 CSV 验证提示与落库结果。」

安装方法见 DeepSeek Harness 插件页的本地目录安装。包内只使用一个 `pstack` Agent 预设，常用调查、修复、功能、重构、性能、设计和交付剧本继续保留；另有从零开工和项目验收、影响分析、复盘纠错与决策记录。直接描述任务即可触发流程，也可以从斜杠菜单选择 PStack 项目、影响分析、复盘、纠错或决策记录技能。长任务可使用 DSH 的 Goal 机制。`/goal pause` 暂停后续自动轮次，`/goal resume` 恢复。远端交付依赖用户请求和已配置能力。

流程先自行查事实，主动识别影响正确性的疑点，再用具体场景逐轮确认一个关键决策；关键疑点解决即执行，低风险可逆细节自主推进。已答不再问，跳过不是批准，相关部分待确认。规则见 [澄清](skills/pstack-runbook/references/clarification.md)。

验收要求自行运行真实入口，最终列实际命令/操作与结果、版本、覆盖边界及未完成项。行为与工程规范分别判定，不能相互抵消。需要独立验证时，由 `pstack_review` 入口新建未参与实现的 Agent，继续使用同一个 `pstack` 预设。Host 策略按持久化角色身份安装工具白名单与执行 guard，阻止文件编辑、再次派发、插件管理等非验证能力；普通子 Agent 的只读承诺不能替代。命令和浏览器仍遵守会话权限，不保证没有副作用。入口不可用时该门槛为 `INCONCLUSIVE`。详见 [验证](skills/pstack-runbook/references/verification.md) 与 [报告](skills/pstack-runbook/references/report.md)。

更新后使用新建会话；已有会话可能保留旧预设修订。旧独立验证预设不再提供，历史会话记录保留。停用策略会撤下新验证入口，但不撤销已开始的命令或已有会话；先结束验证任务再停用或更新，不继续把缺少策略的旧会话当作受限验证者。冷恢复在策略已启用时按原角色重新安装限制。

回归检查位于 `test/runtime.cjs`，需通过当前 DSH 的 Electron/Node 运行时并提供 `DSH_INSTALL_DIR` 执行；它检查真实工具注册、scope、派发及 guard，任务中的提问和报告行为仍需实际 Agent 场景检验。

这是受 Poteto 的 PStack 启发的 DSH 适配版，使用原生 Agent 预设和技能机制。运行时无需安装 Cursor、`cursor-team-kit` 或 Bun。Benny、Cursor Cloud、`watch-pr` 和 TLA+ 工具链保留在上游。

- [Cursor 上游](https://github.com/cursor/plugins/tree/792440e8a560a4a3f63748cdee70491ecd412982/pstack)
- [独立镜像](https://github.com/backnotprop/pstack/tree/c3464c11c60b1352d5e8f5f0428a3a6943837568)
