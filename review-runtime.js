import { REVIEW_SCHEMA, validateEnvelope, reviewFromSnapshot } from './review-envelope.js';
import { isReviewSession } from './policy.js';

/** Opt-in only. Existing review tool, provider, permissions and default model remain unchanged. */
export function installEnvelopeRuntime(ctx, mode, resolvePackage) {
  if (!['off', 'shadow', 'enforce'].includes(mode)) throw new TypeError('reviewEnvelope must be off, shadow or enforce');
  if (mode === 'off') return;
  const { defineTool } = resolvePackage('@deepseek-ai/dsh-tools');
  const owned = new Map();
  const attach = ({ agent }) => {
    if (owned.has(agent) || agent.session.header.agentPreset !== 'pstack') return;
    const dispose = ctx.effect(() => agent.ctx.effect(() => {
      const disposers = [];
      const cleanup = () => { while (disposers.length) disposers.pop()(); };
      try {
      if (isReviewSession(agent.session)) {
        // Never shadow an activation-owned structured schema from the Host.
        if (agent.ctx.tools.get('structured_output', agent)) return;
        // This is PStack guidance, not the removed Host subagent schema section.
        const order = agent.ctx.systemPrompt.getSectionOrder('PLAN_POLICY') + 1;
        disposers.push(agent.ctx.systemPrompt.section({ name: 'pstack:review-envelope', order, text:
          `Review envelope mode ${mode}. Submit the current independent review using structured_output. This validates format, not observed truth. Keep the parent's taskId, target and check contract; do not invent hashes, identities or a passing result. If facts are missing, report the blocker to the parent. The original verification protocol and permissions still apply.` }));
        disposers.push(agent.ctx.tools.register({
          name: 'structured_output', host: 'independent',
          description: 'Submit an independent PStack review envelope. Missing or inconsistent evidence is not a pass.',
          parameters: REVIEW_SCHEMA,
          output: {
            schema: { type: 'object', additionalProperties: false, properties: { recorded: { type: 'boolean' }, status: { type: 'string' }, errors: { type: 'array', items: { type: 'string' } } }, required: ['recorded', 'status', 'errors'] },
            render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
            presentationMeta: (args, value) => value.recorded ? { pstackReviewEnvelope: args } : { pstackReviewDiagnostic: { status: value.status, errors: value.errors } },
          },
          async execute(args, exec) {
            const errors = validateEnvelope(args);
            if (mode === 'enforce' && errors.length) throw new Error(`Invalid review envelope: ${errors.join('; ')}`);
            if (!errors.length) exec.concludeTurn();
            return { recorded: errors.length === 0, status: errors.length ? 'INCONCLUSIVE' : args.overall, errors };
          },
        }));
      } else {
        disposers.push(agent.ctx.tools.register(defineTool({
          name: 'pstack_review_status', host: 'independent',
          description: 'Check the committed envelope of one direct PStack review child against your current target and required checks. Does not prove evidence or block publication.',
          parameters: { childId: { type: 'string', required: true }, expected: { type: 'json', required: true } },
          output: { schema: { type: 'json' }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] },
          async execute(args, exec) {
            if (!exec.agent || exec.agent !== agent) throw new Error('Exact parent Agent required');
            const query = ctx.get('sessionQuery');
            if (!query) throw new Error('Session query unavailable; independent gate is INCONCLUSIVE');
            // Resolve only through the caller's direct catalog before reading any child log.
            const rows = await ctx.subagents.listDescendants(agent.id, exec.signal);
            if (!rows.some(row => row.kind === 'child' && row.id === args.childId && row.parentId === agent.id && row.depth === 1)) throw new Error('Not an owned direct child');
            const snapshot = await query.readSession(args.childId);
            return reviewFromSnapshot(snapshot, agent.id, args.childId, args.expected);
          },
        })));
      }
      return cleanup;
      } catch (error) { cleanup(); throw error; }
    }));
    owned.set(agent, dispose);
  };
  ctx.on('agent/created', attach);
  ctx.on('agent/disposed', ({ agent }) => { owned.get(agent)?.(); owned.delete(agent); });
  ctx.effect(() => () => owned.clear());
  for (const agent of ctx.agents.list()) attach({ agent });
}
