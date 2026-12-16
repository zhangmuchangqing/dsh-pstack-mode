// Real Cordis registry/guard/dispatch; fixture Agents only, no paid model or live profile.
const assert = require('node:assert/strict');
const path = require('node:path');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');
const { report, expected, snapshot } = require('./review-envelope.cjs');
const r = createRequire(path.join(process.env.DSH_INSTALL_DIR, 'package.json'));
const { Context, Service } = r('@deepseek-ai/cordis');
const { ToolsService, defineTool } = r('@deepseek-ai/dsh-tools');
const { createScope, scopeTarget } = r('@deepseek-ai/dsh-scope');
(async () => {
  const root = new Context(); const agents = []; let harness; let reads = 0;
  class Agents extends Service { constructor(ctx) { super(ctx, 'agents'); } list() { return agents; } }
  class Subagents extends Service {
    constructor(ctx) { super(ctx, 'subagents'); }
    registerProvider() { return this.ctx.effect(() => () => {}); }
    async listDescendants(parentId) { return [{ kind: 'child', id: 'child', parentId, depth: 1 }]; }
  }
  class Query extends Service { constructor(ctx) { super(ctx, 'sessionQuery'); } async readSession() { reads++; return snapshot(); } }
  const make = (id, review = false) => {
    const a = { id, session: { header: { id, agentPreset: 'pstack', ...(review ? { origin: 'subagent' } : {}) }, ownEvents: () => review ? [{ type: 'subagent/descriptor', data: { version: 3, mode: 'continuable', provider: 'pstack-review' } }] : [] } };
    const scope = createScope(harness, a); a.ctx = scope.ctx; a.dispose = scope.dispose; agents.push(a); return a;
  };
  let fiber;
  try {
    await root.plugin(r('@deepseek-ai/dsh-session-data-persisted').default);
    await root.plugin(r('@deepseek-ai/dsh-session-projection').default);
    await root.plugin(r('@deepseek-ai/dsh-system-prompt').SystemPrompt);
    await root.plugin(ToolsService); await root.plugin(r('@deepseek-ai/dsh-tool-registry-native'));
    await root.plugin(Agents); await root.plugin(Subagents); await root.plugin(Query);
    await root.plugin({ inject: ['tools', 'systemPrompt', 'agents', 'subagents', 'sessionQuery'], apply(ctx) { harness = ctx; } });
    const plugin = await import(pathToFileURL(path.resolve(__dirname, '../index.js')));
    const parent = make('parent'); const child = make('child', true);
    harness.tools.register(defineTool({ name: 'write', description: 'denied fixture', parameters: {}, output: { schema: { type: 'boolean' }, render: () => [] }, async execute() { throw new Error('should never execute'); } }));
    fiber = root.plugin(plugin, { scopeModule: r.resolve('@deepseek-ai/dsh-scope'), reviewEnvelope: 'enforce' }); await fiber;
    assert(harness.tools.get('structured_output', child));
    assert(!harness.tools.get('pstack_review_status', child));
    assert(harness.tools.get('pstack_review_status', parent));
    const run = async (agent, name, args) => (await harness.tools.execute({ agent, signal: new AbortController().signal, calls: [{ type: 'tool-call', id: 'test', name, arguments: JSON.stringify(args) }] })).results[0].result;
    const malformed = report(); delete malformed.target.revision;
    assert.equal((await run(child, 'structured_output', malformed)).isError, true);
    const falsePass = report(); falsePass.checks[0].execution = 'not_run';
    assert.equal((await run(child, 'structured_output', falsePass)).isError, true);
    assert.equal((await run(child, 'write', {})).isError, true);
    const foreign = await run(parent, 'pstack_review_status', { childId: 'foreign', expected: expected() });
    assert.equal(foreign.isError, true); assert.equal(reads, 0, 'foreign log not read');
    const status = await run(parent, 'pstack_review_status', { childId: 'child', expected: expected() });
    assert.equal(status.isError, false); assert.equal(reads, 1);
    assert.match(JSON.stringify(status), /VERIFIED/);
    // Real valid call includes a concludeTurn hook only in Agent steps. Supply one through a
    // tiny definition execution context to check the body; pipeline tests above cover rejection.
    const definition = harness.tools.get('structured_output', child);
    let concluded = false;
    const value = await definition.execute(report(), { concludeTurn() { concluded = true; } });
    assert(concluded); assert(value.recorded);
    assert.deepEqual(definition.output.presentationMeta(report(), value), { pstackReviewEnvelope: report() });
    const later = make('later', true);
    await root.serial(scopeTarget(later, later), 'agent/created', { agent: later, source: 'test' });
    assert(harness.tools.get('structured_output', later));
    await fiber.dispose(); fiber = undefined;
    assert(!harness.tools.get('pstack_review_status', parent));
    assert(!harness.tools.get('structured_output', later));
    fiber = root.plugin(plugin, { scopeModule: r.resolve('@deepseek-ai/dsh-scope') }); await fiber;
    assert(!harness.tools.get('pstack_review_status', parent), 'default off');
    await fiber.dispose(); fiber = undefined;
    const hostOwned = make('host-schema', true);
    const hostTool = defineTool({ name: 'structured_output', description: 'Host owned schema', parameters: {}, output: { schema: { type: 'boolean' }, render: () => [] }, async execute() { return true; } });
    const unhost = hostOwned.ctx.tools.register(hostTool);
    fiber = root.plugin(plugin, { scopeModule: r.resolve('@deepseek-ai/dsh-scope'), reviewEnvelope: 'shadow' }); await fiber;
    assert.equal(harness.tools.get('structured_output', hostOwned), hostTool, 'existing Host schema not shadowed');
    const shadowed = await run(child, 'structured_output', falsePass);
    assert.equal(shadowed.isError, false, JSON.stringify(shadowed));
    assert.match(JSON.stringify(shadowed), /INCONCLUSIVE/);
    await fiber.dispose(); fiber = undefined;
    assert.equal(harness.tools.get('structured_output', hostOwned), hostTool, 'plugin unload preserves Host-owned tool');
    unhost();
    console.log('PASS real Cordis envelope registration, invalid schema, semantic refusal, guard, owned-log access, lifecycle and default-off');
  } finally {
    await fiber?.dispose(); for (const a of agents.reverse()) await a.dispose(); await root.fiber.dispose();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
