// Static source-preservation and synthetic collector checks, NOT a model behavior evaluation.
// Run from the repository: node test/preserve-docs.cjs (no installs, no Host or model calls).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const contains = (file, pieces) => pieces.forEach(piece => assert(read(file).includes(piece), `${file}: missing preservation marker ${piece}`));

async function main() {
  contains('skills/pstack-runbook/SKILL.md', [
    '仅调查／仅方案／实施', '主剧本 / 允许改动的范围 / 明确不做的内容 / 验收谓词与真实运行入口',
    '上述高影响改动与独立验证门槛见 [验证协议](references/verification.md)', '最终差异', '停止请求优先',
  ]);
  contains('skills/pstack-runbook/references/clarification.md', ['已回答且仍适用的决策不再问', '跳过不是批准', '未答、沉默、超时也不是批准']);
  contains('skills/pstack-runbook/references/build.md', [
    '调查、运行时取证、轨迹取证', '不在没定位的情况下打第三次补丁', '保行为重构',
    '冻结同一工作负载', '迭代预算', '不把原型直接当作生产实现', '技能编写、盲测',
  ]);
  contains('skills/pstack-runbook/references/verification.md', [
    'dirty', '指纹', '不把旧构建当作当前代码', '静态结论不能冒充运行通过',
    '普通 `subagent`', '不能递归派发', '不修改项目源码、测试、配置、既有断言',
    '未复验的旧结论不得写成当前新证据',
  ]);
  contains('skills/pstack-runbook/references/report.md', ['失败、中断与未执行', '退出码标“未知”', '重试成功不能覆盖先前失败']);
  contains('skills/pstack-runbook/references/review.md', ['Arena', 'Swarm', 'Interrogate', '默认继承当前模型', '主 Agent 对最终差异、验收和结论负责']);
  contains('skills/pstack-runbook/references/delivery.md', ['不要因恢复而扩大授权范围', 'pause', 'resume', '来源不明或有未保存变更时保留']);
  contains('skills/pstack-project/SKILL.md', ['Launch → Doctor → Drive', 'Evidence → Cleanup', '不能把文件存在当作发现通过', '维护只写目标 verify 技能目录']);
  contains('skills/pstack-correct/SKILL.md', ['默认只读', '两个独立实例']);
  contains('skills/pstack-reflect/SKILL.md', ['不搜索其他会话、全局历史、缓存或日志目录', '不改技能、项目文件或设置']);
  contains('skills/pstack-ui/SKILL.md', ['新建', '打磨', '审计', '换风格', '键盘', '焦点', '1440 / 1024 / 768 / 390', '不伪造产品数据']);
  contains('skills/pstack-trail/SKILL.md', [
    '- schema: 1', '后续只追加条目', '保留旧内容', '`supersedes`', '从 `001` 开始的递增编号',
    '`decision`、`verification`、`blocker`、`revert`、`pause`、`resume`',
    '保持 Git 忽略规则和暂存区原状', '`verdict` 不得直接沿用', '[inherited]', '[re-run]',
    '可选 sidecar 活动摘要（不改变 schema 1）', '阶段重读与现场核对', '自然阶段边界的进度检查',
    '不改 gitignore、不修改暂存区', '约 500 Token 是软预算', '用户停止优先',
    '两个阶段无新增证据且同原因反复失败',
  ]);
  const manifest = JSON.parse(read('package.json'));
  assert.equal(manifest.name, 'dsh-pstack-mode');
  assert.equal(manifest.version, '1.6.0-rc.1');
  assert.equal(manifest.private, undefined);
  assert.equal(manifest.license, 'MIT');
  assert.equal(manifest.engines.dsh, '>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0');
  for (const file of ['LICENSE', 'CONTRIBUTING.md', 'CHANGELOG.md']) assert(manifest.files.includes(file), `package files omits ${file}`);
  contains('cordis.patch.yml', ["name: 'dsh-pstack-mode'", "resolve('dsh-pstack-mode/package.json')", 'id: pstack', 'name: psatck编程模式', 'toolName: pstack_review', 'provider: pstack-review', 'toolName: subagent', 'toolName: subagent_fork', 'dsh-plan-mode', 'dsh-tool-cordis', 'dsh-tool-schedule', 'dsh-tool-document', "process.platform === 'win32'", "process.platform !== 'win32'"]);
  assert.doesNotMatch(read('cordis.patch.yml'), /dsh-(?:tool-workflow|workflow-ptc)|workflowEngine/);
  contains('CONTRIBUTING.md', ['唯一日常集成主线', '1.5.0-release', 'vendor/minimal-ui-decider/', 'npm pack --dry-run --ignore-scripts --json | node test/package.cjs --pack']);
  contains('CHANGELOG.md', ['## 1.5.0-rc.3', '真实模型 held-out 效果尚未评测']);
  contains('.github/workflows/checks.yml', [
    'actions/checkout@v4', 'actions/setup-node@v4', 'node-version: 24',
    'node test/preserve-docs.cjs', 'node test/npm-release.cjs',
    'node test/ownership.cjs', 'node test/review-envelope.cjs',
    'npm pack --dry-run --ignore-scripts --json | node test/package.cjs --pack',
  ]);
  for (const skill of ['runbook', 'ui', 'project', 'blast-radius', 'trail', 'correct', 'reflect', 'judgment']) {
    contains(`skills/pstack-${skill}/SKILL.md`, [`name: pstack-${skill}`]);
  }
  for (const file of ['test/runtime.cjs', 'test/lifecycle.cjs', 'test/package.cjs', 'test/npm-release.cjs', 'THIRD_PARTY_NOTICES.md', 'skills/pstack-runbook/npm-release/setup.mjs']) assert(fs.statSync(path.join(root, file)).isFile());
  console.log('PASS static old-rule markers and incremental Trail markers (not model behavior)');

  const compatibility = JSON.parse(read('eval/compatibility.json'));
  const tasks = JSON.parse(read('eval/tasks.json'));
  const ids = (prefix, count) => Array.from({ length: count }, (_, i) => `${prefix}${String(i + 1).padStart(2, '0')}`);
  assert.deepEqual(compatibility.capabilities.map(row => row.id), ids('K', 24));
  assert.deepEqual(compatibility.mechanisms.map(row => row.id), ids('T', 18));
  assert.deepEqual(tasks.diagnostic.map(row => row.id), ids('D', 8));
  assert.deepEqual(tasks.heldout.map(row => row.id), ids('H', 24));
  const all = [...tasks.diagnostic, ...tasks.heldout];
  const taskIds = new Set(all.map(row => row.id));
  const caseIds = new Set(compatibility.mechanisms.map(row => row.id));
  const capabilityIds = new Set(compatibility.capabilities.map(row => row.id));
  for (const row of compatibility.capabilities) {
    assert(row.preserve && row.regression.length && row.sources.length && row.cases.length);
    row.sources.forEach(file => assert(fs.existsSync(path.join(root, file)), `${row.id}: ${file}`));
    row.cases.forEach(id => assert(caseIds.has(id), `${row.id}: ${id}`));
  }
  for (const row of compatibility.mechanisms) {
    assert(row.scenario && row.expect && row.layer && row.tasks.length);
    row.tasks.forEach(id => {
      assert(taskIds.has(id), `${row.id}: ${id}`);
      assert(all.find(task => task.id === id).cases.includes(row.id), `${row.id}: reverse task mapping ${id}`);
    });
  }
  for (const row of all) {
    assert(row.prompt && row.fixture && row.oracle && row.cases.length && row.capabilities.length);
    row.cases.forEach(id => assert(caseIds.has(id), `${row.id}: ${id}`));
    row.capabilities.forEach(id => assert(capabilityIds.has(id), `${row.id}: ${id}`));
  }
  for (const category of ['repair', 'feature', 'refactor', 'investigation', 'ui', 'multistage']) assert.equal(tasks.heldout.filter(row => row.category === category).length, 4);
  assert(tasks.separationPolicy.heldout.includes('retire and replace'));
  assert.equal(tasks.status, 'definitions-only-no-model-runs');
  console.log('PASS K01-K24/T01-T18 mapping and 8 diagnostic/24 heldout definitions (no executions claimed)');

  const { collect, validateRun } = await import(pathToFileURL(path.join(root, 'eval/collect.mjs')).href);
  const agent = (agentId, status, billedCost) => ({
    agentId, role: agentId, model: 'synthetic-model', reasoningEffort: 'test', status,
    usageSource: 'durable', usageEvidenceRefs: ['synthetic-only'], requests: 2, retries: 1,
    tokens: { uncachedInput: 100, cacheReadInput: 50, cacheWriteInput: 10, output: 20 },
    billedCost, ratesPerMillion: null,
  });
  const run = {
    schemaVersion: 1, dataKind: 'synthetic', runId: 'synthetic-failed', taskId: 'D01', split: 'diagnostic',
    variant: 'candidate', repeat: 1, pairId: 'synthetic-pair', snapshot: 'fixture', fixtureHash: 'fixture',
    scorerRevision: 'fixture', environment: 'fixture', model: 'synthetic-model', reasoningEffort: 'test',
    status: 'failed', qualityAccepted: false, acceptedWork: 0, inventoryComplete: true,
    inventoryEvidenceRefs: ['synthetic-only'], evidenceRefs: ['synthetic-only'], currency: 'USD',
    wallSeconds: 12, activeSeconds: null, humanInterventions: null, humanSeconds: null,
    agents: [agent('lead', 'passed', 1), agent('worker', 'failed', 2), agent('verifier', 'api_error', 3), agent('compactor', 'passed', 4)],
  };
  const result = collect([run]);
  assert.equal(result.totals.agentCount, 4);
  assert.equal(result.totals.cost.total, 10);
  assert.equal(result.totals.nonPassingAgentCost.total, 5);
  assert.equal(result.totals.acceptedWork, 0);
  assert.equal(result.totals.tokens.uncachedInput.total, 400);
  assert.equal(result.totals.requests.total, 8);
  assert.equal(result.totals.retries.total, 4);
  assert.equal(result.totals.activeSeconds.total, null);
  assert.equal(result.pairingGaps.length, 1);
  assert(result.conclusion.includes('SYNTHETIC'));
  const copy = () => JSON.parse(JSON.stringify(run));
  const missing = copy(); missing.agents[1].billedCost = null;
  assert.equal(collect([missing]).totals.cost.total, null);
  assert.equal(collect([missing]).totals.cost.knownSubtotal, 8);
  const estimated = copy(); estimated.agents[1].ratesPerMillion = { uncachedInput: 1, cacheReadInput: 2, cacheWriteInput: 3, output: 4 };
  estimated.agents[1].priceEvidenceRefs = ['synthetic-price']; estimated.agents[1].billedCost = null;
  assert(Math.abs(collect([estimated]).totals.cost.total - 8.00031) < 1e-10);
  assert.throws(() => collect([run, run]), /duplicate runId/);
  const lie = copy(); lie.acceptedWork = 1;
  assert.throws(() => validateRun(lie), /zero acceptedWork/);
  const incomplete = copy(); incomplete.inventoryComplete = false;
  assert.throws(() => validateRun(incomplete), /inventoryComplete/);
  const negative = copy(); negative.agents[0].tokens.output = -1;
  assert.throws(() => validateRun(negative), /nonnegative/);
  const unknown = copy(); delete unknown.agents[0].tokens.output;
  assert.throws(() => validateRun(unknown), /nonnegative/);
  const duplicateAgent = copy(); duplicateAgent.agents[1].agentId = 'lead';
  assert.throws(() => validateRun(duplicateAgent), /duplicate agentId/);
  const other = copy(); other.runId = 'other'; other.variant = 'baseline'; other.dataKind = 'model-run';
  assert.throws(() => collect([run, other]), /mix dataKind/);
  other.dataKind = 'synthetic'; other.snapshot = 'changed';
  assert(collect([run, other]).pairingGaps.some(gap => gap.includes('snapshot')));
  console.log('PASS synthetic collector: all Agents/failures counted, unknowns retained, invalid/mixed inputs rejected');
  console.log('LIMIT: static assertions and synthetic arithmetic do not prove model compliance, live guards, rollback, real costs or savings.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
