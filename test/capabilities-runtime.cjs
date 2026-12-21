// Run with the installed Electron runtime (ELECTRON_RUN_AS_NODE=1).
// This verifies that every newly referenced official package resolves from the
// running DSH installation anchor; it does not claim that optional Host
// services are enabled in every profile.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { createRequire } = require('node:module');
const install = process.env.DSH_INSTALL_DIR;
assert(install && process.versions.electron, 'requires installed DSH Electron and DSH_INSTALL_DIR');
const r = createRequire(path.join(install, 'package.json'));
const root = path.resolve(__dirname, '..');
const text = fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8');
for (const name of ['@deepseek-ai/dsh-schedule', '@deepseek-ai/dsh-office-kit']) {
  assert(r.resolve(`${name}/package.json`), name);
  console.log(`PASS resolves host prerequisite ${name}; profile must mount it once`);
}
for (const name of [
  '@deepseek-ai/dsh-plan-mode',
  '@deepseek-ai/dsh-tool-cordis',
  '@deepseek-ai/dsh-tool-schedule',
  '@deepseek-ai/dsh-tool-document',
  '@deepseek-ai/dsh-skill-office',
]) {
  const resolved = r.resolve(`${name}/package.json`);
  assert(resolved, name);
  assert(text.includes(`name: '${name}'`), `${name} is resolved but not declared`);
  console.log(`PASS resolves ${name}`);
}
for (const name of ['@deepseek-ai/dsh-terminal', '@deepseek-ai/dsh-terminal-bash', '@deepseek-ai/dsh-tool-bash-persistent', '@deepseek-ai/dsh-tool-pwsh-persistent']) {
  assert(r.resolve(`${name}/package.json`), name);
  assert(!text.includes(`name: '${name}'`), `${name} must stay out of the shared pstack preset until role isolation exists`);
  console.log(`PASS resolves but intentionally omits ${name}`);
}
assert(text.includes("name: '@deepseek-ai/dsh-tool-bash'"));
assert(text.includes("name: '@deepseek-ai/dsh-tool-pwsh'"));
console.log(`PASS candidate capability package resolution against DSH ${r('@deepseek-ai/dsh/package.json').version}`);
