/** Host policy for the internal review provider; no second Agent preset. */
import { createRequire } from 'node:module';
import { isReviewSession, reviewDenial, REVIEW_PROMPT, REVIEW_TOOLS, REVIEW_PROVIDER } from './policy.js';
import { installEnvelopeRuntime } from './review-runtime.js';

export const name = 'pstack-review-policy';
export const inject = ['tools', 'systemPrompt', 'agents', 'subagents'];

export function apply(ctx, config = {}) {
  // Shell environment variables are not Host configuration. The Loader resolves
  // this public API from its installation anchor, preserving the Host's scope identity.
  if (typeof config.scopeModule !== 'string' || !config.scopeModule.trim()) {
    throw new TypeError('PStack review policy requires the Loader-resolved scopeModule path.');
  }
  const { scopeParentOf } = createRequire(import.meta.url)(config.scopeModule);
  const owned = new Map();
  ctx.effect(() => () => owned.clear());
  const attach = ({ agent }) => {
    if (owned.has(agent) || !isReviewSession(agent.session)) return;
    // Register on the exact Agent scope, with both plugin and Agent ownership.
    const disposeOwned = ctx.effect(() => agent.ctx.effect(() => {
      const disposers = [];
      const cleanup = () => {
        while (disposers.length) disposers.pop()();
      };
      let disposeRestriction;
      let restrictionKey;
      let syncing = false;
      const syncRestriction = () => {
        if (syncing) return;
        const tools = agent.ctx.tools;
        const parent = scopeParentOf(agent);
        const definitions = typeof tools.definitions === 'function' ? tools.definitions(parent) : tools.getAll(parent);
        const known = new Set(definitions.map(tool => tool.name));
        const keep = REVIEW_TOOLS.filter(name => known.has(name));
        const key = keep.join('\0');
        if (key === restrictionKey) return;
        syncing = true;
        try {
          // Install first: if validation fails, the previous restriction stays active.
          const disposePrevious = disposeRestriction;
          disposeRestriction = agent.ctx.tools.restrict({ allow: keep });
          restrictionKey = key;
          disposePrevious?.();
        } finally {
          syncing = false;
        }
      };
      try {
        // The registry validates allow names against tools that exist now.
        // Reconcile on registration changes so later allowed tools stay visible.
        syncRestriction();
        disposers.push(() => {
          disposeRestriction?.();
          disposeRestriction = undefined;
        });
        disposers.push(agent.ctx.on('tools/change', syncRestriction));
        // A scoped registration can shadow an inherited tool. The guard also
        // denies later/unknown own-scope tools, regardless of policy ordering.
        disposers.push(agent.ctx.tools.guard(exec => reviewDenial(exec.name)));
        disposers.push(agent.ctx.systemPrompt.section({
          name: 'pstack:verification-role',
          order: agent.ctx.systemPrompt.getSectionOrder('PLAN_POLICY'),
          text: REVIEW_PROMPT,
          interpolate: false,
        }));
      } catch (error) {
        cleanup();
        throw error;
      }
      return cleanup;
    }));
    owned.set(agent, disposeOwned);
  };
  ctx.on('agent/disposed', ({ agent }) => {
    owned.get(agent)?.();
    owned.delete(agent);
  });
  // The manager commits the descriptor in setup, before this serial event and
  // the first model request. Resume rebuilds the same role from durable data.
  ctx.on('agent/created', attach);
  // Loading/reloading the policy must also cover already-resident review Agents.
  for (const agent of ctx.agents.list()) attach({ agent });
  // Publish the fresh-session backend only after the role policy is ready.
  // Withdrawing this plugin also withdraws admission through pstack_review.
  ctx.subagents.registerProvider({
    name: REVIEW_PROVIDER,
    capabilities: { agentOptions: true, agentPreset: true, outputSchema: true, depthLimit: true },
    inheritsParentContext: false,
    continuable: true,
    // Pre-0.3 hosts still invoke this hook for a fresh review.
    async prepareContinuable() { return {}; },
  });
  installEnvelopeRuntime(ctx, config.reviewEnvelope ?? 'off', createRequire(config.scopeModule));
}
