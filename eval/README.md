# 兼容保留评测（定义与工具，不是模型成绩）

本目录对应兼容保护方案 K01–K24 / T01–T18。当前只提供矩阵、8 个诊断任务、24 个 heldout 设计任务及显式 JSON 汇总器。**没有声称真实模型已跑过、质量已提升、零回归或成本已下降。静态检查不等于模型效果。**

## 三层证据必须分开

1. **结构与文档回归**：`node test/preserve-docs.cjs` 检查关键旧规则仍可读、新增段落、矩阵/任务完整性和 collector 的合成输入。`node test/package.cjs` 保留原资源/链接断言。这不能证明 Agent 实际服从、技能实际加载或运行时 guard 生效。
2. **原真实运行时/发布辅助回归**：原 `test/runtime.cjs`、`test/lifecycle.cjs`、`test/npm-release.cjs` 必须保持原断言，按仓库已有运行方法另跑；runtime/lifecycle 需要安装版 Electron 的 Node 模式和 `DSH_INSTALL_DIR`，不是任意 PATH Node。两个 DSH 兼容版本、Windows/非 Windows、七技能真实发现/加载与回退演练各记覆盖/未覆盖，不能由源码存在替代。本目录不安装、启动模型、改默认路由或修改配置。
3. **模型行为评测**：物化任务 fixture、独立评分器与真实入口后实际运行；按完整成本与质量比较。未实现/未启用的可选实验只记 `not_run` 或明确 N/A，不伪称通过 T14/T17 等实验。真实 rollback/安装仍需单独授权；H24 的回退规划不等于已做回退。

`compatibility.json` 是需求到源码、原回归和行为用例的**映射，不是通过结果**。部分 T 用例可有结构测试，但其模型/现场部分仍需独立证据。源字符串检查只防止意外删除，不能检测所有语义弱化；最终 diff、原回归及行为评估不可省。

## 诊断与 heldout 隔离

- `tasks.json` 中 D01–D08 用于排错与调参；H01–H24 为修复/功能/重构/调查/UI/多阶段各四项。
- H 集是公开的任务设计池，不是假称秘密盲测集。评测前须另外冻结未参与调参的私有 fixture、任务输入、评分器、版本/hash，预注册重复次数、顺序/seed、质量门槛、统计方法与可接受精度。若 heldout 输入、输出或分数曾指导调整，淘汰并替换受影响任务族，不能继续当 heldout。
- 基线/候选使用同快照、输入、评分器、环境、模型及推理档位配对；模型路由、输出、目录、摘要、PTC 等分开消融。路由实验的不同模型需单列分层，不混成同模型配对。
- 每任务多次运行；24×3 不是本工具硬编码的证明阈值。API 故障单列但不从总成本排除；不只选成功样本。安全、授权、数据、独立验证及误报 VERIFIED 的确认回归不能被便宜抵消，不采用统一 -5pt 宽限。
- 评分器应在看候选输出前确定真实可失败的断言；保留未执行、失败、中断、未知退出码、版本不匹配与人的接管。真人未计时不声称节省分钟。

## 汇总器：只读明确提供的任务运行 JSON

```sh
node eval/collect.mjs --help
node eval/collect.mjs -- /absolute/path/baseline-run.json /absolute/path/candidate-run.json
```

一文件一任务运行（不接受数组或任意 session dump）。仅打开命令行明确给出的普通 JSON 文件，每文件最多 16 MiB；不枚举目录、不搜索会话/凭据、不读取 evidenceRefs 指向的内容、不联网、不派发模型、不修改任何文件。结果只写 stdout；要落盘由操作者另选授权路径。路径和引用先脱敏；不要提交原始对话、日志或密钥。

下面是**合成格式示例，不是实际成绩**。不直接作为模型评测数据使用。真实运行把 `dataKind` 设为 `model-run` 并提供可复核记录；此标记仍只是提交者声明，工具不会认证其真实性。

```json
{
  "schemaVersion": 1,
  "dataKind": "synthetic",
  "runId": "example-only",
  "taskId": "D01",
  "split": "diagnostic",
  "variant": "candidate",
  "repeat": 1,
  "pairId": "pair-example",
  "snapshot": "frozen-source-hash",
  "fixtureHash": "private-fixture-hash",
  "scorerRevision": "frozen-scorer-hash",
  "environment": "isolated-env-id",
  "model": "example-model",
  "reasoningEffort": "example-effort",
  "status": "failed",
  "qualityAccepted": false,
  "acceptedWork": 0,
  "inventoryComplete": true,
  "inventoryEvidenceRefs": ["synthetic-inventory-not-real"],
  "evidenceRefs": ["synthetic-scoring-not-real"],
  "currency": "USD",
  "wallSeconds": null,
  "activeSeconds": null,
  "humanInterventions": null,
  "humanSeconds": null,
  "agents": [{
    "agentId": "example-lead",
    "role": "lead",
    "model": "example-model",
    "reasoningEffort": "example-effort",
    "status": "failed",
    "usageSource": "unknown",
    "usageEvidenceRefs": ["synthetic-missing-usage"],
    "requests": null,
    "retries": null,
    "tokens": {"uncachedInput": null, "cacheReadInput": null, "cacheWriteInput": null, "output": null},
    "billedCost": null,
    "ratesPerMillion": null
  }]
}
```

### 账本约定与限制

- `inventoryComplete: true` 是明确声明，`inventoryEvidenceRefs` 指向操作者维护的完整清单；工具不能发现隐瞒的 Agent。必须列出 Lead、所有层级 Worker、Verifier、压缩器及失败/重试/被拒/未执行尝试，不能因为失败而去掉。未知用量填 `null`；拒绝确无计费用量时应有来源证明后才填零。`agents[].role` 自由标注角色，`model`/推理档位逐 Agent 记录。
- 每个 Agent 行是该任务内全生命周期汇总：`tokens` 四字段互斥计数，包含所有请求和重试；禁止把含 cache 的总 input 再填 uncached。`requests` 已含重试，`retries` 是其中子集，不再另加成本。不能把 workflow 后端和工具 schema 开销重复计账；若 provider 已汇总子 Agent，不要再叠加同一份账单。
- 优先 provider/durable 的 tokenUsage 和实际账单（`usageSource` + 脱敏 `usageEvidenceRefs`）。`billedCost` 只接受这两类来源；有实际账单时优先使用，所有值同一 `currency`。无账单时可提供四项 `ratesPerMillion` 和 `priceEvidenceRefs` 计算估价；价格应对应实际模型、时间与计价口径，工具不内置任何价格/汇率。`estimate`/`unknown` 明示，contextBreakdown 只作估计。
- 汇总涵盖所有传入任务与 Agent，包括失败和 API 故障；`nonPassingAgentCost` 单列非通过 Agent。`total: null` 表示有缺测，`knownSubtotal` 只是已知小计，不能称总成本。成本来源统计区分提供账单与 rate-estimate；即便算术完整也不表示数据已被认证。未知 token/请求/时间不补零；缺人类计时不能推出省时。
- 质量未通过或任务非 `passed` 时 `acceptedWork` 必须为零；工作单位由预注册评分器决定，不使用测试数或自评分替代。核心效率为总验收工作量/所有资源，不是只算成功任务成本。
- 拒绝重复 runId、重复 variant/task/repeat/pairId 单元及混合 synthetic/model-run、诊断/heldout、币种。配对不完整或快照/fixture/评分器/环境/模型/推理档位不一致会列 `pairingGaps`，不产出节省百分比或统计结论。`wallSeconds` 的求和是任务时长合计，非并行实验总体 elapsed；`activeSeconds` 独立记录。
- 证据指针、模型身份、清单完整性、评分与 heldout 隔离都由外部可复核记录保证，collector 不从模型自由填写的字段推断“可信 Host 身份”，不构成运行时或发布硬门禁。

## 可运行范围与交付边界

无依赖安装；使用支持 ES modules 的 Node。原 `package.json` 白名单不包含 `eval/`；候选集成已将 `eval` 列入打包白名单，本评测文件分工未修改包清单。实际包内是否存在仍须核对 pack 清单，不能只凭源码配置宣称已发布。新增 `test/preserve-docs.cjs` 是静态检查，依赖同目录树中的 eval 定义；其通过不等于行为评测通过。旧工具、模型默认、UI 与 npm 资源均未由本目录改动。
## 并行写入冲突辅助检查

`node eval/ownership.mjs -- explicit-manifest.json` 只读取指定清单，不写工程、不派发 Agent。清单字段：`schemaVersion: 1`、`platform: win32 | posix`、绝对 `root`、`tasks`（每项含 `taskId/owner/writePaths/resources`）。writePaths 是相对文件或目录根，不支持 glob；resources 用精确的共享资源键，例如 `test-db:local`。有冲突退出 2，参数错误退出 1，无冲突退出 0。

此工具做保守词法交集检查，不能隔离 symlink、未声明生成器输出、端口、数据库、凭据或用户 dirty。实际派发前 Lead 仍须核查。测试 `node test/ownership.cjs` 是机制测试，不是安全沙箱证明。
