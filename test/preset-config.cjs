const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const text = fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8');
const required = [
  "name: 'dsh-pstack-mode'",
  'id: pstack',
  'id: planning',
  'name: \'@deepseek-ai/dsh-plan-mode\'',
  'id: tool-cordis',
  'name: \'@deepseek-ai/dsh-tool-cordis\'',
  'id: tool-schedule',
  'name: \'@deepseek-ai/dsh-tool-schedule\'',
  'id: tool-document',
  'name: \'@deepseek-ai/dsh-tool-document\'',
  'name: \'@deepseek-ai/dsh-skill-office\'',
  'toolName: pstack_review',
  'toolName: subagent',
  'applyPatch: false',
];
for (const marker of required) assert(text.includes(marker), `cordis.patch.yml: missing ${marker}`);
const ids = [...text.matchAll(/^\s+- id: ([A-Za-z0-9-]+)\s*$/gm)].map(match => match[1]);
assert.equal(new Set(ids).size, ids.length, 'declared preset ids are unique');
for (const name of ['@deepseek-ai/dsh-tool-fs', '@deepseek-ai/dsh-tool-fs-search', '@deepseek-ai/dsh-tool-jobs', '@deepseek-ai/dsh-tool-skill', '@deepseek-ai/dsh-tool-web', '@deepseek-ai/dsh-tool-present']) {
  assert(text.includes(`name: '${name}'`), `existing capability preserved: ${name}`);
}
assert(text.includes("name: '@deepseek-ai/dsh-tool-bash'"), 'one-shot Bash fallback remains');
assert(text.includes("name: '@deepseek-ai/dsh-tool-pwsh'"), 'one-shot PowerShell fallback remains');
for (const file of ['docs/pstack-enhanced-capabilities.md', 'docs/persistent-terminal-policy.md', 'docs/schedule-policy.md']) {
  assert(fs.statSync(path.join(root, file)).isFile(), file);
}
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
assert.equal(manifest.version, '1.6.0-rc.1');
assert.equal(manifest.engines.dsh, '>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0');
assert(manifest.files.includes('docs'), 'docs directory is packaged');
console.log('PASS PStack preset declares plan, Cordis, schedule and document capabilities while retaining one-shot shell tools');
