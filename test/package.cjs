// Run with Node.js from the bundle, or pipe npm pack --dry-run --json --ignore-scripts into it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const root = path.resolve(__dirname, '..');
const posix = p => p.split(path.sep).join('/');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const vendor = 'vendor/minimal-ui-decider';
const list = dir => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(entry => {
  const name = `${dir}/${entry.name}`;
  if (entry.isDirectory()) return list(name);
  assert(entry.isFile(), `Not an ordinary file: ${name}`);
  return [name];
});
const manifest = JSON.parse(read('package.json'));
const vendorFiles = list(vendor).sort();
const sha = createHash('sha256');
for (const file of vendorFiles) {
  const blob = createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');
  sha.update(`${file.slice(vendor.length + 1)}\0${blob}\n`);
}
assert.equal(vendorFiles.length, 78);
assert.equal(sha.digest('hex'), '373668ba150b3f1645d833d19da8dae576c74a62f14526dc3400b3778e74bf82');
assert(read('THIRD_PARTY_NOTICES.md').includes('a3c38a74fef52f5c39d4b1f6adfed73010d2d21e'));
console.log('PASS vendored files match upstream commit a3c38a74fef52f5c39d4b1f6adfed73010d2d21e');
console.log('PASS 78 vendored files match the pinned snapshot');

const docs = ['README.md', 'CONTRIBUTING.md', 'CHANGELOG.md', 'THIRD_PARTY_NOTICES.md', ...list('docs').filter(name => name.endsWith('.md')), ...list('skills').filter(name => name.endsWith('.md'))];
for (const file of docs) {
  for (const [, link] of read(file).matchAll(/\]\(<?([^\s)>]+)>?\)/g)) {
    if (/^(?:[\w+.-]+:|#|\/\/)/.test(link)) continue;
    const target = path.resolve(root, path.dirname(file), decodeURIComponent(link.split(/[?#]/)[0]));
    const relative = posix(path.relative(root, target));
    assert(relative && !relative.startsWith('../') && !path.isAbsolute(relative), `${file}: ${link} leaves bundle`);
    assert(fs.statSync(target).isFile(), `${file}: ${link}`);
  }
}
console.log(`PASS local links in ${docs.length} first-party documents`);

if (process.argv.includes('--pack')) {
  const [pack] = JSON.parse(fs.readFileSync(0, 'utf8'));
  assert.equal(pack.name, manifest.name);
  assert.equal(pack.version, manifest.version);
  const packed = new Set(pack.files.map(file => file.path));
  for (const file of [...docs, ...vendorFiles, ...list('skills/pstack-runbook/npm-release'), ...list('test'), ...list('eval/judgment'), 'eval/decision-cases.json', 'eval/blind.mjs', 'index.js', 'policy.js', 'package.json', 'cordis.patch.yml', 'locale/zh.json', 'locale/en.json', 'icon.svg', 'LICENSE']) {
    assert(packed.has(file), `Missing from package: ${file}`);
  }
  assert.equal([...packed].filter(file => file.startsWith(`${vendor}/`)).length, vendorFiles.length);
  console.log(`PASS npm pack includes all required files (${packed.size} entries)`);
}
