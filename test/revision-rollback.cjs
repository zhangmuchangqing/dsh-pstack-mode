// Isolated real registry revision test: no profile install and no paid model calls.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { randomUUID } = require('node:crypto');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');
const install = process.env.DSH_INSTALL_DIR;
assert(install && process.versions.electron, 'requires installed Electron Node runtime');
const r = createRequire(path.join(install, 'package.json'));
const pkg = path.resolve(__dirname, '..');
const baseline = process.argv[2];
assert(baseline && path.isAbsolute(baseline), 'provide explicit baseline package directory');
const pack = name => r(`@deepseek-ai/${name}`);
async function declaration(root) {
  const source = await fs.readFile(path.join(root, 'cordis.patch.yml'), 'utf8');
  const doc = r('yaml').parseDocument(source, { customTags: [{ tag: 'tag:yaml.org,2002:js', resolve: expression => ({ expression }) }] });
  assert.deepEqual(doc.errors, []);
  return doc.toJS()[0].insert.find(row => row.id === 'preset-pstack').config;
}
(async () => {
  const { Context } = pack('cordis');
  const { LlmAdapter } = pack('dsh-llm');
  const root = new Context().extend({ baseUrl: pathToFileURL(path.join(install, 'package.json')).href });
  const fibers = []; const handles = []; const declarations = [];
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'pstack-revision-'));
  const mount = async (name, config = {}) => { const m = pack(name); const f = root.plugin(m.default ?? m, config); fibers.push(f); await f; };
  try {
    for (const name of ['cordis-plugin-loader', 'dsh-session-store', 'dsh-session-data-persisted', 'dsh-session-projection', 'dsh-system-prompt', 'dsh-tools', 'dsh-tool-registry-native', 'dsh-fs-local']) await mount(name);
    await mount('dsh-working-directory', { defaultDirectory: temp });
    for (const name of ['dsh-llm', 'dsh-agent']) await mount(name);
    await mount('dsh-session-persistence-jsonl', { root: temp });
    await mount('dsh-session-query-sqlite', { path: ':memory:', openAt: 'never' });
    for (const name of ['dsh-agent-loop', 'dsh-subagent']) await mount(name);
    await mount('dsh-agent-preset-registry', { default: 'pstack' });
    const policy = await import(pathToFileURL(path.join(pkg, 'index.js')));
    const pf = root.plugin(policy, { scopeModule: r.resolve('@deepseek-ai/dsh-scope') }); fibers.push(pf); await pf;
    let modelCalls = 0;
    const fixture = root.plugin({ inject: ['llm'], apply(ctx) {
      ctx.llm.registerAdapter(['revision-fixture'], new class extends LlmAdapter {
        async *stream() { modelCalls++; throw new Error('this test must not run a model'); }
      });
    } }); fibers.push(fixture); await fixture;
    const oldDefinition = await declaration(baseline), newDefinition = await declaration(pkg);
    // Keep the actual persona and original review entry, with one fixture-only marker.
    // Other package tools/UI are tested elsewhere; this does not claim a full profile rollout.
    const select = async (definition, label) => {
      const persona = definition.plugins.find(p => p.id === 'persona');
      const review = definition.plugins.find(p => p.id === 'delegation').config.find(p => p.id === 'tool-pstack-review');
      const dispose = await root.agentPresets.register({ ...definition, name: label, plugins: [{ ...persona, config: { ...persona.config, suffix: `REGISTRY_FIXTURE:${label}` } }, review] });
      declarations.push(dispose);
      return dispose;
    };
    const create = async () => {
      const handle = await root.agents.create({ sessionId: randomUUID(), meta: { cwd: temp, agentPreset: 'pstack' }, agentOptions: { provider: 'revision-fixture', model: 'none' }, signal: new AbortController().signal, setup: async ctx => { await ctx.get('agentPresets').mount(ctx, 'pstack'); } });
      handles.push(handle); return handle.agent;
    };
    const prompt = async agent => JSON.stringify(await agent.ctx.systemPrompt.assemble({ scope: agent }));
    const removeOld = await select(oldDefinition, 'baseline');
    const first = await create();
    assert.match(await prompt(first), /REGISTRY_FIXTURE:baseline/);
    assert(first.ctx.tools.get('pstack_review', first));
    await removeOld(); declarations.splice(declarations.indexOf(removeOld), 1);
    const removeCandidate = await select(newDefinition, 'candidate');
    const second = await create();
    assert.match(await prompt(first), /REGISTRY_FIXTURE:baseline/, 'retained original revision');
    assert.match(await prompt(second), /REGISTRY_FIXTURE:candidate/);
    await removeCandidate(); declarations.splice(declarations.indexOf(removeCandidate), 1);
    await select(oldDefinition, 'rollback');
    const third = await create();
    assert.match(await prompt(third), /REGISTRY_FIXTURE:rollback/);
    assert.match(await prompt(second), /REGISTRY_FIXTURE:candidate/, 'retained candidate until Agent disposal');
    for (const a of [first, second, third]) assert(a.ctx.tools.get('pstack_review', a));
    assert.equal(modelCalls, 0);
    console.log('PASS real registry baseline -> candidate -> rollback; existing Agents retain revisions, new Agents bind selected definition; original review entry preserved; zero model calls');
    console.log('LIMIT: isolated persona/review composition, not a live profile install or cross-process historical implementation retention test.');
  } finally {
    for (const h of handles.reverse()) await h.dispose();
    for (const dispose of declarations.reverse()) await dispose();
    for (const f of fibers.reverse()) await f.dispose();
    await root.fiber.dispose();
    assert.equal(path.dirname(temp), path.resolve(os.tmpdir()));
    await fs.rm(temp, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
