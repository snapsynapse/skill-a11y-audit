#!/usr/bin/env node
// Maintain inventory metadata only. Runtime files and accepted baselines are inputs.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const digest = bytes => `sha256:${crypto.createHash('sha256').update(bytes).digest('hex')}`;
const fail = message => { throw new Error(message); };
const integer = value => Number.isSafeInteger(value) && value > 0;

function parseYaml(text) {
  const result = spawnSync('ruby', ['-rjson', '-ryaml', '-rdate', '-e',
    'puts JSON.generate(YAML.safe_load(STDIN.read, permitted_classes: [Date]))'],
  { input: text, encoding: 'utf8', timeout: 10000, maxBuffer: 4 * 1024 * 1024 });
  if (result.error || result.status !== 0) fail(`Cannot parse manifest with Ruby: ${result.error?.message || result.stderr.trim()}`);
  return JSON.parse(result.stdout);
}

function regularFile(file) {
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.nlink !== 1) fail(`Expected an unaliased regular file: ${file}`);
  return stat;
}

function inventory(root) {
  const files = [];
  function walk(directory, prefix = '') {
    for (const name of fs.readdirSync(directory).sort()) {
      if (name === 'node_modules' || name === '.DS_Store') continue;
      const file = path.join(directory, name);
      const relative = prefix ? `${prefix}/${name}` : name;
      const stat = fs.lstatSync(file);
      if (stat.isDirectory()) walk(file, relative);
      else { regularFile(file); files.push(relative); }
    }
  }
  if (!fs.lstatSync(root).isDirectory()) fail('Bundle root must be a directory, not a symlink');
  walk(root);
  return files;
}

function embeddedVersion(bytes) {
  const text = bytes.toString('utf8').slice(0, 1600);
  if (!/skill_bundle:\s*a11y-audit/.test(text)) return null;
  const match = text.match(/(?:^|\n)[ \t*]*version:\s*(\d+)/)
    || text.match(/skill_bundle:\s*a11y-audit\s*\/\s*file_role:[^/]+\/\s*version:\s*(\d+)/);
  if (!match) fail('Bundle file has no embedded version');
  return Number(match[1]);
}

function inspect(root, text) {
  const manifest = parseYaml(text);
  if (manifest?.bundle !== 'a11y-audit' || !integer(manifest.bundle_version)
      || !Array.isArray(manifest.files) || !manifest.files.length) fail('Invalid bundle manifest structure');
  const files = inventory(root);
  const listed = new Set();
  for (const entry of manifest.files) {
    if (typeof entry.path !== 'string' || !/^[\w./-]+$/.test(entry.path)
        || entry.path.split('/').some(part => !part || part === '.' || part === '..')
        || path.isAbsolute(entry.path) || entry.path.includes('node_modules')) fail(`Unsafe inventory path: ${entry.path}`);
    if (listed.has(entry.path)) fail(`Duplicate inventory path: ${entry.path}`);
    listed.add(entry.path);
    if (!files.includes(entry.path)) fail(`Missing inventory file: ${entry.path}`);
    if (!integer(entry.version)) fail(`Invalid inventory version: ${entry.path}`);
  }
  const unlisted = files.filter(file => !listed.has(file));
  if (unlisted.length) fail(`Unlisted bundle files: ${unlisted.join(', ')}`);
  return manifest;
}

export function checkManifest(root, text) {
  root = path.resolve(root);
  if (text === undefined) text = fs.readFileSync(path.join(root, 'MANIFEST.yaml'), 'utf8');
  const manifest = inspect(root, text);
  const errors = [];
  for (const entry of manifest.files) {
    if (entry.path === 'MANIFEST.yaml') continue; // A manifest cannot hash itself.
    const bytes = fs.readFileSync(path.join(root, entry.path));
    if (entry.hash !== digest(bytes)) errors.push(`Stale hash: ${entry.path}`);
    const version = embeddedVersion(bytes);
    if (version !== null && version !== entry.version) errors.push(`Header/inventory version mismatch: ${entry.path}`);
  }
  if (manifest.bundle_version !== Math.max(...manifest.files.map(entry => entry.version))) errors.push('Bundle version must equal highest inventory version');
  if (errors.length) fail(errors.join('\n'));
  return manifest;
}

function replaceOne(text, pattern, replacement) {
  if ([...text.matchAll(new RegExp(pattern.source, `${pattern.flags.replace('g', '')}g`))].length !== 1) fail(`Expected one editable metadata field: ${pattern}`);
  return text.replace(pattern, replacement);
}

export function updateManifest(root, updates, date) {
  root = path.resolve(root);
  if (!(updates instanceof Map) || !updates.size) fail('Name at least one file and explicit version');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || new Date(date).toISOString().slice(0, 10) !== date) fail('Use a real YYYY-MM-DD date');
  const file = path.join(root, 'MANIFEST.yaml');
  const initialStat = regularFile(file);
  const original = fs.readFileSync(file, 'utf8');
  const manifest = inspect(root, original);
  if (date < manifest.bundle_date) fail('Bundle date cannot move backwards');
  let proposed = original;
  for (const [name, version] of updates) {
    const entry = manifest.files.find(candidate => candidate.path === name);
    if (!entry || name === 'MANIFEST.yaml') fail(`Select an existing non-manifest inventory file: ${name}`);
    if (!integer(version) || version < entry.version) fail(`Version cannot decrease: ${name}`);
    const bytes = fs.readFileSync(path.join(root, name));
    if (digest(bytes) !== entry.hash && version <= entry.version) fail(`Changed file requires a higher explicit version: ${name}`);
    const embedded = embeddedVersion(bytes);
    if (embedded !== null && embedded !== version) fail(`Update the version header deliberately before inventory: ${name}`);
    const marker = `  - path: ${name}\n`;
    const start = proposed.indexOf(marker);
    if (start < 0 || proposed.indexOf(marker, start + marker.length) !== -1) fail(`Unsupported inventory entry formatting: ${name}`);
    let end = proposed.indexOf('\n  - path:', start + marker.length);
    if (end < 0) end = proposed.length;
    let block = proposed.slice(start, end);
    block = replaceOne(block, /^    version: \d+$/m, `    version: ${version}`);
    block = replaceOne(block, /^    hash: sha256:[0-9a-f]{64}$/m, `    hash: ${digest(bytes)}`);
    proposed = proposed.slice(0, start) + block + proposed.slice(end);
    entry.version = version;
  }
  const bundleVersion = Math.max(...manifest.files.map(entry => entry.version));
  if (proposed !== original && bundleVersion <= manifest.bundle_version) fail('Advance the changelog/bundle version explicitly before updating changed files');
  proposed = replaceOne(proposed, /^bundle_version: \d+$/m, `bundle_version: ${bundleVersion}`);
  proposed = replaceOne(proposed, /^bundle_date: \d{4}-\d{2}-\d{2}$/m, `bundle_date: ${date}`);
  checkManifest(root, proposed); // Validate the complete candidate before any write.
  if (proposed === original) return false;
  const directory = fs.mkdtempSync(path.join(root, '.metadata-'));
  const temporary = path.join(directory, 'MANIFEST.yaml');
  try {
    fs.writeFileSync(temporary, proposed, { flag: 'wx', mode: initialStat.mode & 0o777 });
    const current = regularFile(file);
    if (current.dev !== initialStat.dev || current.ino !== initialStat.ino || fs.readFileSync(file, 'utf8') !== original) fail('Manifest changed during update');
    fs.renameSync(temporary, file);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
  return true;
}

function main(argv) {
  const updates = new Map();
  let date;
  let check = false;
  for (let i = 0; i < argv.length; i++) {
    const argument = argv[i];
    if (argument === '--check' && !check) { check = true; continue; }
    if (argument === '--date' && date === undefined) {
      date = argv[++i];
      if (!date || date.startsWith('--')) fail('--date requires a YYYY-MM-DD value');
      continue;
    }
    if (argument === '--update') {
      const match = argv[++i]?.match(/^([^=]+)=([1-9]\d*)$/);
      if (!match || updates.has(match[1])) fail('Use each --update BUNDLE_RELATIVE_PATH=VERSION once');
      updates.set(match[1], Number(match[2])); continue;
    }
    fail(`Unknown or repeated option: ${argument}`);
  }
  const root = fileURLToPath(new URL('../a11y-audit/', import.meta.url));
  if (updates.size && !check) {
    console.log(updateManifest(root, updates, date) ? 'Updated bundle metadata; source files unchanged.' : 'Bundle metadata already current.');
  } else {
    if (date !== undefined || updates.size) fail('Check mode cannot include update options');
    checkManifest(root); console.log('Bundle metadata is current.');
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
