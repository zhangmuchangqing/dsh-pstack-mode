// Explicit manifest only; conservative conflict detection, NOT a sandbox or file lock.
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function ownershipConflicts(manifest) {
  if (!manifest || manifest.schemaVersion !== 1 || !['win32', 'posix'].includes(manifest.platform) || !Array.isArray(manifest.tasks)) throw new Error('schemaVersion 1, platform and tasks required');
  const p = manifest.platform === 'win32' ? path.win32 : path.posix;
  if (typeof manifest.root !== 'string' || !p.isAbsolute(manifest.root)) throw new Error('absolute root required');
  const root = p.resolve(manifest.root);
  const caseKey = s => manifest.platform === 'win32' ? s.toLowerCase() : s;
  const ids = new Set();
  const tasks = manifest.tasks.map(task => {
    if (!task || typeof task.taskId !== 'string' || !task.taskId || ids.has(task.taskId) || typeof task.owner !== 'string' || !task.owner || !Array.isArray(task.writePaths) || !Array.isArray(task.resources)) throw new Error('unique taskId, owner, writePaths, resources required');
    ids.add(task.taskId);
    const roots = task.writePaths.map(input => {
      if (typeof input !== 'string' || !input || p.isAbsolute(input) || /[?*\[\]{}:]/.test(input) || input.split(/[\\/]/).some(s => s === '..' || !s)) throw new Error('writePaths must be literal relative file/directory roots; no globs, drive-relative/stream names or traversal');
      if (manifest.platform === 'win32' && input.split(/[\\/]/).some(s => s !== '.' && (/[. ]$/.test(s) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s)))) throw new Error('Win32 aliases/reserved names are not supported');
      const absolute = p.resolve(root, input);
      const relative = p.relative(root, absolute);
      if (relative.startsWith('..') || p.isAbsolute(relative)) throw new Error('path escapes root');
      return caseKey(absolute);
    });
    if (task.resources.some(r => typeof r !== 'string' || !r.trim())) throw new Error('resources must be exact shared resource keys');
    return { ...task, roots };
  });
  const prefix = s => s.endsWith(p.sep) ? s : s + p.sep;
  const overlap = (a, b) => a === b || a.startsWith(prefix(b)) || b.startsWith(prefix(a));
  const conflicts = [];
  for (let i = 0; i < tasks.length; i++) for (let j = i + 1; j < tasks.length; j++) {
    const a = tasks[i], b = tasks[j];
    for (const left of a.roots) for (const right of b.roots) if (overlap(left, right)) conflicts.push({ tasks: [a.taskId, b.taskId], kind: 'write-path', left, right });
    for (const resource of a.resources) if (b.resources.includes(resource)) conflicts.push({ tasks: [a.taskId, b.taskId], kind: 'shared-resource', resource });
  }
  return { canParallelize: conflicts.length === 0, conflicts, boundary: 'Conservative lexical paths only; symlinks, undeclared generator outputs, services and credentials are not isolated. Lead must check actual resources and dirty files.' };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    if (process.argv.length !== 4 || process.argv[2] !== '--') throw new Error('Usage: node eval/ownership.mjs -- explicit-manifest.json');
    const input = process.argv[3]; const info = await stat(input);
    if (!info.isFile() || info.size > 1024 * 1024) throw new Error('manifest must be a regular file <=1 MiB');
    const result = ownershipConflicts(JSON.parse(await readFile(input, 'utf8')));
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    if (!result.canParallelize) process.exitCode = 2;
  } catch (error) { process.stderr.write(error.message + '\n'); process.exitCode = 1; }
}
