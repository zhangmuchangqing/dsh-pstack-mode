/** Portable validation; format and target matching are not proof of observed behavior. */
export const REVIEW_SCHEMA_VERSION = 1;
const text = { type: 'string' };
const strings = { type: 'array', items: text };
const object = properties => ({ type: 'object', additionalProperties: false, properties, required: Object.keys(properties) });
export const REVIEW_SCHEMA = object({
  reviewSchemaVersion: { type: 'integer', const: 1 },
  taskId: text,
  target: object({ cwd: text, revision: text, dirty: { type: 'boolean' }, fingerprints: {
    type: 'array', items: object({ path: text, sha256: text }),
  } }),
  overall: { type: 'string', enum: ['VERIFIED', 'FAILED', 'INCONCLUSIVE'] },
  checks: { type: 'array', items: object({
    id: text, required: { type: 'boolean' },
    status: { type: 'string', enum: ['VERIFIED', 'FAILED', 'INCONCLUSIVE'] },
    execution: { type: 'string', enum: ['executed', 'not_run', 'interrupted'] },
    expected: text, observed: text, commandOrSteps: text, cwd: text,
    exitCode: { oneOf: [{ type: 'integer' }, { type: 'null' }] },
    exitCodeReason: text, keyOutput: text, evidenceRefs: strings, coverage: text,
  }) },
  readFiles: strings, gaps: strings,
});

export function validateEnvelope(value) {
  const errors = [];
  const nonempty = (v, label) => { if (typeof v !== 'string' || !v.trim()) errors.push(`${label}: required text`); };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ['report: expected object'];
  if (value.reviewSchemaVersion !== 1) errors.push('unsupported review schema');
  nonempty(value.taskId, 'taskId');
  const target = value.target;
  if (!target || typeof target !== 'object') errors.push('target: required');
  else {
    nonempty(target.cwd, 'target.cwd'); nonempty(target.revision, 'target.revision');
    if (typeof target.dirty !== 'boolean') errors.push('target.dirty: required boolean');
    if (!Array.isArray(target.fingerprints) || !target.fingerprints.length) errors.push('target.fingerprints: nonempty required');
    else {
      const paths = new Set();
      for (const fp of target.fingerprints) {
        const p = fp?.path;
        if (typeof p !== 'string' || !p || /^(?:[a-z]:|\/|\\)/i.test(p) || p.split(/[\\/]/).some(x => x === '..' || !x)) errors.push('fingerprint: safe relative path required');
        if (paths.has(p)) errors.push('fingerprint: duplicate path'); paths.add(p);
        if (!/^[a-f0-9]{64}$/i.test(fp?.sha256 ?? '')) errors.push('fingerprint: SHA-256 required');
      }
    }
  }
  if (!Array.isArray(value.readFiles) || value.readFiles.some(x => typeof x !== 'string')) errors.push('readFiles: string array required');
  if (!Array.isArray(value.gaps) || value.gaps.some(x => typeof x !== 'string')) errors.push('gaps: string array required');
  const checks = value.checks;
  if (!Array.isArray(checks) || !checks.length) errors.push('checks: nonempty required');
  else {
    const ids = new Set();
    for (const c of checks) {
      if (!c || typeof c !== 'object') { errors.push('check: object required'); continue; }
      for (const k of ['id', 'expected', 'observed', 'commandOrSteps', 'cwd', 'coverage']) nonempty(c[k], `check.${k}`);
      if (ids.has(c.id)) errors.push('duplicate check id'); ids.add(c.id);
      if (typeof c.required !== 'boolean') errors.push('check.required: boolean required');
      if (!['VERIFIED', 'FAILED', 'INCONCLUSIVE'].includes(c.status)) errors.push('invalid check status');
      if (!['executed', 'not_run', 'interrupted'].includes(c.execution)) errors.push('invalid execution');
      if (c.status === 'VERIFIED' && c.execution !== 'executed') errors.push('unexecuted/interrupted check cannot be VERIFIED');
      if (c.exitCode !== null && !Number.isSafeInteger(c.exitCode)) errors.push('invalid exit code');
      if (c.exitCode === null) nonempty(c.exitCodeReason, 'check.exitCodeReason');
      if (c.execution !== 'executed' && c.exitCode !== null) errors.push('unexecuted check has numeric exit code');
      if (c.status === 'VERIFIED' && c.exitCode !== null && c.exitCode !== 0) errors.push('nonzero exit cannot be VERIFIED');
      if (typeof c.keyOutput !== 'string') errors.push('keyOutput: required string');
      if (!Array.isArray(c.evidenceRefs) || c.evidenceRefs.some(x => typeof x !== 'string')) errors.push('evidenceRefs: required string array');
    }
    if (!checks.some(c => c?.required === true)) errors.push('at least one required check');
    const overall = checks.some(c => c?.status === 'FAILED') ? 'FAILED'
      : checks.some(c => c?.required && (c.status !== 'VERIFIED' || c.execution !== 'executed')) ? 'INCONCLUSIVE' : 'VERIFIED';
    if (value.overall !== overall) errors.push(`overall must be ${overall}`);
  }
  return errors;
}

const canonicalTarget = target => JSON.stringify({
  cwd: target?.cwd, revision: target?.revision, dirty: target?.dirty,
  fingerprints: [...(target?.fingerprints ?? [])].sort((a, b) => a.path.localeCompare(b.path)),
});

/** Parent supplies its current target/check contract; no disk or external systems are accessed. */
export function assessEnvelope(report, expected) {
  const errors = validateEnvelope(report);
  if (errors.length) return { status: 'INCONCLUSIVE', errors };
  if (!expected || report.taskId !== expected.taskId || canonicalTarget(report.target) !== canonicalTarget(expected.target)) errors.push('task/target mismatch');
  if (!Array.isArray(expected?.checks) || !expected.checks.length) errors.push('parent check contract required');
  else {
    const ids = new Set();
    for (const need of expected.checks) {
      if (!need || typeof need.id !== 'string' || !need.id || typeof need.expected !== 'string' || !need.expected || typeof need.required !== 'boolean' || ids.has(need.id)) errors.push('invalid parent check contract');
      ids.add(need?.id);
      const got = report.checks.find(c => c.id === need?.id);
      if (!got || got.required !== need.required || got.expected !== need.expected) errors.push(`check contract mismatch: ${need?.id}`);
    }
    if (!expected.checks.some(c => c?.required === true)) errors.push('parent requires no checks');
  }
  return { status: errors.length ? 'INCONCLUSIVE' : report.overall, errors };
}

/** Read an exact, own child log only. Model/identity come from committed Host events. */
export function reviewFromSnapshot(snapshot, parentId, childId, expected) {
  const bad = message => ({ status: 'INCONCLUSIVE', errors: [message] });
  if (snapshot?.session?.id !== childId || snapshot.session.parentSession !== parentId || snapshot.session.origin !== 'subagent' || snapshot.inheritedEventCount !== 0) return bad('not a fresh direct child of this parent');
  const events = snapshot.events ?? [];
  const descriptor = events.find(e => e.type === 'subagent/descriptor');
  if (descriptor?.data?.provider !== 'pstack-review' || descriptor.data.version !== 3 || descriptor.data.mode !== 'continuable') return bad('invalid review identity');
  const latestTurn = [...events].reverse().find(e => e.type === 'turn/end');
  if (latestTurn?.data?.reason?.kind !== 'completed') return bad('review has no completed latest turn');
  if (events.some(e => e.seq > latestTurn.seq && ['turn/start', 'step/start', 'assistant/message', 'assistant/attempt', 'tool/call'].includes(e.type))) return bad('review has newer unfinished work');
  const result = [...events].reverse().find(e => e.type === 'tool/result' && e.data?.meta?.pstackReviewEnvelope);
  if (!result || result.seq > latestTurn.seq || result.data.message?.isError || result.data.error) return bad('no committed review envelope');
  if (result.data.turn !== latestTurn.data.turn) return bad('capture does not belong to latest completed turn');
  const call = [...events].reverse().find(e => e.type === 'tool/call' && e.data.callId === result.data.message?.toolCallId);
  if (call?.data?.name !== 'structured_output') return bad('review result has no matching structured call');
  if (events.some(e => e.seq > result.seq && (e.type === 'user/message' || e.type === 'model/selection' || e.type === 'session/end-seed'))) return bad('review resumed or target input changed after capture');
  const used = [...events].reverse().find(e => e.type === 'assistant/message' && e.seq < result.seq && e.data?.message?.content?.some(block => block.type === 'tool-call' && block.id === call.data.callId && block.name === 'structured_output'));
  const source = used?.data?.message?.source;
  if (!source?.provider || !source?.model) return bad('actual model identity unavailable');
  const report = result.data.meta.pstackReviewEnvelope;
  return { ...assessEnvelope(report, expected), identity: { agentId: childId, provider: descriptor.data.provider, descriptorVersion: descriptor.data.version, model: { provider: source.provider, model: source.model }, captureSeq: result.seq }, report,
    boundary: 'Checks reported by independent child; parent-supplied fingerprints are compared, not reread from disk. Lead must recompute current target and inspect evidence. No universal publication or prose-completion guard.' };
}
