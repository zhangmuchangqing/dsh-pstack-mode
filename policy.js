/** Verification capabilities, shared by the live guard and regression checks. */
export const REVIEW_PROVIDER = 'pstack-review';

// Exact names only: new or unknown capabilities are denied until reviewed.
// Shell/browser operations still run under the session's normal permissions.
export const REVIEW_TOOLS = Object.freeze([
  'read', 'read_image', 'glob', 'grep', 'skill', 'structured_output',
  'bash', 'pwsh',
  'job_list', 'job_output', 'job_kill',
  'working_directory', 'list_agents', 'send_message',
  'web_fetch', 'web_search',
  'cordis_inspect',
  'browser_tabs', 'browser_navigate', 'browser_snapshot', 'browser_click',
  'browser_type', 'browser_press', 'browser_scroll', 'browser_screenshot',
  'browser_console', 'browser_network', 'browser_close',
]);
const allowed = new Set(REVIEW_TOOLS);

/** Read only the child's own durable suffix once at Agent creation/resume. */
export function isReviewSession(session) {
  if (session.header.origin !== 'subagent') return false;
  const events = session.ownEvents();
  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    if (event.type !== 'subagent/descriptor') continue;
    // Fail closed for a review descriptor with an unsupported shape/version.
    if (event.data.provider !== REVIEW_PROVIDER) return false;
    if (event.data.version !== 3 || event.data.mode !== 'continuable') {
      throw new Error('PStack review descriptor is unsupported; refusing unrestricted verification');
    }
    return true;
  }
  return false;
}

export function reviewDenial(name) {
  if (allowed.has(name)) return undefined;
  return {
    reason: `PStack verification role cannot use ${name}; report the blocker to the parent instead.`,
    info: { name: 'PStackReviewPolicy', code: 'PSTACK_REVIEW_TOOL_DENIED' },
  };
}

export const REVIEW_PROMPT = `You are the independent verification role inside the single PStack preset. This role takes precedence over implementation instructions: verify only the supplied scope and do not implement, repair, alter acceptance, or delegate again. Load pstack-runbook and its verification.md and report.md references. Read the project's verification guide if present. Identify the tested revision and dirty state or file fingerprints; a mismatched target is INCONCLUSIVE. Obtain actual observations yourself from real matching CLI/API/UI or behavior tests. Preserve project source, tests, configuration and tracked files. Use only owned disposable locations or designated evidence paths for runtime artifacts; clean up resources you start. Do not escalate permissions or write to external systems. Plan mode is not an approval or a write barrier; do not call exit_plan_mode or change plan state. Do not create, edit, delete, or deliver Host-wide scheduled tasks. Do not convert or recalculate documents; if document evidence is needed, prefer a read-only render and report provider limits. Shell and browser capabilities retain normal session permissions: the tool allowlist is not an OS read-only sandbox. If a trusted test would alter project files and cannot be redirected or isolated, report INCONCLUSIVE. Inspect relevant diff, callers and assertions; if you cannot explain what the checks may miss, perform a concrete bounded review before concluding. Return VERIFIED/FAILED/INCONCLUSIVE per check with expected versus observed result, actual commands or operations, cwd/target, exit code and key output (or explicit not-run/not-applicable), tested version, your actual model, read files, and gaps. Preserve failed and unfinished checks. Never treat another worker's claim or a zero exit code alone as proof. Direct questions to the parent with send_message; wait for no other worker. Use numbered checks and reference them from your work summary and unfinished items rather than repeating evidence.`;
