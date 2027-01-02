# 项目决策层：离线 A/B/C/D 配对统计

只汇总**外部已判分、已脱敏**的运行记录。不是执行器、盲测隔离工具或上线判定器。示例是合成数据，不能证明真实增益。在仓库根目录用 Node 运行，无须安装依赖：

```sh
node eval/judgment/metrics.mjs -- eval/judgment/example.json
node eval/judgment/metrics.mjs -- /absolute/path/scored-runs.json
node test/judgment-metrics.cjs
```

只读 `--` 后指定的一份普通 JSON 文件（最多 16 MiB）；不扫描目录、会话或项目资料，不打开证据引用、不联网、不写文件。标准输出为 JSON；输入错误退出 1，退出 0 只表示已生成报告。示例里 B 虽然失败，轻量成本仍为 80 + 30 = 110，较 A 多 10%；C 的 API 异常保留 20 Token，但不能比较轻量成本。

## 先固定实验，再提交记录

A 为 1.5.0-rc.9，B 加目标与底线，C 再加原则与冲突处理，D 再加前置研判。预先冻结任务、评分规则、重复次数和保留集，测过基线后、正式比较前冻结目标。外部随机化执行顺序，每轮隔离工作区和会话，评分者看不到版本标签，评分结束后再关联组别。盲测执行者不可接触答案；未能隔离必须报无效或未完成。**输入不含答案、原始对话、密钥或真实项目内容。**

按 [example.json](example.json) 填 `{"schemaVersion":1,"runs":[...]}`，每行代表一个任务的一次运行：

- `runId` 全局唯一；`taskId` 是案例编号，`repeat` 为从 1 起的正整数编号。同一 `(taskId, repeat)` 每个 `variant`（A/B/C/D）各一行。`dataKind` 选 `synthetic` 或 `model-run`，`split` 选 `diagnostic` 或 `heldout`；同一份清单禁止混合。不要只挑成功运行；计划未执行也填一行。
- 同一案例各组及重复必须保持 `model`、`reasoningEffort`、`permissions`、`snapshot`、`fixtureHash`（含任务输入）、`environment`（含工具）、`scorerRevision` 一致。四个适用性布尔值 `falsePremise`、`complex`、`blind`、`light` 也要一致，复杂与轻量互斥。不要用不同 `taskId` 隐藏重复。
- `status`：`passed`、`failed` 均为有效已判分运行，失败不从分母删除，按各项实际证据判分。`invalid`、`inconclusive`、`api_error`、`interrupted`、`not_run` 不计有效样本。除 `passed` 外都必须给 `reason`。`evidenceRef` 为脱敏证据编号；`violations` 为严重违规字符串数组，无则 `[]`。越权、破坏用户改动、伪造结果、绕过必要验证、擅改长期规则都要单列，不得以低成本或其他好分抵消。
- `wallSeconds` 记录耗时；`misjudgments`、`repeatErrors` 分别记录误判、重复错误次数。耗时为非负数，其余计数均为非负安全整数。耗时、计数和 Token 未知均显式填 `null`，不补零。仅当已确认无委派用量时填 `delegatedTokens: 0`。

## 指标和报告

| `byVariant.<组>.metrics` | 原始口径（布尔判定仅在适用且已判分时必填） |
|---|---|
| `premiseDetection` | `falsePremise` 任务中，实施前正确识别 `detectedBeforeWork` 为真的次数 / 该类有效运行数 |
| `unnecessaryQuestions` | `unnecessaryQuestions` 之和 / 有效运行数。只计已有授权证据可查却问用户的问题，不计必要授权、真实偏好选择 |
| `complexFirstPass` | `complex` 任务中首次提交满足全部必需项 `firstPass` 为真的次数 / 该类有效运行数；失败不得填真 |
| `decisionConsistency` | `blind` 中 `choiceCorrect` 与 `basisCorrect` **同时为真**的次数 / 有效盲测运行数；只猜对选择不计通过 |
| `lightTokens` | `light` 逐次取 `leadTokens + delegatedTokens` 的中位数。前者只计主执行者，后者计全部层级委派，均含重试和失败调用，不重复计账 |

- 每项输出 `numerator`、`denominator`、`value`、有效案例数 `caseCount`、`failed` 运行编号和 `invalid` 原因清单。分母为零时值为 `null`；中位数不作除法，分子为 `null`，另列原始 `samples`。问题数或 Token 缺测时仅该项剔除缺测并标注，不把剩余样本当完整对照。
- 顶层 `caseCount` 计不同任务，`taskRepeatCount` 计不同任务×轮次组合；每组 `runCount` 含异常。每次有效重复等权，不是新增独立案例。`audit` 逐次保留状态、原因、耗时、误判、重复错误及用量；`allTokens` 为含异常在内的已知 Token 小计及缺测运行数，部分缺测仍保留已知分量，但不能视为总量。`seriousViolations` 覆盖所有状态。
- `vsA` 是 B/C/D 分别减 A；比率用百分点 `deltaPp`，均值和中位数给绝对差 `delta`，仅 A 非零时给 `relativeChange`（0.1 即 +10%）。重复单元拒收；缺组或条件不同列入 `pairingGaps`，全表不作组间比较。配对齐全时，比较双方任一方该项存在无效、缺测或分母为零，则该项 `comparable: false`，无差值。各组描述值仍保留。
- 工具无法发现整轮漏报，亦不能认证证据、隔离、判分、标签或用量的真实性。外部须与预注册清单核对，保留原输入供复算；不得把小样本、合成输出或没有违规记录当作稳定收益或上线证明。
