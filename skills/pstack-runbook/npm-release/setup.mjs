import { readFileSync, writeFileSync, lstatSync, realpathSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const [target, mode, ...extra] = process.argv.slice(2);
if (!target || target.startsWith('-') || (mode && mode !== '--write') || extra.length) {
  throw Error('Usage: node setup.mjs <plugin-root> [--write]');
}
const root = realpathSync(target);
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const segment = '[a-z0-9][a-z0-9._-]*';
if (pkg.private || typeof pkg.name !== 'string' || pkg.name.length > 214 || !new RegExp(`^(?:@${segment}/)?${segment}$`).test(pkg.name)) {
  throw Error('Expected a public npm package with a valid name');
}
if (typeof pkg.version !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(pkg.version)) throw Error('Expected stable X.Y.Z');
if (pkg.workspaces || (pkg.packageManager && !pkg.packageManager.startsWith('npm@')) || pkg.publishConfig?.access === 'restricted' ||
    Object.entries(pkg.publishConfig ?? {}).some(([key, value]) => /(^|:)registry$/i.test(key) && !/^https:\/\/registry\.npmjs\.org\/?$/.test(value))) {
  throw Error('Workspace, custom package manager or registry: adapt the template to the project first');
}
const dir = join(root, '.github', 'workflows');
for (const path of [join(root, '.github'), dir]) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (stat && !stat.isDirectory()) throw Error(`Expected ordinary directory: ${path}`);
}
const output = join(dir, 'publish.yml');
const template = readFileSync(new URL('publish.yml.tpl', import.meta.url), 'utf8').replaceAll('\r\n','\n');
const content = template.replaceAll('__NPM_PACKAGE__', pkg.name);
if (!mode) {
  console.log(content);
} else {
  if (!pkg.scripts?.test || pkg.scripts.test.includes('no test specified')) throw Error('Configure the project test command first');
  if (lstatSync(dir, { throwIfNoEntry: false })) {
    for (const file of readdirSync(dir).filter(x => /\.ya?ml$/i.test(x))) {
      const path = join(dir, file);
      if (!lstatSync(path).isFile() || /publish|release/i.test(file) || /\bnpm\s+publish\b|\bgh\s+release\b|action-gh-release|changesets\/action|semantic-release/i.test(readFileSync(path, 'utf8'))) {
        throw Error(`Review existing workflow before integrating: ${file}`);
      }
    }
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(output, content, {flag:'wx'});
  console.log(`Created ${output} for ${pkg.name}. No changes to Git or npm.`);
}
