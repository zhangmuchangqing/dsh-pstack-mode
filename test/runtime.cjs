// Run with the installed Electron runtime (ELECTRON_RUN_AS_NODE=1).
// Uses real Cordis scopes, tool lookup, native dispatch and guards, not a mock registry.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');
const r = createRequire(path.join(process.env.DSH_INSTALL_DIR, 'package.json'));
const { Context, Service } = r('@deepseek-ai/cordis');
const { SystemPrompt } = r('@deepseek-ai/dsh-system-prompt');
const { ToolsService, defineTool } = r('@deepseek-ai/dsh-tools');
const executor = r('@deepseek-ai/dsh-tool-executor-native');
const { createScope, scopeTarget } = r('@deepseek-ai/dsh-scope');
const pkg = path.resolve(__dirname, '..');
let passed = 0;
function check(name, assertion) { assertion(); passed++; console.log(`PASS ${name}`); }
(async () => {
  const installDir = process.env.DSH_INSTALL_DIR;
  let policy;
  try {
    delete process.env.DSH_INSTALL_DIR;
    policy = await import(pathToFileURL(path.join(pkg, 'index.js')).href);
  } finally {
    process.env.DSH_INSTALL_DIR = installDir;
  }
  check('Host plugin imports without shell environment variables', () => assert.equal(typeof policy.apply, 'function'));
  const rules = await import(pathToFileURL(path.join(pkg, 'policy.js')).href);
  const root = new Context();
  const agents = [];
  class Agents extends Service { constructor(ctx) { super(ctx, 'agents'); } list() { return agents; } }
  class Backends extends Service {
    constructor(ctx) { super(ctx, 'subagents'); this.providers = new Map(); }
    registerProvider(provider) {
      if (this.providers.has(provider.name)) throw new Error('duplicate provider');
      return this.ctx.effect(() => {
        this.providers.set(provider.name, provider);
        return () => this.providers.delete(provider.name);
      });
    }
  }
  await root.plugin(SystemPrompt);
  await root.plugin(ToolsService);
  await root.plugin(executor);
  await root.plugin(Agents);
  await root.plugin(Backends);
  let harness;
  await root.plugin({ inject: ['tools', 'systemPrompt', 'agents', 'subagents'], apply(ctx) { harness = ctx; } });
  let bodies = 0;
  const register = (ctx, name) => ctx.tools.register(defineTool({
    name, description: name, parameters: {},
    output: { schema: { type: 'object', additionalProperties: false, properties: { ok: { type: 'boolean', required: true } } }, render: () => [{ type: 'text', text: 'executed' }] },
    async execute() { bodies++; return { ok: true }; },
  }));
  for (const name of ['read', 'pwsh', 'write', 'edit', 'apply_patch', 'subagent', 'pstack_review', 'plugin_manager', 'create_goal']) register(harness, name);
  const descriptor = provider => ({ type: 'subagent/descriptor', seq: 1, data: { version: 3, mode: 'continuable', provider, label: 'fixture' } });
  const makeAgent = (id, provider, options = {}) => {
    const events = provider ? [descriptor(provider)] : [];
    const agent = { id, session: { header: { origin: provider ? 'subagent' : undefined }, ownEvents: () => events } };
    const scope = createScope(harness, agent, options);
    agent.ctx = scope.ctx; agent.dispose = scope.dispose;
    agents.push(agent); return agent;
  };
  const review = makeAgent('review-resident', rules.REVIEW_PROVIDER);
  register(review.ctx, 'browser_tabs');
  const normal = makeAgent('implementation', 'spawn');
  const main = makeAgent('main');
  const policyConfig = { scopeModule: r.resolve('@deepseek-ai/dsh-scope') };
  const fiber = root.plugin(policy, policyConfig);
  await fiber;
  check('provider is published with policy', () => assert(harness.subagents.providers.has('pstack-review')));
  check('fresh independent backend has no inherited conversation', () => assert.equal(harness.subagents.providers.get('pstack-review').inheritsParentContext, false));
  check('normal worker retains write', () => assert(harness.tools.get('write', normal)));
  check('main retains write', () => assert(harness.tools.get('write', main)));
  for (const name of ['write', 'edit', 'apply_patch', 'subagent', 'pstack_review', 'plugin_manager', 'create_goal']) {
    check(`review hides ${name}`, () => assert.equal(harness.tools.get(name, review), undefined));
  }
  check('own-scope allowed capability does not break restriction setup', () => assert(harness.tools.get('browser_tabs', review)));
  check('review retains read', () => assert(harness.tools.get('read', review)));
  check('review retains permission-governed shell', () => assert(harness.tools.get('pwsh', review)));
  const run = async (agent, name) => {
    const result = await harness.tools.execute({ agent, calls: [{ type: 'tool-call', id: `call-${passed}`, name, arguments: '{}' }], signal: new AbortController().signal });
    return result.results[0].result;
  };
  const allowed = await run(review, 'read');
  check('native dispatch permits review read', () => assert.equal(allowed.isError, false));
  // Structured children receive their result tool on their own scope during setup.
  // The provider advertises outputSchema, so its guard must let that tool finish.
  register(review.ctx, 'structured_output');
  check('review exposes child-owned structured result tool', () => assert(harness.tools.get('structured_output', review)));
  const beforeStructured = bodies;
  const structured = await run(review, 'structured_output');
  check('native dispatch permits structured result capture', () => { assert.equal(structured.isError, false); assert.equal(bodies, beforeStructured + 1); });
  const beforeDenied = bodies;
  const denied = await run(review, 'write');
  check('hidden write cannot execute', () => { assert.equal(denied.isError, true); assert.equal(bodies, beforeDenied); });
  // A nearer scoped registration is exempt from restrict(); guard must still deny.
  register(review.ctx, 'write');
  const scopedWrite = await run(review, 'write');
  check('guard blocks own-scope write shadow', () => { assert.equal(scopedWrite.isError, true); assert.equal(bodies, beforeDenied); });
  register(review.ctx, 'unknown_mutator');
  const unknown = await run(review, 'unknown_mutator');
  check('guard defaults to deny for new own-scope capabilities', () => { assert.equal(unknown.isError, true); assert.equal(bodies, beforeDenied); });
  const newReview = makeAgent('review-created', rules.REVIEW_PROVIDER);
  await root.serial(scopeTarget(newReview, newReview), 'agent/created', { agent: newReview, source: 'test' });
  check('created listener installs restriction before dispatch', () => assert.equal(harness.tools.get('edit', newReview), undefined));
  const resumed = makeAgent('review-restored', rules.REVIEW_PROVIDER);
  await root.serial(scopeTarget(resumed, resumed), 'agent/created', { agent: resumed, source: 'test' });
  check('restored durable role reattaches', () => assert.equal(harness.tools.get('subagent', resumed), undefined));
  const prompt = await harness.systemPrompt.assemble({ scope: review });
  check('verification role prompt is scoped', () => assert(prompt.sections.some(s => s.name === 'pstack:verification-role')));
  const otherPrompt = await harness.systemPrompt.assemble({ scope: normal });
  check('implementation prompt is unaffected', () => assert(!otherPrompt.sections.some(s => s.name === 'pstack:verification-role')));
  check('ordinary root prompt cannot forge role', () => assert.equal(rules.isReviewSession({ header: {}, ownEvents: () => [descriptor(rules.REVIEW_PROVIDER)] }), false));
  check('later descriptor cannot erase review identity', () => assert.equal(rules.isReviewSession({header:{origin:'subagent'},ownEvents:()=>[descriptor(rules.REVIEW_PROVIDER),descriptor('spawn')]}),true));
  check('unsupported review descriptor fails closed', () => assert.throws(() => rules.isReviewSession({ header: { origin: 'subagent' }, ownEvents: () => [{ ...descriptor(rules.REVIEW_PROVIDER), data: { ...descriptor(rules.REVIEW_PROVIDER).data, version: 999 } }] })));
  await fiber.dispose();
  check('unload withdraws backend admission', () => assert(!harness.subagents.providers.has('pstack-review')));
  // Dispose the own-scope write fixture so inherited tool lookup can be tested.
  check('unload removes inherited restrictions', () => assert(harness.tools.get('edit', newReview)));
  const reloaded = root.plugin(policy, policyConfig); await reloaded;
  check('reload restricts resident reviewers again', () => assert.equal(harness.tools.get('edit', newReview), undefined));
  await resumed.dispose(); await newReview.dispose(); await review.dispose(); await normal.dispose(); await main.dispose();
  await reloaded.dispose(); await root.fiber.dispose();
  const yaml = r('yaml');
  const text = fs.readFileSync(path.join(pkg, 'cordis.patch.yml'), 'utf8');
  const doc = yaml.parseDocument(text, { customTags: [{ tag: 'tag:yaml.org,2002:js', resolve: value => ({ __jsExpr: value }) }] });
  check('patch parses without errors', () => assert.deepEqual(doc.errors, []));
  const rows = doc.toJS()[0].insert;
  check('only pstack preset remains', () => assert.deepEqual(rows.filter(row => row.name === '@deepseek-ai/dsh-agent-preset').map(row => row.config.id), ['pstack']));
  const config = rows.find(row => row.id === 'preset-pstack').config;
  const delegation = config.plugins.find(row => row.id === 'delegation').config;
  const toolConfig = delegation.find(row => row.id === 'tool-pstack-review').config;
  check('review uses same preset and internal backend', () => assert.deepEqual(toolConfig, { provider: 'pstack-review', toolName: 'pstack_review', agentPreset: 'pstack' }));
  check('review tool accepts current installed schema', () => r('@deepseek-ai/dsh-tool-subagent').Config(toolConfig));
  check('old verifier tool and preset are absent from active patch', () => assert(!/pstack_verify|pstack-verifier/.test(text)));
  check('preset description names the merged workflow', () => assert(['需求澄清', '实现', '审查', '验证'].every(word => config.description.includes(word))));
  const verification = fs.readFileSync(path.join(pkg, 'skills/pstack-runbook/references/verification.md'), 'utf8');
  check('release keeps separate baseline and target gates', () => { assert(verification.includes('发布或用户明确要求前后对比时，必须分别检查')); assert(verification.includes('将基线检查单独标为 `INCONCLUSIVE`')); });
  const manifest = JSON.parse(fs.readFileSync(path.join(pkg, 'package.json'), 'utf8'));
  check('runtime exports exist', () => { assert(fs.existsSync(path.join(pkg, manifest.exports['.']))); assert(manifest.files.includes('policy.js')); });
  console.log(`\n${passed} integration checks passed; real installed DSH runtime ${r('@deepseek-ai/dsh/package.json').version}`);
})().catch(error => { console.error(error); process.exitCode = 1; });
