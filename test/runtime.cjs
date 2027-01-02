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
// DSH 0.3 selects a native root registry. 0.2 uses the standalone executor.
const nativeTools = typeof ToolsService.prototype.setRoot === 'function'
  ? r('@deepseek-ai/dsh-tool-registry-native')
  : r('@deepseek-ai/dsh-tool-executor-native');
const { createScope, scopeTarget } = r('@deepseek-ai/dsh-scope');
const pkg = path.resolve(__dirname, '..');
let passed = 0;
function check(name, assertion) { assertion(); passed++; console.log(`PASS ${name}`); }
(async () => {
  const hadInstallDir = Object.prototype.hasOwnProperty.call(process.env, 'DSH_INSTALL_DIR');
  const installDir = process.env.DSH_INSTALL_DIR;
  let policy;
  try {
    delete process.env.DSH_INSTALL_DIR;
    policy = await import(pathToFileURL(path.join(pkg, 'index.js')).href);
  } finally {
    if (hadInstallDir) process.env.DSH_INSTALL_DIR = installDir;
    else delete process.env.DSH_INSTALL_DIR;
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
  if (SystemPrompt.inject?.includes('sessionProjections')) {
    await root.plugin(r('@deepseek-ai/dsh-session-data-persisted').default);
    await root.plugin(r('@deepseek-ai/dsh-session-projection').default);
  }
  await root.plugin(SystemPrompt);
  await root.plugin(ToolsService);
  await root.plugin(nativeTools);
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
  for (const name of ['read', 'pwsh', 'write', 'edit', 'apply_patch', 'win_bash', 'subagent', 'pstack_review', 'plugin_manager', 'create_goal', 'cordis_inspect', 'schedule_list', 'schedule_view', 'document_render', 'document_convert', 'document_recalculate', 'exit_plan_mode']) register(harness, name);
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
  check('review does not receive persistent profile shell', () => assert.equal(harness.tools.get('win_bash', review), undefined));
  check('review retains read-only Cordis inspection', () => assert(harness.tools.get('cordis_inspect', review)));
  // bash/pwsh stay allowed for the existing one-shot shell contract. The
  // persistent packages are omitted from the preset because this name-only
  // guard cannot distinguish their same-name registrations.
  for (const name of ['win_bash', 'schedule_list', 'schedule_view', 'document_render', 'document_convert', 'document_recalculate', 'exit_plan_mode']) {
    check(`review hides ${name}`, () => assert.equal(harness.tools.get(name, review), undefined));
  }
  const disposeLateAllowed = register(harness, 'read_image');
  check('later allowed global capability becomes visible', () => assert(harness.tools.get('read_image', review)));
  const disposeLateMutator = register(harness, 'late_mutator');
  check('later unknown global capability stays hidden', () => {
    assert.equal(harness.tools.get('late_mutator', review), undefined);
    assert(harness.tools.get('late_mutator', normal));
  });
  disposeLateAllowed();
  check('disposed late capability leaves the restriction', () => assert.equal(harness.tools.get('read_image', review), undefined));
  disposeLateMutator();
  const originalRestrict = harness.tools.restrict;
  const restrictionFailure = new Error('restriction failure fixture');
  let failNextRestriction = true;
  harness.tools.restrict = function (filter) {
    if (failNextRestriction) {
      failNextRestriction = false;
      throw restrictionFailure;
    }
    return originalRestrict.call(this, filter);
  };
  try {
    assert.throws(() => register(harness, 'glob'), error =>
      error === restrictionFailure || (error instanceof AggregateError &&
        error.errors.length === 1 && error.errors[0] === restrictionFailure));
  } finally {
    harness.tools.restrict = originalRestrict;
  }
  check('failed restriction replacement cannot expose denied tools', () => {
    assert.equal(harness.tools.get('edit', review), undefined);
    assert(harness.tools.get('read', review));
  });
  const run = async (agent, name) => {
    const result = await harness.tools.execute({ agent, calls: [{ type: 'tool-call', id: `call-${passed}`, name, arguments: '{}' }], signal: new AbortController().signal });
    return result.results[0].result;
  };
  for (const name of ['win_bash', 'schedule_list', 'schedule_view', 'document_render', 'document_convert', 'document_recalculate', 'exit_plan_mode']) {
    const dispose = register(review.ctx, name);
    try {
      const deniedOwnScope = await run(review, name);
      check(`review guard denies own-scope ${name}`, () => assert.equal(deniedOwnScope.isError, true));
    } finally {
      dispose();
    }
  }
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
  const disposeScopedWrite = register(review.ctx, 'write');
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
  check('first ordinary descriptor remains authoritative', () => assert.equal(rules.isReviewSession({header:{origin:'subagent'},ownEvents:()=>[descriptor('spawn'),descriptor(rules.REVIEW_PROVIDER)]}),false));
  check('unsupported review descriptor fails closed', () => assert.throws(() => rules.isReviewSession({ header: { origin: 'subagent' }, ownEvents: () => [{ ...descriptor(rules.REVIEW_PROVIDER), data: { ...descriptor(rules.REVIEW_PROVIDER).data, version: 999 } }] })));
  const failedReview = makeAgent('review-attach-failure', rules.REVIEW_PROVIDER);
  // Duplicate section names no longer guarantee a failure on DSH 0.3.
  // Fail at the same registration point, after the guard and restriction are installed.
  const promptService = failedReview.ctx.systemPrompt;
  const originalSection = promptService.section;
  const sectionFailure = new Error('verification section registration failed');
  promptService.section = function (section) {
    if (section.name === 'pstack:verification-role') throw sectionFailure;
    return originalSection.call(this, section);
  };
  try {
    await assert.rejects(root.serial(scopeTarget(failedReview, failedReview), 'agent/created', { agent: failedReview, source: 'test' }), error => error === sectionFailure);
  } finally {
    promptService.section = originalSection;
  }
  check('failed attach rolls back inherited restriction', () => assert(harness.tools.get('edit', failedReview)));
  const beforeFailedWrite = bodies;
  const failedWrite = await run(failedReview, 'write');
  check('failed attach rolls back guard', () => {
    assert.equal(failedWrite.isError, false);
    assert.equal(bodies, beforeFailedWrite + 1);
  });
  await root.serial(scopeTarget(failedReview, failedReview), 'agent/created', { agent: failedReview, source: 'test' });
  check('attach succeeds after the failure cause is removed', () => assert.equal(harness.tools.get('edit', failedReview), undefined));
  await fiber.dispose();
  check('unload withdraws backend admission', () => assert(!harness.subagents.providers.has('pstack-review')));
  const beforeUnloadedWrite = bodies;
  const unloadedWrite = await run(review, 'write');
  check('unload removes own-scope guards', () => {
    assert.equal(unloadedWrite.isError, false);
    assert.equal(bodies, beforeUnloadedWrite + 1);
  });
  // Dispose the own-scope write fixture so inherited tool lookup can be tested.
  disposeScopedWrite();
  check('unload removes inherited restrictions', () => assert(harness.tools.get('edit', newReview)));
  const reloaded = root.plugin(policy, policyConfig); await reloaded;
  check('reload restricts resident reviewers again', () => assert.equal(harness.tools.get('edit', newReview), undefined));
  await failedReview.dispose(); await resumed.dispose(); await newReview.dispose(); await review.dispose(); await normal.dispose(); await main.dispose();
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
  check('preset displays the new name without changing identity', () => {
    assert.equal(config.name, 'psatck编程模式');
    assert(['UI', '实现', '审查', '验证'].every(word => config.description.includes(word)));
  });
  const persona = config.plugins.find(row => row.id === 'persona').config.prefix;
  const runbook = fs.readFileSync(path.join(pkg, 'skills/pstack-runbook/SKILL.md'), 'utf8');
  check('resident UI guidance preserves direction, scope and real validation', () => {
    assert.match(persona, /explicit user direction.*project design and brand rules.*product goals.*generic taste/);
    assert.match(persona, /Never default to templates.*minimalism.*Honor justified expressive styles/);
    assert.match(persona, /local fixes local and audits read-only.*interactions, narrow layouts.*not screenshots alone/);
    assert(!persona.includes('minimal-ui-decider/'), 'keep offline detail out of the persona');
  });
  check('preset and runbook document opt-in UI routing', () => {
    assert.match(persona, /load pstack-ui only when the task needs UI design judgment/i);
    assert.match(runbook, /纯后端、CLI、库任务不加载该技能/);
    assert.match(runbook, /仅方案与只读审计不写项目文件/);
  });
  const skillHost = new Context();
  try {
    await skillHost.plugin(r('@deepseek-ai/dsh-skill').default);
    await skillHost.plugin(r('@deepseek-ai/dsh-skill-filesystem'), {
      includeDefaultRoots: false,
      customSkillDirs: [path.join(pkg, 'skills')],
      watch: false,
    });
    const options = { cwd: pkg };
    const expectedSkills = ['pstack-blast-radius', 'pstack-correct', 'pstack-judgment', 'pstack-project', 'pstack-reflect', 'pstack-runbook', 'pstack-trail', 'pstack-ui'];
    const catalog = await skillHost.skills.list(options);
    check('isolated DSH catalog exposes all eight PStack skills and no vendor entry', () => {
      assert.deepEqual(catalog.map(entry => entry.name).sort(), expectedSkills);
    });
    const loaded = new Map();
    for (const name of expectedSkills) {
      const skill = await skillHost.skills.get(name, options);
      check(`real DSH registry loads ${name} from the bundle`, () => {
        assert.equal(skill?.name, name);
        assert(skill.invocation.modelInvocable);
        assert.equal(skill.resourceBase?.kind, 'directory');
        assert.equal(path.resolve(skill.resourceBase.path), path.join(pkg, 'skills', name));
        assert(skill.content.trim());
      });
      loaded.set(name, skill);
    }
    check('judgment is discoverable on demand, with local records and blind-test resources', () => {
      const judgment = loaded.get('pstack-judgment');
      assert(judgment.invocation.userInvocable);
      assert.match(loaded.get('pstack-runbook').content, /按需调用 `pstack-judgment`/);
      assert.match(judgment.content, /DECISION NEEDED/);
      for (const file of ['references/records.md', 'references/blind.md']) {
        assert(judgment.content.includes(`](${file})`));
        assert(fs.readFileSync(path.join(judgment.resourceBase.path, file), 'utf8').trim());
      }
    });
    check('loaded runbook routes npm plugins to the bundled release workflow', () => {
      const book = loaded.get('pstack-runbook');
      assert.match(book.content, /\]\(references\/npm-release\.md\)/);
      const readResource = relative => fs.readFileSync(path.join(book.resourceBase.path, relative), 'utf8');
      const guide = readResource('references/npm-release.md');
      for (const resource of ['npm-release/setup.mjs', 'npm-release/publish.yml.tpl']) {
        assert(guide.includes(`](../${resource})`), resource);
        assert(readResource(resource).trim(), resource);
      }
    });
    const ui = loaded.get('pstack-ui');
    const vendorRoot = path.join(pkg, 'vendor/minimal-ui-decider');
    check('UI resource base resolves the offline policy before vendor recommendations', () => {
      assert.match(ui.content, /先读 \[离线裁决表\]\(offline.md\)/);
      const base = ui.resourceBase.path;
      const policy = fs.readFileSync(path.join(base, 'offline.md'), 'utf8');
      for (const file of ['anti-slop.md', 'checklist.md']) {
        const relative = `../../vendor/minimal-ui-decider/references/${file}`;
        assert(policy.includes(`](${relative})`));
        assert(fs.statSync(path.resolve(base, relative)).isFile());
      }
      assert.match(policy, /不可豁免的是后果，不是造型/);
    });
    check('UI skill supports explicit invocation and documents four modes', () => {
      assert(ui.invocation.userInvocable);
      assert.match(ui.content, /新建[\s\S]+打磨[\s\S]+审计[\s\S]+换风格/);
    });
    check('UI adaptation carries the latest explicit decisions and friction evidence rules', () => {
      assert.match(ui.content, /参考方向、颜色决策、字体决策、布局意图/);
      assert.match(ui.content, /happy-path 点击数、字段数的预算假设/);
      assert.match(ui.content, /评分表.*在看结果前固定/);
      assert.match(ui.content, /不能抵消失败的正确性或无障碍门槛/);
    });
    check('UI acceptance preserves narrow-screen guidance and independent-verification protocol', () => {
      assert.match(ui.content, /390 CSS px[\s\S]+两列或纵向布局/);
      assert.match(ui.content, /VERIFIED[\s\S]+FAILED[\s\S]+INCONCLUSIVE/);
      assert.match(ui.content, /截图盲评不是受限 `pstack_review`/);
    });
    check('vendored upstream contains current anti-slop and checklist coverage', () => {
      const index = fs.readFileSync(path.join(vendorRoot, 'llms.txt'), 'utf8');
      const antiSlop = fs.readFileSync(path.join(vendorRoot, 'references/anti-slop.md'), 'utf8');
      const checklist = fs.readFileSync(path.join(vendorRoot, 'references/checklist.md'), 'utf8');
      assert.match(index, /\[反 AI 味清单\].*55 条/);
      assert.match(index, /165 项/);
      assert.match(antiSlop, /三档/);
      assert.match(checklist, /流程摩擦预算回归/);
      assert.match(checklist, /快照证明语义结构与可达性/);
    });
    check('loaded skill resolves its vendor index, design template and acceptance references offline', () => {
      const base = ui.resourceBase;
      assert.equal(base.kind, 'directory');
      const vendor = path.resolve(base.path, '../../vendor/minimal-ui-decider');
      assert.equal(vendor, path.join(pkg, 'vendor/minimal-ui-decider'.replaceAll('/', path.sep)));
      for (const target of ['LICENSE', 'llms.txt', 'pages/INDEX.md', 'styles/INDEX.md', 'components/INDEX.md', 'templates/DESIGN.md', 'references/checklist.md', 'references/anti-slop.md', 'references/existing-systems.md', 'styles/motifs.md']) {
        assert(fs.readFileSync(path.join(vendor, target), 'utf8').trim(), target);
      }
      const index = fs.readFileSync(path.join(vendorRoot, 'llms.txt'), 'utf8');
      for (const [, relative] of index.matchAll(/\]\(([\w./-]+)\)/g)) {
        const target = path.resolve(vendor, relative);
        assert(target.startsWith(vendor + path.sep), relative);
        assert(fs.statSync(target).isFile(), relative);
      }
    });
  } finally {
    await skillHost.fiber.dispose();
  }
  // Inspect what actually reaches a local adapter, after the DSH stream pipeline.
  const isolated = new Context();
  try {
    const llm = r('@deepseek-ai/dsh-llm');
    const { runBlindCase } = await import('../eval/blind.mjs');
    const received = [];
    await isolated.plugin(llm.default ?? llm);
    await isolated.plugin({ inject: ['llm'], apply(ctx) {
      ctx.llm.registerAdapter(['blind-fixture'], new class extends llm.LlmAdapter {
        async *stream(request) {
          received.push(request);
          yield { type: 'block-start', index: 0, blockType: 'text' };
          yield { type: 'text-delta', index: 0, text: 'fixture reply' };
          yield { type: 'block-end', index: 0, block: { type: 'text', text: 'fixture reply' } };
          yield { type: 'finish', reason: { kind: 'stop' } };
        }
      });
    } });
    const input = { scenario: 'offline', options: ['save', 'wait'], principles: ['DP-7'], goals: [] };
    const result = await runBlindCase(input, {
      provider: 'blind-fixture', model: 'echo', stream: request => isolated.llm.stream(request),
      isolation: { fresh: true, noRetrieval: true, noAnswerAccess: true, neutralReviewed: true, proof: 'PRIVATE-CONTROL' },
    });
    check('real DSH stream delivers only the neutral packet to a tool-free local fixture', () => {
      assert.deepEqual(result, { status: 'UNSCORED', reply: 'fixture reply' });
      assert.equal(received.length, 1);
      const [request] = received;
      assert.equal(request.sessionId, undefined);
      assert.equal(request.tools?.length ?? 0, 0);
      assert.equal(request.messages.length, 1);
      assert.deepEqual(JSON.parse(request.messages[0].content[0].text), input);
      assert(!JSON.stringify(request).includes('PRIVATE-CONTROL'));
    });
  } finally {
    await isolated.fiber.dispose();
  }
  const verification = fs.readFileSync(path.join(pkg, 'skills/pstack-runbook/references/verification.md'), 'utf8');
  check('release keeps separate baseline and target gates', () => { assert(verification.includes('发布或用户明确要求前后对比时，必须分别检查')); assert(verification.includes('将基线检查单独标为 `INCONCLUSIVE`')); });
  const trail = fs.readFileSync(path.join(pkg, 'skills/pstack-trail/SKILL.md'), 'utf8');
  check('trail evidence labels are not verdict states', () => {
    assert(trail.includes('只是证据来源标记，不属于 `verdict` 的取值'));
    assert(trail.includes('条目标 `[inherited]` 且 `verdict: INCONCLUSIVE`'));
  });
  const manifest = JSON.parse(fs.readFileSync(path.join(pkg, 'package.json'), 'utf8'));
  check('DSH range accepts the 0.3.0-rc.4 baseline and the 0.4.0 RC line', () => {
    const semver = r('semver');
    const range = manifest.engines.dsh;
    const accepts = version => semver.satisfies(version, range, { includePrerelease: true });
    for (const version of ['0.3.0-rc.4', '0.3.0-rc.5', '0.3.0', '0.3.1', '0.4.0-rc.1', '0.4.0-rc.2', '0.4.0', '0.4.1']) assert(accepts(version), version);
    for (const version of ['0.2.2-rc.5', '0.3.0-rc.3', '0.4.0-alpha.3', '0.5.0-alpha.1', '0.5.0']) assert(!accepts(version), version);
    assert(accepts(r('@deepseek-ai/dsh/package.json').version), 'installed DSH must satisfy the declared range');
  });
  check('runtime exports exist', () => { assert(fs.existsSync(path.join(pkg, manifest.exports['.']))); assert(manifest.files.includes('policy.js')); });
  console.log(`\n${passed} integration checks passed; real installed DSH runtime ${r('@deepseek-ai/dsh/package.json').version}`);
})().catch(error => { console.error(error); process.exitCode = 1; });
