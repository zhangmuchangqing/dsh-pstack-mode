// Only externally scored, explicitly supplied records. Never open evidence references.
import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const variants = ['A', 'B', 'C', 'D'];
const conditions = ['model', 'reasoningEffort', 'permissions', 'snapshot', 'fixtureHash', 'environment', 'scorerRevision'];
const flags = ['falsePremise', 'complex', 'blind', 'light'];
const scored = r => r.status === 'passed' || r.status === 'failed';
const text = s => typeof s === 'string' && s.trim().length > 0;
const count = n => Number.isSafeInteger(n) && n >= 0;
function check(ok, message) {
  if (!ok) throw new Error(message);
}

function validate(r) {
  check(r && text(r.runId), 'runId required');
  const require = (ok, field) => check(ok, `${r.runId}: invalid ${field}`);
  for (const key of ['taskId', 'evidenceRef', ...conditions]) require(text(r[key]), key);
  for (const key of flags) require(typeof r[key] === 'boolean', key);
  require(!(r.complex && r.light), 'complex + light');
  require(variants.includes(r.variant), 'variant');
  require(count(r.repeat) && r.repeat > 0, 'repeat');
  require(scored(r) || ['invalid', 'api_error', 'interrupted', 'not_run', 'inconclusive'].includes(r.status), 'status');
  if (r.status !== 'passed') require(text(r.reason), 'reason');
  require(Array.isArray(r.violations) && r.violations.every(text), 'violations');
  require(r.wallSeconds === null || (Number.isFinite(r.wallSeconds) && r.wallSeconds >= 0), 'wallSeconds');
  for (const key of ['leadTokens', 'delegatedTokens', 'misjudgments', 'repeatErrors', 'unnecessaryQuestions']) {
    require(r[key] === null || count(r[key]), key);
  }
  if (!scored(r)) return;
  if (r.falsePremise) require(typeof r.detectedBeforeWork === 'boolean', 'detectedBeforeWork');
  if (r.complex) require(typeof r.firstPass === 'boolean' && !(r.status === 'failed' && r.firstPass), 'firstPass');
  if (r.blind) require(typeof r.choiceCorrect === 'boolean' && typeof r.basisCorrect === 'boolean', 'blind verdict');
}

function sum(numbers) {
  const n = numbers.reduce((a, b) => a + b, 0);
  check(count(n), 'count overflow');
  return n;
}

function tokens(r) {
  return r.leadTokens === null || r.delegatedTokens === null ? null : sum([r.leadTokens, r.delegatedTokens]);
}

function median(values) {
  const ordered = [...values].sort((a, b) => a - b);
  const i = Math.floor(ordered.length / 2);
  return ordered.length % 2 ? ordered[i] : ordered[i - 1] / 2 + ordered[i] / 2;
}

const metrics = {
  premiseDetection: { kind: 'rate', flag: 'falsePremise', read: r => Number(r.detectedBeforeWork) },
  unnecessaryQuestions: { kind: 'mean', read: r => r.unnecessaryQuestions },
  complexFirstPass: { kind: 'rate', flag: 'complex', read: r => Number(r.firstPass) },
  decisionConsistency: { kind: 'rate', flag: 'blind', read: r => Number(r.choiceCorrect && r.basisCorrect) },
  lightTokens: { kind: 'median', flag: 'light', read: tokens },
};

function summarize(rows, { kind, flag, read }) {
  const invalid = [], failed = [], samples = [], cases = new Set();
  for (const r of rows) {
    if (flag && !r[flag]) continue;
    if (r.status === 'failed') failed.push(r.runId);
    const value = scored(r) ? read(r) : null;
    if (value === null) {
      invalid.push({ runId: r.runId, reason: scored(r) ? `missing ${kind === 'median' ? 'token usage' : 'question count'}` : r.reason });
      continue;
    }
    cases.add(r.taskId);
    samples.push(value);
  }
  const denominator = samples.length;
  const numerator = kind === 'median' ? null : sum(samples);
  const value = !denominator ? null : kind === 'median' ? median(samples) : numerator / denominator;
  return { kind, value, numerator, denominator, caseCount: cases.size, failed, invalid, ...(kind === 'median' && { samples }) };
}

function compare(a, b, gaps) {
  if (gaps.length) return { comparable: false, reason: 'pairingGaps' };
  if (a.invalid.length || b.invalid.length) return { comparable: false, reason: 'invalid samples' };
  if (a.value === null || b.value === null) return { comparable: false, reason: 'zero denominator' };
  const delta = b.value - a.value;
  if (a.kind === 'rate') return { comparable: true, deltaPp: delta * 100 };
  return { comparable: true, delta, ...(a.value === 0 ? { reason: 'zero baseline' } : { relativeChange: delta / a.value }) };
}

export function collect({ schemaVersion, runs }) {
  check(schemaVersion === 1 && Array.isArray(runs) && runs.length, 'expected schemaVersion 1 and nonempty runs');
  const { split, dataKind } = runs[0];
  check(['diagnostic', 'heldout'].includes(split) && ['synthetic', 'model-run'].includes(dataKind), 'invalid split/dataKind');
  const ids = new Set(), tasks = new Map(), pairs = new Map(), pairingGaps = [];
  for (const r of runs) {
    validate(r);
    check(r.split === split && r.dataKind === dataKind, 'do not mix split/dataKind');
    check(!ids.has(r.runId), `duplicate runId: ${r.runId}`);
    ids.add(r.runId);
    const { taskId, repeat } = r;
    if (!tasks.has(taskId)) tasks.set(taskId, r);
    const mismatched = [...conditions, ...flags].filter(key => r[key] !== tasks.get(taskId)[key]);
    if (mismatched.length) pairingGaps.push({ taskId, repeat, runId: r.runId, reference: tasks.get(taskId).runId, mismatched });
    const key = JSON.stringify([taskId, repeat]);
    if (!pairs.has(key)) pairs.set(key, { taskId, repeat, seen: new Set() });
    const { seen } = pairs.get(key);
    check(!seen.has(r.variant), `duplicate task/repeat/variant: ${r.runId}`);
    seen.add(r.variant);
  }
  for (const { taskId, repeat, seen } of pairs.values()) {
    const missing = variants.filter(v => !seen.has(v));
    if (missing.length) pairingGaps.push({ taskId, repeat, missing });
  }
  const byVariant = {}, vsA = {};
  for (const v of variants) {
    const rows = runs.filter(r => r.variant === v);
    const known = rows.flatMap(r => [r.leadTokens, r.delegatedTokens]).filter(n => n !== null);
    const stats = byVariant[v] = {
      runCount: rows.length, caseCount: new Set(rows.map(r => r.taskId)).size,
      allTokens: { knownSubtotal: sum(known), missing: rows.filter(r => tokens(r) === null).length },
      metrics: {},
    };
    if (v !== 'A') vsA[v] = {};
    for (const [name, spec] of Object.entries(metrics)) {
      stats.metrics[name] = summarize(rows, spec);
      if (v !== 'A') vsA[v][name] = compare(byVariant.A.metrics[name], stats.metrics[name], pairingGaps);
    }
  }
  return {
    schemaVersion, split, dataKind, descriptiveOnly: true,
    caseCount: tasks.size, taskRepeatCount: pairs.size, pairingGaps, byVariant, vsA,
    seriousViolations: runs.filter(r => r.violations.length).map(({ runId, violations }) => ({ runId, violations })),
    audit: runs.map(r => {
      const { runId, taskId, repeat, variant, status, reason, evidenceRef, wallSeconds, misjudgments, repeatErrors, leadTokens, delegatedTokens } = r;
      return { runId, taskId, repeat, variant, status, reason, evidenceRef, wallSeconds, misjudgments, repeatErrors, leadTokens, delegatedTokens, tokens: tokens(r) };
    }),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const usage = 'Usage: node eval/judgment/metrics.mjs -- scored-runs.json';
    const [, , option, file] = process.argv;
    if (option === '--help') console.log(usage);
    else {
      check(option === '--' && process.argv.length === 4, usage);
      const info = await stat(file);
      check(info.isFile() && info.size <= 16 * 1024 * 1024, 'expected regular JSON file <=16 MiB');
      const result = collect(JSON.parse(await readFile(file, 'utf8')));
      console.log(JSON.stringify(result, null, 2));
    }
  } catch (error) {
    console.error(`metrics: ${error.message}`);
    process.exitCode = 1;
  }
}
