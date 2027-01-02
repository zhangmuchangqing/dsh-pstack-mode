// Offline coverage and routing contracts. These assertions do not grade a rendered UI.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const ui = read('skills/pstack-ui/SKILL.md');
const policy = read('skills/pstack-ui/offline.md');
const book = read('skills/pstack-runbook/SKILL.md');
const source = name => read(`vendor/minimal-ui-decider/references/${name}.md`);
const rules = [...source('anti-slop').split('## 场景条件')[0].matchAll(/^(\d+)\. \*\*/gm)].map(m => +m[1]);
const items = source('checklist').split(/\r?\n/).filter(line => line.startsWith('- [ ] '));
const ids = n => Array.from({ length: n }, (_, i) => i + 1);
assert.deepEqual(rules, ids(55));
assert.equal(items.length, 165);

// Parse the same human-readable table the skill consumes. Each ID has one owner.
const owners = { R: new Map(), C: new Map() };
function assign(kind, cell, topic) {
  if (cell === '—') return;
  for (const part of cell.split(',')) {
    assert.match(part, /^\d+(?:-\d+)?$/);
    const [start, end = start] = part.split('-').map(Number);
    assert(start > 0 && start <= end && end <= (kind === 'R' ? rules.length : items.length));
    for (let id = start; id <= end; id++) {
      assert(!owners[kind].has(id), `duplicate ${kind}${id}: ${topic}`);
      owners[kind].set(id, topic);
    }
  }
}
const rows = policy.split(/\r?\n/).filter(line => /^\| [^|]+ \| [\d—]/.test(line));
assert.equal(rows.length, 10);
for (const row of rows) {
  const [, topic, r, c, action] = row.split('|').map(x => x.trim());
  assert(topic && action);
  assign('R', r, topic);
  assign('C', c, topic);
}
for (const [kind, count] of [['R', 55], ['C', 165]]) {
  assert.deepEqual([...owners[kind].keys()].sort((a, b) => a - b), ids(count));
}
for (const [id, marker] of [[52, '对比度'], [116, '响应式达标'], [117, '对比度、触控、焦点'], [160, '抑制行为']]) {
  assert(items[id - 1].includes(marker), `C${id} changed; review cross references`);
}
assert.equal(owners.R.get(55), '文案与事实');
assert.equal(owners.C.get(160), '动效');
assert.match(policy, /12、21.*同判/);
assert.match(policy, /渐变可以保留，但文字不清须修/);
assert.match(ui, /用户明确要求 → 适用的项目设计系统和品牌 → 具体产品目标、内容、用户任务与环境 → 一般设计偏好/);
assert.match(ui, /选择 → 具体依据 → 风险与验证点/);
assert.match(ui, /观察事实.*设计判断.*建议/);
assert.match(ui, /工程证据.*交互证据.*视觉证据/);
assert.match(read('skills/pstack-runbook/references/report.md'), /必需证据缺失标 `INCONCLUSIVE` 及缺失条件/);
assert.match(book, /仅方案与只读审计不写项目文件.*只修界面缺陷继续走缺陷修复.*纯后端、CLI、库任务不加载该技能/);
console.log('PASS UI scope, evidence and offline map: 55 rules + 165 checks, each mapped once');
