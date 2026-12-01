import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { checkManifest, updateManifest } from './bundle-metadata.mjs';

const hash = bytes => `sha256:${crypto.createHash('sha256').update(bytes).digest('hex')}`;
let passed = 0;
function fixture(fn) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bundle-metadata-test-'));
  try {
    fs.mkdirSync(path.join(root, 'deps'));
    fs.writeFileSync(path.join(root, 'CHANGELOG.md'), '---\nskill_bundle: a11y-audit\nversion: 2\n---\nOriginal\n');
    fs.writeFileSync(path.join(root, 'deps/package-lock.json'), '{"version":1}\n');
    fs.writeFileSync(path.join(root, 'baseline.json'), '{"findings":["reviewed-debt"]}\n');
    const files = [['MANIFEST.yaml', 1], ['CHANGELOG.md', 2], ['deps/package-lock.json', 1], ['baseline.json', 1]];
    fs.writeFileSync(path.join(root, 'MANIFEST.yaml'), 'bundle: a11y-audit\nbundle_version: 2\nbundle_date: 2026-11-19\n# Preserve this comment.\nfiles:\n' + files.map(([file, version]) =>
      `  - path: ${file}\n    role: reference\n    version: ${version}\n    hash: ${file === 'MANIFEST.yaml' ? 'self' : hash(fs.readFileSync(path.join(root, file)))}\n    note: Preserve this note.\n`).join('\n'));
    fn(root); passed++;
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}
function rejectsWithoutWrite(root, fn, pattern) {
  const before = fs.readFileSync(path.join(root, 'MANIFEST.yaml'));
  assert.throws(fn, pattern);
  assert.deepEqual(fs.readFileSync(path.join(root, 'MANIFEST.yaml')), before);
}

fixture(root => {
  const before = fs.readFileSync(path.join(root, 'MANIFEST.yaml'));
  checkManifest(root);
  assert.deepEqual(fs.readFileSync(path.join(root, 'MANIFEST.yaml')), before);
});
fixture(root => {
  fs.appendFileSync(path.join(root, 'deps/package-lock.json'), ' ');
  rejectsWithoutWrite(root, () => checkManifest(root), /Stale hash/);
  rejectsWithoutWrite(root, () => updateManifest(root, new Map([['deps/package-lock.json', 1]]), '2026-11-30'), /higher explicit version/);
  rejectsWithoutWrite(root, () => updateManifest(root, new Map([['deps/package-lock.json', 2]]), '2026-11-30'), /Advance the changelog/);
});
fixture(root => {
  fs.writeFileSync(path.join(root, 'CHANGELOG.md'), '---\nskill_bundle: a11y-audit\nversion: 3\n---\nDeliberate change\n');
  fs.writeFileSync(path.join(root, 'deps/package-lock.json'), '{"version":2}\n');
  const baseline = fs.readFileSync(path.join(root, 'baseline.json'));
  const sources = ['CHANGELOG.md', 'deps/package-lock.json'].map(file => fs.readFileSync(path.join(root, file)));
  const updates = new Map([['CHANGELOG.md', 3], ['deps/package-lock.json', 2]]);
  assert.equal(updateManifest(root, updates, '2026-11-30'), true);
  const manifest = checkManifest(root);
  assert.equal(manifest.bundle_version, 3);
  assert.equal(manifest.bundle_date, '2026-11-30');
  assert.match(fs.readFileSync(path.join(root, 'MANIFEST.yaml'), 'utf8'), /# Preserve this comment/);
  assert.match(fs.readFileSync(path.join(root, 'MANIFEST.yaml'), 'utf8'), /note: Preserve this note/);
  assert.deepEqual(fs.readFileSync(path.join(root, 'baseline.json')), baseline);
  ['CHANGELOG.md', 'deps/package-lock.json'].forEach((file, index) => assert.deepEqual(fs.readFileSync(path.join(root, file)), sources[index]));
  assert.equal(updateManifest(root, updates, '2026-11-30'), false);
  assert(!fs.readdirSync(root).some(name => name.startsWith('.metadata-')));
});
fixture(root => {
  fs.appendFileSync(path.join(root, 'CHANGELOG.md'), 'Edited without version update\n');
  rejectsWithoutWrite(root, () => updateManifest(root, new Map([['CHANGELOG.md', 3]]), '2026-11-30'), /version header deliberately/);
});
fixture(root => {
  fs.writeFileSync(path.join(root, 'baseline.json'), 'Changed baseline bytes\n');
  rejectsWithoutWrite(root, () => updateManifest(root, new Map([['CHANGELOG.md', 2]]), '2026-11-30'), /Stale hash: baseline.json/);
});
fixture(root => {
  rejectsWithoutWrite(root, () => updateManifest(root, new Map([['CHANGELOG.md', 1]]), '2026-11-30'), /cannot decrease/);
  rejectsWithoutWrite(root, () => updateManifest(root, new Map([['CHANGELOG.md', 2]]), '2026-02-30'), /real YYYY-MM-DD/);
  rejectsWithoutWrite(root, () => updateManifest(root, new Map([['CHANGELOG.md', 2]]), '2026-11-18'), /backwards/);
  rejectsWithoutWrite(root, () => updateManifest(root, new Map([['unlisted.json', 1]]), '2026-11-30'), /existing non-manifest/);
});
fixture(root => {
  fs.writeFileSync(path.join(root, 'unlisted.txt'), 'Unlisted\n');
  rejectsWithoutWrite(root, () => checkManifest(root), /Unlisted bundle/);
});
fixture(root => {
  fs.unlinkSync(path.join(root, 'baseline.json'));
  rejectsWithoutWrite(root, () => checkManifest(root), /Missing inventory/);
});
fixture(root => {
  fs.symlinkSync('CHANGELOG.md', path.join(root, 'alias'));
  rejectsWithoutWrite(root, () => checkManifest(root), /unaliased regular file/);
});
fixture(root => {
  fs.linkSync(path.join(root, 'baseline.json'), path.join(root, 'alias'));
  rejectsWithoutWrite(root, () => checkManifest(root), /unaliased regular file/);
});
fixture(root => {
  const manifest = path.join(root, 'MANIFEST.yaml');
  const original = fs.readFileSync(manifest, 'utf8');
  fs.writeFileSync(manifest, original + '\n  - path: baseline.json\n    version: 1\n');
  rejectsWithoutWrite(root, () => checkManifest(root), /Duplicate/);
  fs.writeFileSync(manifest, original.replace('path: baseline.json', 'path: ../outside'));
  rejectsWithoutWrite(root, () => checkManifest(root), /Unsafe/);
});
fixture(root => {
  const manifest = path.join(root, 'MANIFEST.yaml');
  fs.renameSync(manifest, path.join(root, 'real-manifest'));
  fs.symlinkSync('real-manifest', manifest);
  const target = fs.readFileSync(path.join(root, 'real-manifest'));
  assert.throws(() => updateManifest(root, new Map([['CHANGELOG.md', 2]]), '2026-11-30'), /unaliased regular file/);
  assert.deepEqual(fs.readFileSync(path.join(root, 'real-manifest')), target);
});
fixture(root => {
  const alias = `${root}-alias`;
  const original = fs.readFileSync(path.join(root, 'MANIFEST.yaml'));
  fs.symlinkSync(root, alias);
  try {
    for (const candidate of [alias, `${alias}/`]) {
      assert.throws(() => checkManifest(candidate), /Bundle root must be a directory/);
      assert.throws(() => updateManifest(candidate, new Map([['CHANGELOG.md', 2]]), '2026-11-30'), /Bundle root must be a directory/);
      assert.deepEqual(fs.readFileSync(path.join(root, 'MANIFEST.yaml')), original);
    }
  } finally { fs.unlinkSync(alias); }
});
for (const args of [['--date'], ['--check', '--date'], ['--check', '--date', '2026-11-30'],
  ['--update'], ['--unknown'], ['--check', '--check'],
  ['--update', 'CHANGELOG.md=64', '--update', 'CHANGELOG.md=64']]) {
  const result = spawnSync(process.execPath, [new URL('./bundle-metadata.mjs', import.meta.url).pathname, ...args], { encoding: 'utf8' });
  assert.equal(result.status, 1, result.stdout + result.stderr);
}
console.log(`${passed} bundle metadata behavior groups and seven CLI rejection cases passed`);
