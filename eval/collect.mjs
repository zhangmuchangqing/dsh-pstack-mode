// Explicit user-supplied JSON only. No Host/session discovery, subprocesses or network.
import { readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const tokenFields = ['uncachedInput', 'cacheReadInput', 'cacheWriteInput', 'output'];
const statuses = ['passed', 'failed', 'inconclusive', 'interrupted', 'api_error', 'not_run'];
const fail = message => { throw new Error(message); };
const object = (value, label) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${label}: expected object`);
};
const text = (value, label) => {
  if (typeof value !== 'string' || !value.trim() || value.length > 2000) fail(`${label}: expected nonempty string <=2000 chars`);
};
const numeric = (value, label, nullable = false, integer = false) => {
  if (nullable && value === null) return;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || (integer && !Number.isSafeInteger(value))) fail(`${label}: expected nonnegative ${integer ? 'safe integer' : 'finite number'}${nullable ? ' or null' : ''}`);
};
const refs = (value, label) => {
  if (!Array.isArray(value) || !value.length) fail(`${label}: expected evidence references`);
  value.forEach((v, i) => text(v, `${label}[${i}]`));
};
const oneOf = (value, values, label) => {
  if (!values.includes(value)) fail(`${label}: expected ${values.join('|')}`);
};

export function validateRun(run) {
  object(run, 'run');
  if (run.schemaVersion !== 1) fail('schemaVersion: expected 1');
  oneOf(run.dataKind, ['model-run', 'synthetic'], 'dataKind');
  for (const field of ['runId', 'variant', 'snapshot', 'fixtureHash', 'scorerRevision', 'environment', 'model', 'reasoningEffort', 'pairId']) text(run[field], field);
  oneOf(run.split, ['diagnostic', 'heldout'], 'split');
  if (!(run.split === 'diagnostic' ? /^D0[1-8]$/ : /^H(?:0[1-9]|1[0-9]|2[0-4])$/).test(run.taskId)) fail('taskId: unknown task for split');
  numeric(run.repeat, 'repeat', false, true);
  if (run.repeat < 1) fail('repeat: must start at 1');
  oneOf(run.status, statuses, 'status');
  if (run.inventoryComplete !== true) fail('inventoryComplete must explicitly attest all Lead/Worker/Verifier/compactor/failed Agent costs are included');
  refs(run.inventoryEvidenceRefs, 'inventoryEvidenceRefs');
  refs(run.evidenceRefs, 'evidenceRefs');
  if (typeof run.qualityAccepted !== 'boolean') fail('qualityAccepted: expected boolean');
  numeric(run.acceptedWork, 'acceptedWork');
  if ((run.status !== 'passed' || !run.qualityAccepted) && run.acceptedWork !== 0) fail('unaccepted/unsuccessful run must contribute zero acceptedWork');
  if (run.qualityAccepted && run.status !== 'passed') fail('only passed status can have qualityAccepted=true');
  numeric(run.wallSeconds, 'wallSeconds', true);
  numeric(run.activeSeconds, 'activeSeconds', true);
  numeric(run.humanInterventions, 'humanInterventions', true, true);
  numeric(run.humanSeconds, 'humanSeconds', true);
  text(run.currency, 'currency');
  if (!/^[A-Z]{3}$/.test(run.currency)) fail('currency: use one ISO-style three-letter currency, no currency conversion performed');
  if (!Array.isArray(run.agents) || !run.agents.length) fail('agents: expected nonempty complete inventory (including denied/not_run attempts)');
  const ids = new Set();
  for (const [i, agent] of run.agents.entries()) {
    const label = `agents[${i}]`;
    object(agent, label);
    for (const field of ['agentId', 'role', 'model', 'reasoningEffort']) text(agent[field], `${label}.${field}`);
    if (ids.has(agent.agentId)) fail(`${label}: duplicate agentId`);
    ids.add(agent.agentId);
    oneOf(agent.status, statuses, `${label}.status`);
    oneOf(agent.usageSource, ['provider', 'durable', 'estimate', 'unknown'], `${label}.usageSource`);
    refs(agent.usageEvidenceRefs, `${label}.usageEvidenceRefs`);
    numeric(agent.requests, `${label}.requests`, true, true);
    numeric(agent.retries, `${label}.retries`, true, true);
    if (agent.requests !== null && agent.retries !== null && agent.retries > agent.requests) fail(`${label}: retries cannot exceed requests`);
    object(agent.tokens, `${label}.tokens`);
    for (const key of tokenFields) numeric(agent.tokens[key], `${label}.tokens.${key}`, true, true);
    numeric(agent.billedCost, `${label}.billedCost`, true);
    if (agent.billedCost !== null && !['provider', 'durable'].includes(agent.usageSource)) fail(`${label}: billedCost requires provider/durable source (still externally supplied, not authenticated)`);
    if (agent.ratesPerMillion !== null) {
      object(agent.ratesPerMillion, `${label}.ratesPerMillion`);
      for (const key of tokenFields) numeric(agent.ratesPerMillion[key], `${label}.ratesPerMillion.${key}`);
      refs(agent.priceEvidenceRefs, `${label}.priceEvidenceRefs`);
    }
  }
  return run;
}

function agentCost(agent) {
  if (agent.billedCost !== null) return { value: agent.billedCost, basis: 'supplied-billed' };
  if (agent.ratesPerMillion !== null && tokenFields.every(key => agent.tokens[key] !== null) && agent.usageSource !== 'unknown') {
    return { value: tokenFields.reduce((sum, key) => sum + agent.tokens[key] * agent.ratesPerMillion[key] / 1e6, 0), basis: 'rate-estimate' };
  }
  return { value: null, basis: 'missing' };
}

function metric(values) {
  const known = values.filter(value => value !== null);
  const sum = known.reduce((total, value) => total + value, 0);
  if (!Number.isFinite(sum)) fail('aggregate overflow');
  return { total: known.length === values.length ? sum : null, knownSubtotal: sum, missing: values.length - known.length };
}

function summarize(runs) {
  const agents = runs.flatMap(run => run.agents);
  const costs = agents.map(agentCost);
  const cost = metric(costs.map(row => row.value));
  const tokens = Object.fromEntries(tokenFields.map(key => [key, metric(agents.map(agent => agent.tokens[key]))]));
  const acceptedWork = runs.reduce((sum, run) => sum + run.acceptedWork, 0);
  if (!Number.isFinite(acceptedWork)) fail('acceptedWork overflow');
  const nonPassing = agents.filter(agent => agent.status !== 'passed');
  return {
    runCount: runs.length,
    statuses: Object.fromEntries(statuses.map(status => [status, runs.filter(run => run.status === status).length])),
    qualityAcceptedRuns: runs.filter(run => run.qualityAccepted).length,
    acceptedWork,
    agentCount: agents.length,
    nonPassingAgentCount: nonPassing.length,
    cost,
    nonPassingAgentCost: metric(nonPassing.map(agent => agentCost(agent).value)),
    costBasis: Object.fromEntries(['supplied-billed', 'rate-estimate', 'missing'].map(basis => [basis, costs.filter(row => row.basis === basis).length])),
    usageSources: Object.fromEntries(['provider', 'durable', 'estimate', 'unknown'].map(source => [source, agents.filter(agent => agent.usageSource === source).length])),
    tokens,
    requests: metric(agents.map(agent => agent.requests)),
    retries: metric(agents.map(agent => agent.retries)),
    wallSeconds: metric(runs.map(run => run.wallSeconds)),
    activeSeconds: metric(runs.map(run => run.activeSeconds)),
    humanInterventions: metric(runs.map(run => run.humanInterventions)),
    humanSeconds: metric(runs.map(run => run.humanSeconds)),
    acceptedWorkPerCurrency: cost.total !== null && cost.total > 0 ? acceptedWork / cost.total : null,
  };
}

export function collect(runs) {
  if (!Array.isArray(runs) || !runs.length) fail('provide at least one explicit task-run JSON');
  runs.forEach(validateRun);
  const runIds = new Set();
  const cells = new Set();
  for (const run of runs) {
    if (runIds.has(run.runId)) fail(`duplicate runId: ${run.runId}`);
    runIds.add(run.runId);
    const cell = JSON.stringify([run.variant, run.taskId, run.repeat, run.pairId]);
    if (cells.has(cell)) fail('duplicate variant/task/repeat/pairId cell');
    cells.add(cell);
  }
  for (const field of ['dataKind', 'currency', 'split']) {
    if (new Set(runs.map(run => run[field])).size !== 1) fail(`do not mix ${field} values in a collection`);
  }
  const pairGroups = new Map();
  for (const run of runs) {
    const key = JSON.stringify([run.taskId, run.repeat, run.pairId]);
    const group = pairGroups.get(key) ?? [];
    group.push(run);
    pairGroups.set(key, group);
  }
  const pairingGaps = [];
  for (const [key, group] of pairGroups) {
    if (group.length !== 2) pairingGaps.push(`${key}: expected exactly two variants for paired comparison`);
    for (const field of ['snapshot', 'fixtureHash', 'scorerRevision', 'environment', 'model', 'reasoningEffort']) {
      if (new Set(group.map(run => run[field])).size !== 1) pairingGaps.push(`${key}: mismatched ${field}`);
    }
  }
  return {
    schemaVersion: 1,
    dataKind: runs[0].dataKind,
    split: runs[0].split,
    currency: runs[0].currency,
    provenance: 'Supplied JSON only; collector does not authenticate evidence, task execution, model identity, completeness of inventory, scorer decisions or heldout isolation.',
    conclusion: runs[0].dataKind === 'synthetic' ? 'SYNTHETIC: collector plumbing only; no model-quality or savings claim.' : 'DESCRIPTIVE ONLY: externally supplied run records; no statistical quality, non-regression or savings conclusion.',
    pairingGaps,
    totals: summarize(runs),
    byVariant: Object.fromEntries([...new Set(runs.map(run => run.variant))].map(variant => [variant, summarize(runs.filter(run => run.variant === variant))])),
    runIds: [...runIds],
  };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') {
    process.stdout.write('Usage: node eval/collect.mjs -- <explicit-task-run.json> [more.json ...]\nReads only named regular JSON files (max 16 MiB each), writes descriptive JSON to stdout. No discovery, model execution or evidence-ref reads.\n');
    return;
  }
  if (args[0] !== '--' || args.length < 2) fail('explicit inputs required; use --help');
  const files = args.slice(1);
  const inputs = [];
  const runs = [];
  for (const file of files) {
    const absolute = resolve(file);
    const info = await stat(absolute);
    if (!info.isFile() || info.size > 16 * 1024 * 1024) fail('input must be a regular JSON file <=16 MiB');
    const bytes = await readFile(absolute);
    if (bytes.length > 16 * 1024 * 1024) fail('input grew beyond 16 MiB');
    const value = JSON.parse(bytes.toString('utf8'));
    // One JSON object per task run; arrays and arbitrary session dumps are rejected.
    validateRun(value);
    runs.push(value);
    inputs.push({ path: absolute, sha256: createHash('sha256').update(bytes).digest('hex') });
  }
  const result = collect(runs);
  process.stdout.write(`${JSON.stringify({ ...result, inputs }, null, 2)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => { process.stderr.write(`collect: ${error.message}\n`); process.exitCode = 1; });
}
