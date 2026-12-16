// Run with the installed Electron executable (ELECTRON_RUN_AS_NODE=1), not PATH Node.
// Only isolated test data is written, under a unique temporary directory.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');

const install = process.env.DSH_INSTALL_DIR;
assert(install && process.versions.electron, 'requires the installed DSH Electron in Node mode');
const r = createRequire(path.join(install, 'package.json'));
const pack = name => r(`@deepseek-ai/${name}`);
const pkg = path.resolve(__dirname, '..');

async function main() {
  const { Context } = pack('cordis');
  const { LlmAdapter } = pack('dsh-llm');
  const config = r('yaml').parseDocument(await fs.readFile(path.join(pkg, 'cordis.patch.yml'), 'utf8'), {
    customTags: [{ tag: 'tag:yaml.org,2002:js', resolve: value => ({ expression: value }) }],
  });
  assert.deepEqual(config.errors, []);
  const preset = config.toJS()[0].insert.find(row => row.id === 'preset-pstack').config;
  const review = preset.plugins.find(row => row.id === 'delegation').config.find(row => row.id === 'tool-pstack-review');
  const persona = preset.plugins.find(row => row.id === 'persona');
  const storage = await fs.mkdtemp(path.resolve(os.tmpdir(), 'dsh-pstack-lifecycle-'));
  const root = new Context().extend({ baseUrl: pathToFileURL(path.join(install, 'package.json')).href });
  const fibers = [];
  const mount = async (plugin, options = {}) => {
    const fiber = root.plugin(plugin, options);
    fibers.push(fiber);
    await fiber;
  };
  const real = (name, options) => mount(pack(name).default ?? pack(name), options);
  const provider = 'pstack-lifecycle-fixture';
  const model = 'echo';
  const requests = [];
    const { report, expected } = require('./review-envelope.cjs');
  const starts = [];
  const ends = new Map();
  const deadline = new AbortController();
  const timeout = setTimeout(() => deadline.abort(new Error('PStack lifecycle exceeded 15 seconds')), 15000);
  const { signal } = deadline;
  const wait = promise => new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
  let deniedBodyCalls = 0;
  const { defineTool } = pack('dsh-tools');
  const fixture = name => defineTool({
    name, description: `isolated ${name} fixture`, parameters: {},
    output: { schema: { type: 'object', additionalProperties: false, properties: {} }, render: () => [] },
    async execute() { deniedBodyCalls++; return {}; },
  });
  let parentHandle;
  try {
    await real('cordis-plugin-loader');
    const nativeRegistry = typeof pack('dsh-tools').ToolsService.prototype.setRoot === 'function';
    if (nativeRegistry) {
      await real('dsh-session-store');
      await real('dsh-session-data-persisted');
    } else {
      await real('dsh-session');
    }
    await real('dsh-session-projection');
    await real('dsh-system-prompt');
    await real('dsh-tools');
    await real(nativeRegistry ? 'dsh-tool-registry-native' : 'dsh-tool-executor-native');
    await real('dsh-fs-local');
    await real('dsh-working-directory', { defaultDirectory: pkg });
    await real('dsh-llm');
    await real('dsh-agent');
    await real('dsh-session-persistence-jsonl', { root: storage });
    await real('dsh-session-query-sqlite', { path: ':memory:', openAt: 'never' });
    await real('dsh-agent-loop');
    await real('dsh-subagent');
    await real('dsh-agent-preset-registry', { default: preset.id });
    const policy = await import(pathToFileURL(path.join(pkg, 'index.js')).href);
    await mount(policy, { scopeModule: r.resolve('@deepseek-ai/dsh-scope'), reviewEnvelope: 'enforce' });
    await mount({ inject: ['llm', 'agents', 'tools'], apply(ctx) {
      // This isolated composition loads the real entry and persona from the project's
      // patch, leaving out unrelated preset features (shell, GUI, external jobs, etc.).
      ctx.llm.registerAdapter([provider], new class extends LlmAdapter {
        async *stream(request) {
          assert.equal(request.provider, provider);
          assert.equal(request.model, model);
          request.signal.throwIfAborted();
          const initiator = ctx.agents.requireInitiator();
          requests.push(initiator);
          if (initiator.session.header.origin === 'subagent') {
            assert.match(JSON.stringify([request.system, request.messages]), /You are the independent verification role/);
            assert(request.tools?.some(tool => tool.name === 'read'), 'review request includes the allowed fixture');
            assert(!request.tools.some(tool => tool.name === review.config.toolName || tool.name === 'write'));
            const unshadow = initiator.ctx.tools.register(fixture('write'));
            try {
              assert(initiator.ctx.tools.get('write', initiator), 'the scoped shadow bypasses inherited visibility filtering');
              const denied = await ctx.tools.execute({ agent: initiator, signal: request.signal, calls: [{
                type: 'tool-call', id: `guard-${requests.length}`, name: 'write', arguments: '{}',
              }] });
              assert.equal(denied.results[0].result.error?.info?.code, 'PSTACK_REVIEW_TOOL_DENIED');
            } finally { unshadow(); }
          }
          const child = initiator.session.header.origin === 'subagent';
          const block = child ? { type: 'tool-call', id: 'envelope-' + requests.length, name: 'structured_output', arguments: JSON.stringify(report()) } : { type: 'text', text: 'fixture completed' };
          yield { type: 'block-start', index: 0, blockType: block.type };
          yield { type: 'block-end', index: 0, block };
          yield { type: 'finish', reason: { kind: child ? 'tool-calls' : 'stop' } };
        }
      });
      ctx.on('agent/created', ({ agent, source }) => {
        if (agent.session.header.origin !== 'subagent') return;
        starts.push({ agent, source });
      });
      ctx.on('subagent/end', event => {
        if (!ends.has(event.id)) ends.set(event.id, { queue: [], listeners: [] });
        const entry = ends.get(event.id);
        const listener = entry.listeners.shift();
        if (listener) listener(event);
        else entry.queue.push(event);
      });
      for (const name of ['read', 'write']) ctx.tools.register(fixture(name));
    } });
    await real('dsh-agent-preset', { ...preset, plugins: [persona, review] });
    const id = randomUUID();
    parentHandle = await root.agents.create({
      sessionId: id, meta: { cwd: pkg, agentPreset: preset.id }, agentOptions: { provider, model }, signal,
      setup: async (ctx) => { await ctx.get('agentPresets').mount(ctx, preset.id); },
    });
    const parent = parentHandle.agent;
    const toolName = review.config.toolName;
    assert(parent.ctx.tools.get(toolName, parent), 'real review tool is visible to the parent');
    const call = await root.tools.execute({ agent: parent, signal, calls: [{
      type: 'tool-call', id: 'lifecycle-create', name: toolName,
      arguments: JSON.stringify({ description: 'isolated lifecycle verification', prompt: 'fixture create marker', name: 'lifecycle', cwd: pkg }),
    }] });
    assert.equal(call.results[0].result.isError, false, JSON.stringify(call.results[0]));
    const childId = await root.subagents.resolveName(parent, 'lifecycle', signal);
    const nextEnd = () => {
      if (!ends.has(childId)) ends.set(childId, { queue: [], listeners: [] });
      const entry = ends.get(childId);
      const previous = entry.queue.shift();
      return previous ? Promise.resolve(previous) : wait(new Promise(resolve => entry.listeners.push(resolve)));
    };
    const first = await nextEnd();
    assert.equal(first.stopReason, 'completed');
    assert.equal(root.agents.get(childId), undefined, 'the live child has been removed');
    await root.subagents.sendMessage(parent, childId, [{ type: 'text', text: 'fixture resume marker' }], { signal });
    const second = await nextEnd();
    assert.equal(second.stopReason, 'completed');
    assert.equal(root.agents.get(childId), undefined);
    assert.deepEqual(starts.map(({ source }) => source), ['startup', 'resume']);
    assert.notEqual(starts[0].agent, starts[1].agent);
    assert.notEqual(starts[0].agent.session, starts[1].agent.session);
    assert.deepEqual(requests.filter(agent => agent.id === childId), starts.map(({ agent }) => agent));
    assert.equal(deniedBodyCalls, 0, 'neither scoped write fixture was dispatched');
    const observed = await root.sessionQuery.observeSession(childId, { signal });
    try {
      assert.equal(observed.header.agentPreset, preset.id);
      assert.equal(observed.header.parentSession, id);
      assert.equal(observed.header.origin, 'subagent');
      assert.equal(observed.inheritedEventCount, 0);
      const descriptors = observed.events.filter(event => event.type === 'subagent/descriptor');
      assert.equal(descriptors.length, 1);
      // DSH 0.3 stores the child's initial model separately, before the first input.
      assert.deepEqual(descriptors[0].data, {
        version: 3, mode: 'continuable', provider: review.config.provider, label: 'isolated lifecycle verification',
        ...(!nativeRegistry && { agentProvider: provider, agentModel: model }),
      });
      if (nativeRegistry) {
        const choices = observed.events.filter(event => event.type === 'model/selection');
        assert.equal(choices.length, 1);
        assert.deepEqual(choices[0].data, { provider, model });
        assert.equal(choices[0].seq, descriptors[0].seq + 1);
        assert(choices[0].seq < observed.events.find(event => event.type === 'user/message').seq);
      }
      assert.match(JSON.stringify(observed.events), /fixture create marker/);
      assert.match(JSON.stringify(observed.events), /fixture resume marker/);
    } finally { observed[Symbol.dispose](); }
    const { reviewFromSnapshot } = await import(pathToFileURL(path.join(pkg, 'review-envelope.js')).href);
    const captured = await root.sessionQuery.readSession(childId);
    const assessed = reviewFromSnapshot(captured, id, childId, expected());
    assert.equal(assessed.status, 'VERIFIED', JSON.stringify(assessed));
    assert.equal(assessed.identity.model.provider, provider);
    assert.equal(assessed.identity.model.model, model);
    console.log(`PASS real ${toolName}: created ${childId}, disposed, cold-resumed, and completed using isolated JSONL and fake model`);
  } finally {
    clearTimeout(timeout);
    try { await parentHandle?.dispose(); }
    finally {
      try {
        for (const fiber of fibers.reverse()) await fiber.dispose();
        await root.fiber.dispose();
      } finally {
        assert.equal(path.dirname(storage), path.resolve(os.tmpdir()));
        assert(path.basename(storage).startsWith('dsh-pstack-lifecycle-'));
        await fs.rm(storage, { recursive: true, force: true });
      }
    }
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
