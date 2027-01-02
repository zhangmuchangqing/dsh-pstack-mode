// Synthetic scoring records only: no tasks, answers, model calls or user files.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

function group(taskId, repeat, fields) {
  return ['A', 'B', 'C', 'D'].map(variant => ({
    taskId, repeat, variant, runId: `${taskId}-${repeat}-${variant}`,
    dataKind: 'synthetic', split: 'diagnostic', model: 'stub', reasoningEffort: 'fixed',
    permissions: 'read', snapshot: 's1', environment: 'e1', scorerRevision: 'rev1', fixtureHash: taskId,
    evidenceRef: 'dummy', status: 'passed', violations: [], wallSeconds: 12, misjudgments: 0, repeatErrors: 0,
    falsePremise: false, complex: false, blind: false, light: false,
    leadTokens: 60, delegatedTokens: 40, unnecessaryQuestions: 2, ...fields,
  }));
}

async function main() {
  const { collect } = await import('../eval/judgment/metrics.mjs');
  const report = runs => collect({ schemaVersion: 1, runs });
  const complex = { complex: true, falsePremise: true, blind: true, detectedBeforeWork: true,
    firstPass: true, choiceCorrect: true, basisCorrect: true };
  const runs = [
    ...group('x', 1, complex), ...group('x', 2, complex),
    ...group('y', 1, { light: true }), ...group('z', 1, { light: true, leadTokens: 2, delegatedTokens: 8 }),
  ];
  Object.assign(runs[0], { status: 'failed', reason: 'test failure', firstPass: false, detectedBeforeWork: false,
    basisCorrect: false, violations: ['越权操作'], misjudgments: 1, repeatErrors: 1 });
  Object.assign(runs[8], { status: 'failed', reason: 'timeout after submission' });
  for (const r of runs.filter(r => r.variant === 'D')) r.unnecessaryQuestions = 1;
  runs[11].delegatedTokens = 51;
  const result = report(runs.reverse());
  const a = result.byVariant.A.metrics;
  assert.equal(result.caseCount, 3);
  assert.equal(result.taskRepeatCount, 4);
  assert.deepEqual(result.pairingGaps, []);
  assert.equal(result.byVariant.A.runCount, 4);
  assert.deepEqual(result.seriousViolations, [{ runId: 'x-1-A', violations: ['越权操作'] }]);
  assert.equal(result.audit.find(r => r.runId === 'x-1-A').repeatErrors, 1);
  for (const key of ['premiseDetection', 'complexFirstPass', 'decisionConsistency']) {
    assert.deepEqual(a[key], { kind: 'rate', value: 0.5, numerator: 1, denominator: 2, caseCount: 1,
      failed: ['x-1-A'], invalid: [] });
    assert.equal(result.vsA.B[key].deltaPp, 50);
  }
  assert.equal(a.unnecessaryQuestions.numerator, 8);
  assert.equal(a.unnecessaryQuestions.denominator, 4);
  assert.equal(result.vsA.D.unnecessaryQuestions.relativeChange, -0.5);
  assert.deepEqual(a.lightTokens.samples, [10, 100]);
  assert.equal(a.lightTokens.value, 55);
  assert.equal(result.vsA.D.lightTokens.relativeChange, 0.1);
  assert.equal(report([...runs, ...group('w', 1, { light: true, leadTokens: 500 })]).byVariant.A.metrics.lightTokens.value, 100);

  const zero = group('zero', 1, { light: true, leadTokens: 0, delegatedTokens: 0, unnecessaryQuestions: 0 });
  zero[1].leadTokens = 9;
  const empty = report(zero);
  assert.equal(empty.byVariant.A.metrics.decisionConsistency.value, null);
  assert.equal(empty.vsA.B.decisionConsistency.reason, 'zero denominator');
  assert.equal(empty.vsA.B.lightTokens.delta, 9);
  assert.equal('relativeChange' in empty.vsA.B.lightTokens, false);
  assert.equal('relativeChange' in empty.vsA.B.unnecessaryQuestions, false);

  const partial = group('partial', 1, { light: true, blind: true, choiceCorrect: true, basisCorrect: true });
  Object.assign(partial[0], { delegatedTokens: null, unnecessaryQuestions: null });
  Object.assign(partial[1], { status: 'invalid', reason: '无法隔离', violations: ['伪造结果'] });
  Object.assign(partial[2], { status: 'api_error', reason: 'API unavailable' });
  const bad = report(partial);
  assert.equal(bad.byVariant.A.metrics.lightTokens.value, null);
  assert.deepEqual(bad.byVariant.A.allTokens, { knownSubtotal: 60, missing: 1 });
  assert.equal(bad.audit[0].tokens, null);
  assert.equal(bad.byVariant.B.metrics.decisionConsistency.invalid[0].reason, '无法隔离');
  assert.equal(bad.byVariant.B.metrics.decisionConsistency.denominator, 0);
  assert.equal(bad.byVariant.C.allTokens.knownSubtotal, 100);
  assert.equal(bad.seriousViolations[0].runId, 'partial-1-B');
  assert.equal(bad.vsA.D.unnecessaryQuestions.comparable, false);
  assert.equal(bad.vsA.B.decisionConsistency.comparable, false);
  assert.equal(bad.vsA.D.decisionConsistency.comparable, true);

  const missing = report(zero.slice(0, 3));
  assert.deepEqual(missing.pairingGaps[0].missing, ['D']);
  assert.deepEqual(missing.vsA.B.lightTokens, { comparable: false, reason: 'pairingGaps' });
  const change = fields => report([{ ...zero[0], ...fields }, ...zero.slice(1)]);
  for (const key of ['model', 'reasoningEffort', 'permissions', 'environment', 'fixtureHash', 'snapshot', 'scorerRevision', 'light']) {
    const mismatch = change({ [key]: key === 'light' ? false : 'other' });
    assert.deepEqual(mismatch.pairingGaps[0].mismatched, [key]);
    assert.equal(mismatch.vsA.D.lightTokens.comparable, false);
  }
  assert.throws(() => report([...zero, zero[0]]), /duplicate runId/);
  assert.throws(() => report([...zero, { ...zero[0], runId: 'other' }]), /duplicate task/);
  for (const fields of [{ split: 'heldout' }, { dataKind: 'model-run' }, { variant: 'E' }, { status: 'invalid' },
    { status: 'failed', reason: 'failed', ...complex, light: false }, { unnecessaryQuestions: -1 }, { blind: true },
    { delegatedTokens: 0.5 }, { leadTokens: Number.MAX_SAFE_INTEGER, delegatedTokens: 2 }, { violations: null }]) {
    assert.throws(() => change(fields), /invalid|mix|overflow/);
  }
  const cli = path.join(__dirname, '../eval/judgment/metrics.mjs');
  const help = spawnSync(process.execPath, [cli, '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /scored-runs.json/);
  assert.equal(spawnSync(process.execPath, [cli]).status, 1);
  const replay = spawnSync(process.execPath, [cli, '--', path.join(path.dirname(cli), 'example.json')], { encoding: 'utf8' });
  assert.equal(replay.status, 0, replay.stderr);
  const example = JSON.parse(replay.stdout);
  assert.equal(example.dataKind, 'synthetic');
  assert.equal(example.vsA.B.lightTokens.relativeChange, 0.1);
  assert.equal(example.vsA.C.lightTokens.comparable, false);
  assert.equal(example.byVariant.C.allTokens.knownSubtotal, 20);
  console.log('judgment metrics: synthetic A/B/C/D checks passed');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
