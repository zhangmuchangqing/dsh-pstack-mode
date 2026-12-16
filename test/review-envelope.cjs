const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
function report() {
  return { reviewSchemaVersion: 1, taskId: 'task', target: { cwd: 'D:/project', revision: 'abc', dirty: true, fingerprints: [{ path: 'src/main.js', sha256: 'a'.repeat(64) }] }, overall: 'VERIFIED',
    checks: [{ id: 'C01', required: true, status: 'VERIFIED', execution: 'executed', expected: 'prints ok', observed: 'ok', commandOrSteps: 'node main.js', cwd: 'D:/project', exitCode: 0, exitCodeReason: '', keyOutput: 'ok', evidenceRefs: ['evidence/C01.log'], coverage: 'CLI path only' }], readFiles: ['src/main.js'], gaps: [] };
}
function expected(r = report()) { return { taskId: r.taskId, target: r.target, checks: r.checks.map(({ id, required, expected }) => ({ id, required, expected })) }; }
function snapshot(r = report()) {
  return { session: { id: 'child', parentSession: 'parent', origin: 'subagent', agentPreset: 'pstack' }, inheritedEventCount: 0, events: [
    { seq: 1, type: 'subagent/descriptor', data: { version: 3, provider: 'pstack-review', mode: 'continuable' } },
    { seq: 2, type: 'assistant/message', data: { message: { source: { kind: 'model', provider: 'fixture', model: 'actual' }, content: [{ type: 'tool-call', id: 'call', name: 'structured_output', arguments: JSON.stringify(r) }] } } },
    { seq: 3, type: 'tool/call', data: { callId: 'call', name: 'structured_output', arguments: JSON.stringify(r) } },
    { seq: 4, type: 'tool/result', data: { message: { toolCallId: 'call' }, meta: { pstackReviewEnvelope: r } } },
    { seq: 5, type: 'turn/end', data: { reason: { kind: 'completed' } } },
  ] };
}
module.exports = { report, expected, snapshot };
if (require.main === module) (async () => {
  const { validateEnvelope, assessEnvelope, reviewFromSnapshot } = await import(pathToFileURL(path.resolve(__dirname, '../review-envelope.js')));
  let n = 0;
  const check = (label, fn) => { fn(); n++; console.log('PASS ' + label); };
  check('valid report accepted', () => assert.deepEqual(validateEnvelope(report()), []));
  for (const [label, mutate] of [
    ['missing check field', r => delete r.checks[0].expected],
    ['unexecuted pass', r => r.checks[0].execution = 'not_run'],
    ['interrupted pass', r => r.checks[0].execution = 'interrupted'],
    ['nonzero pass', r => r.checks[0].exitCode = 2],
    ['unknown exit needs reason', r => r.checks[0].exitCode = null],
    ['duplicate ids', r => r.checks.push({ ...r.checks[0] })],
    ['empty required checks', r => r.checks[0].required = false],
    ['false overall', r => r.checks[0].status = 'FAILED'],
    ['unsafe target path', r => r.target.fingerprints[0].path = '../secret'],
    ['unsupported schema', r => r.reviewSchemaVersion = 99],
    ['duplicate fingerprint', r => r.target.fingerprints.push({ ...r.target.fingerprints[0] })],
  ]) check(label, () => { const r = report(); mutate(r); assert(validateEnvelope(r).length); });
  check('FAILED aggregates', () => { const r = report(); r.checks[0].status = r.overall = 'FAILED'; assert.deepEqual(validateEnvelope(r), []); assert.equal(assessEnvelope(r, expected()).status, 'FAILED'); });
  check('INCONCLUSIVE aggregates', () => { const r = report(); Object.assign(r.checks[0], { status: 'INCONCLUSIVE', execution: 'not_run', exitCode: null, exitCodeReason: 'not run' }); r.overall = 'INCONCLUSIVE'; assert.deepEqual(validateEnvelope(r), []); });
  check('target mismatch', () => { const e = expected(); e.target.revision = 'new'; assert.equal(assessEnvelope(report(), e).status, 'INCONCLUSIVE'); });
  check('parent contract cannot be weakened', () => { const e = expected(); e.checks.push({ id: 'C02', expected: 'another', required: true }); assert.equal(assessEnvelope(report(), e).status, 'INCONCLUSIVE'); });
  check('actual identity from committed log', () => { const result = reviewFromSnapshot(snapshot(), 'parent', 'child', expected()); assert.equal(result.status, 'VERIFIED'); assert.equal(result.identity.model.model, 'actual'); });
  for (const [label, mutate] of [
    ['foreign parent', s => s.session.parentSession = 'other'],
    ['inherited child', s => s.inheritedEventCount = 4],
    ['ordinary worker', s => s.events[0].data.provider = 'spawn'],
    ['failed tool outcome', s => s.events[3].data.message.isError = true],
    ['aborted turn', s => s.events[4].data.reason.kind = 'aborted'],
    ['unknown actual model', s => delete s.events[1].data.message.source.model],
    ['changed followup', s => s.events.push({ seq: 6, type: 'user/message', data: {} })],
    ['cold resume invalidates capture', s => s.events.push({ seq: 6, type: 'session/end-seed', data: {} })],
    ['unfinished later turn', s => s.events.push({ seq: 6, type: 'turn/start', data: { turn: 2 } })],
    ['later completed turn has no new capture', s => { s.events[3].data.turn = 1; s.events[4].data.turn = 2; }],
  ]) check(label, () => { const s = snapshot(); mutate(s); assert.equal(reviewFromSnapshot(s, 'parent', 'child', expected()).status, 'INCONCLUSIVE'); });
  console.log(`PASS ${n} envelope checks (mechanism fixtures, not real model results)`);
})().catch(e => { console.error(e); process.exitCode = 1; });
