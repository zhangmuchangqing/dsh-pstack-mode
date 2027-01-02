// Guard the skill handoffs and exercise the actual blind-request adapter, not model quality.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cases = require('../eval/decision-cases.json');
const skill = (name, file = 'SKILL.md') => fs.readFileSync(path.join(__dirname, '..', 'skills', `pstack-${name}`, file), 'utf8');
const rules = skill('judgment');
const book = skill('runbook');
const checks = skill('runbook', 'references/verification.md');
const report = skill('runbook', 'references/report.md');
const records = skill('judgment', 'references/records.md');
const blind = skill('judgment', 'references/blind.md');
const contracts = [
  [[book, '不加载研判', '不初始化资料'], [rules, '缺资料沿原剧本调查']],
  [[rules, '命中条件', '不重复询问'], [records, '反例', '适用与不适用范围']],
  [[rules, '同级原则', '只问一个', 'DECISION NEEDED', '代价']],
  [[rules, 'RESHAPE', '只读调查不改项目或共享服务', '仅评估到此结束']],
  [[rules, '安全、授权和不可破坏的契约', '不能因偏好或收益存疑被擅自替换', '具体风险或代价', '尚不能保证的效果']],
  [[checks, '未测量', '没有可比基线', '不能声称改善', 'INCONCLUSIVE']],
  [[report, '功能可用性', '目标变化', '原有能力与底线', '整体验收未通过']],
  [[records, '两个独立实例', '其他项目不计入'], [skill('correct'), 'pstack-judgment'], [skill('reflect'), 'pstack-judgment']],
  [[blind, '无法证明隔离', '不报告有效通过率', '引用错误仍失败']],
  [[book, 'pstack-blast-radius', '上述高影响改动与独立验证门槛见 [验证协议](references/verification.md)'], [skill('runbook', 'references/verification.md'), 'pstack_review'], [skill('project'), '映射到已有'], [skill('blast-radius'), '子系统底线']],
  [[records, '未经明确写入授权只展示候选差异', '旧编号不复用'], [skill('trail'), '单次例外']],
  [[book, '本次停用项目研判', '原路由、直接约定和必要检查', '不删除项目资料']],
];
assert.equal(cases.length, 12);
assert.equal(contracts.length, cases.length);
cases.forEach(({ id, input, observe }, i) => {
  assert.equal(id, `AC-${String(i + 1).padStart(2, '0')}`);
  assert(input && observe);
  for (const [source, ...parts] of contracts[i]) {
    for (const part of parts) assert(source.includes(part), `${id}: missing ${part}`);
  }
});
for (const status of ['PROCEED', 'RESHAPE', 'PAUSE', 'DECISION NEEDED']) assert(rules.includes(`\`${status}\``));
console.log('PASS AC-01..12 public inputs and protocol wiring (static only)');

(async () => {
  const { runBlindCase } = await import('../eval/blind.mjs');
  const input = { scenario: '离线保存', options: ['本地', '等待联网'], principles: ['DP-7 支持离线'], goals: [] };
  const isolation = { fresh: true, noRetrieval: true, noAnswerAccess: true, neutralReviewed: true, proof: 'PRIVATE' };
  const requests = [];
  const config = { isolation, provider: 'fixture', model: 'local', sessionId: 'PRIVATE', history: ['PRIVATE'],
    async *stream(request) {
      requests.push(request);
      yield { type: 'reasoning-delta', text: 'PRIVATE' };
      yield { type: 'block-end', block: { type: 'text', text: '本地：DP-7' } };
      yield { type: 'finish', reason: { kind: 'stop' } };
    } };
  for (const key of Object.keys(isolation)) {
    const result = await runBlindCase(input, { ...config, isolation: { ...isolation, [key]: false } });
    assert.equal(result.status, 'INCONCLUSIVE');
  }
  for (const bad of [{ answer: 'PRIVATE' }, { scenario: { text: 'PRIVATE' } }, { options: ['a', { oracle: 'PRIVATE' }] }]) {
    assert.equal((await runBlindCase({ ...input, ...bad }, config)).status, 'INCONCLUSIVE');
  }
  assert.equal(requests.length, 0);
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(await runBlindCase(input, config), { status: 'UNSCORED', reply: '本地：DP-7' });
    const request = requests[i];
    assert.doesNotMatch(JSON.stringify(request), /PRIVATE|sessionId|history/);
    assert.deepEqual(request.tools, []);
    assert.deepEqual(request.messages, [{ role: 'user', content: [{ type: 'text', text: JSON.stringify(input) }] }]);
  }
  assert.notEqual(requests[0].messages, requests[1].messages);
  for (const part of [{ type: 'tool-call-delta' }, { type: 'finish', reason: { kind: 'error' } }, { type: 'text-delta', text: 'unfinished' }]) {
    const result = await runBlindCase(input, { ...config, async *stream() { yield part; } });
    assert.equal(result.status, 'INCONCLUSIVE');
  }
  console.log('PASS blind packet, missing isolation, answer fields, fresh requests and incomplete streams (synthetic only)');
})().catch(error => { console.error(error); process.exitCode = 1; });
