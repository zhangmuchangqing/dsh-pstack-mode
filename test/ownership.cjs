const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
(async () => {
  const { ownershipConflicts } = await import(pathToFileURL(path.resolve(__dirname, '../eval/ownership.mjs')));
  const manifest = (a, b) => ({ schemaVersion: 1, platform: 'win32', root: 'D:\\project', tasks: [
    { taskId: 'a', owner: 'worker-a', writePaths: a, resources: [] },
    { taskId: 'b', owner: 'worker-b', writePaths: b, resources: [] },
  ] });
  assert(ownershipConflicts(manifest(['src/api'], ['src/ui'])).canParallelize);
  assert(!ownershipConflicts(manifest(['package-lock.json'], ['PACKAGE-LOCK.JSON'])).canParallelize);
  assert(!ownershipConflicts(manifest(['src'], ['src/main.js'])).canParallelize);
  assert(ownershipConflicts(manifest(['src/a'], ['src/ab'])).canParallelize);
  const shared = manifest(['a'], ['b']); shared.tasks.forEach(t => t.resources = ['test-db:local']);
  assert(!ownershipConflicts(shared).canParallelize);
  for (const bad of ['../secret', 'src/**', 'D:\\other', 'C:other', 'src/file:stream', '/root', 'src//a', 'src/file.', 'src /file', 'src/NUL.txt']) assert.throws(() => ownershipConflicts(manifest([bad], ['b'])));
  assert.throws(() => ownershipConflicts({ ...manifest(['a'], ['b']), tasks: [{ taskId: 'a', owner: 'x', writePaths: ['a'] }] }));
  const posix = { ...manifest(['src/A'], ['src/a']), platform: 'posix', root: '/project' };
  assert(ownershipConflicts(posix).canParallelize);
  assert(!ownershipConflicts({ ...manifest(['.'], ['src/main.js']), root: 'D:\\' }).canParallelize);
  assert(!ownershipConflicts({ ...manifest(['.'], ['etc/config']), platform: 'posix', root: '/' }).canParallelize);
  console.log('PASS ownership: overlapping lockfile/directory/resource blocked; disjoint roots accepted; malformed/glob/traversal rejected (not runtime isolation)');
})().catch(e => { console.error(e); process.exitCode = 1; });
