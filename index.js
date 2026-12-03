/** Host policy for the internal review provider; no second Agent preset. */
import { createRequire } from 'node:module';
import { isReviewSession, reviewDenial, REVIEW_PROMPT, REVIEW_TOOLS, REVIEW_PROVIDER } from './policy.js';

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
      const known = new Set(agent.ctx.tools.definitions(scopeParentOf(agent)).map(tool => tool.name));
      const keep = REVIEW_TOOLS.filter(name => known.has(name));
      const disposers = [];
      try {
        disposers.push(agent.ctx.tools.restrict({ allow: keep }));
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
        for (const dispose of disposers.reverse()) dispose();
        throw error;
      }
      return () => {
        for (const dispose of disposers.reverse()) dispose();
      };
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
    async prepareContinuable() { return {}; },
  });
}
