# psatck编程模式

**1.6.0-rc.1 更新**：新增项目决策层：先查依据再取舍，并分别验证功能、效果与回归。UI 按用户和项目依据选风格，不机械套用或禁用。规则已去重，旧项目无需迁移。

这是基于 1.5.0-rc.9 的 DeepSeek Harness 编程预设候选版。兼容声明保留 DSH 0.4.0-rc.1 起的 0.4.x 与 0.3.0-rc.4 起的 0.3.x，不等于全版本实测。尚未完成真实模型保留集评测。

## 安装

当 npm 官方源可查到此版本后，在 **插件 → 添加插件** 中输入 `dsh-pstack-mode@1.6.0-rc.1`。使用 Web 版也可运行：

```sh
dsh plugin --profile web add dsh-pstack-mode@1.6.0-rc.1
```

也可直接检出对应版本标签，再选择本地目录：

```sh
git clone --branch v1.6.0-rc.1 --depth 1 https://github.com/zhangmuchangqing/dsh-pstack-mode.git
```

1. 在 DeepSeek Harness 中打开 **插件 → 添加插件**，选择本地目录安装，并选中克隆得到的 `dsh-pstack-mode` 目录。
2. 确认插件已启用，然后新建会话。
3. 在工作区旁的 **Agent 预设** 菜单选择 **psatck编程模式**。

更新后使用新建会话。曾安装旧 `@local/dsh-pstack-mode` 压缩包的用户，请先在插件管理中移除旧包，再安装公开的 `dsh-pstack-mode`，避免重复声明同一预设。

## 维护

- 新贡献、分支和验证约定见 [贡献指南](CONTRIBUTING.md)。
- 按版本追加的变更记录见 [变更日志](CHANGELOG.md)。
- GitHub Actions 运行不需要 DSH profile 或模型凭据的静态、工具和打包检查；需要已安装 DSH Electron 的运行时/生命周期检查按下方命令在本机执行。

## 使用

直接描述要完成的事情，给出验收条件更好。预设先选剧本，再按任务风险安排调查、实现、复查和验证。

### 项目决策层（1.6 候选）

例如「评估是否值得加缓存，先别写代码」只给判断；「按项目约定优化搜索，不能影响实时性」则分别检查功能、速度和数据新鲜度。相关取舍由 [pstack-judgment](skills/pstack-judgment/SKILL.md) 按需处理，不要求迁移或初始化。说「本次停用项目研判」即可对当前任务沿用旧流程，不影响必要验证。详见 [项目资料、决策盲测与上线条件](docs/project-judgment.md)。

## 增强能力（1.5.0-rc.7）

PStack 现在按实际宿主能力接入五项增强能力，完整边界和验证方式见 [增强能力策略](docs/pstack-enhanced-capabilities.md)：

- **计划模式**：用 `/plan` 或 `exit_plan_mode` 先形成可审查计划。计划模式是提示约束，不是写入权限隔离；sandbox、审批策略和 PStack 的独立审查规则仍然有效。
- **运行时取证**：`cordis_inspect` 只读查询当前 DSH 的 Service、Tool、Config、Runtime 和 Client Slot 能力；它不能调用 Service 或修改 profile。
- **受控调度**：在当前 Desktop profile 已挂载的 Host schedule service 可用时提供 `schedule_create/list/view/edit`；PStack 不重复注册 Host-wide service。仅在用户明确要求时创建或修改任务；预设不把 recurring schedule、发布、部署、外部消息或清理解释为自动授权；没有 Host service 时报告 `INCONCLUSIVE`。
- **持久终端**：DSH 0.3.0-rc.4 提供 persistent Bash/PowerShell 包，但它们注册的 `bash`/`pwsh` 与 PStack one-shot shell 同名，无法在当前单一 preset 中安全地区分实现 Agent 和 `pstack_review`。因此 rc.7 默认保留 one-shot shell，持久终端记录为待独立 profile/preset 的 `INCONCLUSIVE` 能力。详见 [持久终端策略](docs/persistent-terminal-policy.md)。
- **文档工具**：PStack 挂载 `dsh-skill-office` provider；成功加载 `office` skill 后才启用 `document_render`、`document_convert`、`document_recalculate`。这些工具还要求宿主一次性提供 Office kit；转换结果仍需 shell 复制到工作区；没有 skill/provider/Office provider 时必须报告宿主限制，不伪造成功。

### UI 设计决策（1.6 候选）

预设 ID `pstack` 和审查入口 `pstack_review` 不变。页面新建、打磨、审计或换风格时按需加载 [UI 设计技能](skills/pstack-ui/SKILL.md)。用户指定蓝紫渐变和玻璃时保留方向，核对最亮背景的可读性和交互；只说“高级”时不自行套用特效，也不强制极简。用户明确方向优先，其次看适用设计系统及品牌、产品目标与使用场景，不能靠通用偏好代替依据。

随包 Minimal UI Decider 保留上游 `a3c38a7` 快照。[离线裁决表](skills/pstack-ui/offline.md) 将 55 条规则和 165 项验收归入十个主题，合并重复检查，分清风格信号与不可豁免的实际缺陷。审计和仅方案不修改项目；纯后端不加载 UI 知识库；局部缺陷走原修复流程。完整 UI 交付分别记录工程、交互、视觉证据，无法实测的必要检查标为 `INCONCLUSIVE`。来源见 [第三方声明](THIRD_PARTY_NOTICES.md)。

开发面向 npm 的新插件时，模式会按 [npm 插件发布流程](skills/pstack-runbook/references/npm-release.md) 生成适配项目的 GitHub Actions 配置。已有插件可直接说“给这个 npm 插件接入标准发布流程，保留现有 CI”。模板支持作用域包、OIDC、摘要复查和同步延迟重试。远端发布需明确授权。

可直接提交的任务

- 从零做一个本地清单应用，先完成添加与查看一条记录，并留下可重跑的验收步骤。
- 只读调查取消任务的调用链。用文件行号说明取消后如何处理迟到的结果。
- 修复空 CSV 导入时崩溃。先复现，再修根因，最后用同一份输入验证结果和错误提示。
- 保持命令行输出不变，迁移旧解析器的调用。先记录行为，再逐步迁移并对比输出。

对于多步修改，你会在首次写入前看到所选剧本、范围与验收方式，例如「缺陷修复。只改导入边界和回归测试，用同一份空 CSV 验证提示与落库结果。」

常用调查、修复、功能、重构、性能、设计和交付剧本继续保留；另有从零开工和项目验收、影响分析、复盘纠错与决策记录。直接描述任务即可触发流程，也可以从斜杠菜单选择 PStack 项目、影响分析、复盘、纠错或决策记录技能。长任务可使用 DSH 的 Goal 机制。`/goal pause` 暂停后续自动轮次，`/goal resume` 恢复。远端交付依赖用户请求和已配置能力。

流程先自行查事实，主动识别影响正确性的疑点，再用具体场景逐轮确认一个关键决策；关键疑点解决即执行，低风险可逆细节自主推进。已答不再问，跳过不是批准，相关部分待确认。规则见 [澄清](skills/pstack-runbook/references/clarification.md)。

验收要求自行运行真实入口，最终列实际命令/操作与结果、版本、覆盖边界及未完成项。行为与工程规范分别判定，不能相互抵消。需要独立验证时，由 `pstack_review` 入口新建未参与实现的 Agent，继续使用同一个 `pstack` 预设。Host 策略按持久化角色身份安装工具白名单与执行 guard，阻止文件编辑、再次派发、插件管理等非验证能力；普通子 Agent 的只读承诺不能替代。命令和浏览器仍遵守会话权限，不保证没有副作用。入口不可用时该门槛为 `INCONCLUSIVE`。详见 [验证](skills/pstack-runbook/references/verification.md) 与 [报告](skills/pstack-runbook/references/report.md)。

已有会话可能保留旧预设修订。旧独立验证预设不再提供，历史会话记录保留。停用策略会撤下新验证入口，但不撤销已开始的命令或已有会话；先结束验证任务再停用或更新，不继续把缺少策略的旧会话当作受限验证者。冷恢复在策略已启用时按原角色重新安装限制。

兼容注意：同一 Host 进程内，已经绑定的 Agent 可保留其预设修订；进程重启后不会保存旧实现代码，冷恢复按记录的预设 ID 采用当时的定义。不能承诺升级后所有旧会话永远运行旧代码。因此候选仍须独立验证、保留稳定 bundle，并在回退后使用新建会话核对；不要依赖历史会话记录充当旧插件代码备份。新增能力至少需要 DSH 0.3.0-rc.4；更早版本请按 `latest` 线的兼容声明选用。

## 回归测试

### 兼容保留增量

原主剧本、七个技能、spawn/fork、UI 资料、npm 发布资源、独立角色白名单、旧 Trail schema 1 和默认模型继承均保留。DSH 已移除 `workflow` 工具；多任务编排改为分项 `subagent` 委派。新增投入档位只减少重复流程，不覆盖用户要求和旧风险门槛。详见 [兼容与评测](eval/README.md)。候选不默认启用 PTC、Tool Search、目录/输出截断或轻量模型路由。

Host 行 `pstack-review-policy` 可选配置 `reviewEnvelope: off | shadow | enforce`，默认 off，原配置文件未改。修改需通过正常 bundle 配置机制，不能用提示词代替。shadow/enforce 在新建 pstack 验证者内提供语义校验的 structured_output（不覆盖已有宿主结构工具），在其父 pstack Agent 提供 pstack_review_status。只读取父侧直接子会话，不扫描历史。该实验没有自动发布/自然语言完成硬阻断；签名与格式有效也不证明事实，Lead 必须核证据。要回退先结束当前验证，再恢复 off 并用新会话验证；不删除历史数据。旧稳定副本仍应保留。

新增测试命令：`node test/review-envelope.cjs`、`node test/ownership.cjs`、`node test/preserve-docs.cjs`；`test/review-runtime.cjs` 与 `test/review-lifecycle.cjs` 使用与下方相同的 Electron Node 环境。它们检验格式、真实 Cordis 工具管道、结构化捕获/冷恢复和静态保留条件，不等同模型行为评测。

`test/revision-rollback.cjs <旧版包绝对目录>` 同样使用安装版 Electron Node；它在隔离 Cordis registry 中验证旧定义→候选定义→旧定义的修订保留及新 Agent 绑定，零模型调用，只含真实 persona/review 子列表，不等于完整 profile 安装或跨进程回退验收。

- [运行时回归](test/runtime.cjs)：真实 Cordis 作用域、工具注册和派发、验证限制及八个技能的发现与加载。
- [生命周期回归](test/lifecycle.cjs)：真实 `pstack_review` 创建、持久化及冷恢复；只使用隔离临时数据和本地测试模型，不调用远端模型。
- [包内容检查](test/package.cjs)：核对上游快照、文档链接与打包内容。

在 Windows Desktop 的 DSH 会话中，从本仓库根目录运行；`DSH_INSTALL_DIR` 和 `DSH_NODE_EXECUTABLE` 由宿主提供：

```powershell
$env:ELECTRON_RUN_AS_NODE = '1'
foreach ($test in 'test/runtime.cjs', 'test/lifecycle.cjs') {
  $p = Start-Process -FilePath $env:DSH_NODE_EXECUTABLE -ArgumentList $test -NoNewWindow -Wait -PassThru
  if ($p.ExitCode -ne 0) { throw "$test failed: $($p.ExitCode)" }
}
$pack = npm.cmd pack --dry-run --json --ignore-scripts
if ($LASTEXITCODE -ne 0) { throw 'npm pack failed' }
$pack | node test/package.cjs --pack
if ($LASTEXITCODE -ne 0) { throw 'package check failed' }
```

这些检查不等于真人视觉验收，也不证明任意模型会在所有项目中遵循技能指令；模型路由与实际应用效果另做场景验证。

新增能力的宿主包解析检查使用安装版 Electron Node：

```powershell
$env:ELECTRON_RUN_AS_NODE = '1'
$env:DSH_INSTALL_DIR = 'D:\AI\Deepseek Harness\resources\app.asar\dsh'
$env:DSH_NODE_EXECUTABLE = 'D:\AI\Deepseek Harness\DeepSeek Harness.exe'
& $env:DSH_NODE_EXECUTABLE test/capabilities-runtime.cjs
```

该检查确认官方包能从当前 DSH 安装锚点解析；调度和 Office provider 是否在具体 profile 激活，仍需在对应 Desktop 会话中单独记录。

这是受 Poteto 的 PStack 启发的 DSH 适配版，使用原生 Agent 预设和技能机制。运行时无需安装 Cursor、`cursor-team-kit` 或 Bun。Benny、Cursor Cloud、`watch-pr` 和 TLA+ 工具链保留在上游。

- [Cursor 上游](https://github.com/cursor/plugins/tree/792440e8a560a4a3f63748cdee70491ecd412982/pstack)
- [独立镜像](https://github.com/backnotprop/pstack/tree/c3464c11c60b1352d5e8f5f0428a3a6943837568)
