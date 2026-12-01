// Exercise the documented discover -> scan -> reviewed synthetic baseline -> PR loop.
// Local fixture only. No package installation, browser download or baseline acceptance for a real site.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== '--output-dir' || !args[1])) {
  throw new Error('Usage: node scripts/test-baseline-demo.mjs [--output-dir NEW_DIRECTORY]');
}
const scanApi = require(path.join(root, 'a11y-audit/scripts/scan.js'));
assert.equal(scanApi.managedSetStatus(), null,
  'Install and verify the locked scanner dependencies separately before running this fixture.');
const pins = require(path.join(root, 'a11y-audit/deps/package.json')).dependencies;
for (const name of ['puppeteer', 'axe-core']) {
  assert.equal(require(path.join(root, 'a11y-audit/deps/node_modules', name, 'package.json')).version, pins[name]);
}
const puppeteer = require(path.join(root, 'a11y-audit/deps/node_modules/puppeteer'));
assert.ok(fs.existsSync(await puppeteer.executablePath()),
  'The pinned browser must already be available; this fixture does not download it.');
const outputDir = args.length ? path.resolve(args[1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'a11y-baseline-demo-'));
if (args.length) fs.mkdirSync(outputDir); // Fail rather than overwrite any existing directory or artifact.
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const routes = ['/demo', '/guides/start', '/reference/cli'];
// The hosted lane explicitly opts out only for this self-contained fixture.
const fixtureNoSandbox = process.env.A11Y_AUDIT_TEST_NO_SANDBOX === 'true';
let buttonNamed = true;
let missingRequiredPage = false;
let origin;
const html = route => `<!doctype html><html lang="en"><head><title>Workflow fixture: ${route}</title></head><body><main><h1>Workflow fixture: ${route}</h1>${route === '/demo' ? `<img id="existing-image" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="><button id="new-button"${buttonNamed ? ' aria-label="Continue"' : ''}></button>` : '<p>Reference content.</p>'}</main></body></html>`;
const server = http.createServer((request, response) => {
  const route = new URL(request.url, origin).pathname;
  if (route === '/sitemap.xml') {
    response.writeHead(200, { 'content-type': 'application/xml' });
    response.end(`<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map(value => `<url><loc>${origin}${value}</loc></url>`).join('')}</urlset>`);
    return;
  }
  if ((missingRequiredPage && route === '/reference/cli') || (!routes.includes(route) && route !== '/')) {
    response.writeHead(404, { 'content-type': 'text/html' });
    response.end('<!doctype html><html lang="en"><title>Missing fixture</title><main><h1>Missing fixture</h1></main></html>');
    return;
  }
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  response.end(html(route));
});
function run(script, flags) {
  if (script === 'scan.js' && fixtureNoSandbox) flags = [...flags, '--no-sandbox'];
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(root, 'a11y-audit/scripts', script), ...flags], { cwd: outputDir });
    let stdout = '', stderr = '';
    child.stdout.on('data', value => { stdout += value; });
    child.stderr.on('data', value => { stderr += value; });
    child.on('error', reject);
    child.on('close', code => resolve({ code, stdout, stderr }));
  });
}
async function report(scanPath, stateDir, discoveryPath) {
  const result = await run('report.js', ['--input', scanPath, '--output-dir', stateDir,
    '--project-name', 'Synthetic multi-route workflow fixture', '--discover', discoveryPath]);
  assert.equal(result.code, 0, result.stderr || result.stdout);
  const markdown = fs.readdirSync(stateDir).find(name => /^audit-.*\.md$/.test(name));
  const json = fs.readdirSync(stateDir).find(name => /^audit-.*\.json$/.test(name));
  assert.ok(markdown && json, 'actual report command must produce Markdown and aggregated JSON');
  return { markdown: path.relative(outputDir, path.join(stateDir, markdown)),
    json: path.relative(outputDir, path.join(stateDir, json)) };
}
await new Promise((resolve, reject) => { server.on('error', reject); server.listen(0, '127.0.0.1', resolve); });
try {
  origin = `http://127.0.0.1:${server.address().port}`;
  const discoveryPath = path.join(outputDir, 'discovery.json');
  const discoveryRun = await run('discover.js', ['--url', `${origin}/`, '--output', discoveryPath, '--no-fingerprint']);
  assert.equal(discoveryRun.code, 0, discoveryRun.stderr || discoveryRun.stdout);
  const discovery = JSON.parse(fs.readFileSync(discoveryPath, 'utf8'));
  assert.equal(discovery.totalPages, routes.length);
  assert.equal(discovery.selectedPages, routes.length);
  assert.deepEqual(new Set(discovery.scanList), new Set(routes.map(route => `${origin}${route}`)));
  const discoveryDigest = sha(discoveryPath);
  const baseline = path.join(outputDir, 'candidate-baseline.json');
  const initialDir = path.join(outputDir, 'initial'); fs.mkdirSync(initialDir);
  const initialPath = path.join(initialDir, 'scan.json');
  const initialRun = await run('scan.js', ['--discover', discoveryPath, '--output', initialPath,
    '--write-baseline', baseline, '--fail-on', 'none']);
  assert.equal(initialRun.code, 0, initialRun.stderr || initialRun.stdout);
  const initial = JSON.parse(fs.readFileSync(initialPath, 'utf8'));
  assert.equal(initial.errors.length, 0);
  assert.equal(initial.results.length, routes.length);
  assert.equal(initial.findings.length, 1, 'fixture starts with one known image-alt finding');
  assert.equal(initial.findings[0].rule, 'image-alt');
  assert.equal(initial.findings[0].route, '/demo');
  assert.match(initial.findings[0].target, /#existing-image/);
  const initialReport = await report(initialPath, initialDir, discoveryPath);
  const baselineDigest = sha(baseline);
  const outcomes = [];
  for (const [name, named, missing, exit] of [
    ['unchanged', true, false, 0], ['new', false, false, 2],
    ['restored', true, false, 0], ['required-page-failure', true, true, 1],
  ]) {
    buttonNamed = named; missingRequiredPage = missing;
    const stateDir = path.join(outputDir, name); fs.mkdirSync(stateDir);
    const output = path.join(stateDir, 'scan.json');
    const result = await run('scan.js', ['--discover', discoveryPath, '--output', output,
      '--baseline', baseline, '--fail-on', 'new']);
    assert.equal(result.code, exit, `${name}: ${result.stderr || result.stdout}`);
    const data = JSON.parse(fs.readFileSync(output, 'utf8'));
    assert.equal(sha(baseline), baselineDigest, `${name} changed candidate baseline`);
    assert.equal(sha(discoveryPath), discoveryDigest, `${name} changed discovery plan`);
    assert.deepEqual(data.urls, discovery.scanList);
    if (missing) {
      assert.equal(data.results.length, routes.length - 1);
      assert.equal(data.errors.length, 1);
      assert.equal(new URL(data.errors[0].url).pathname, '/reference/cli');
      assert.match(data.errors[0].error, /HTTP 404/);
      assert.equal(data.baseline, null, 'operational failure must not become a clean baseline comparison');
    } else {
      assert.equal(data.errors.length, 0);
      assert.equal(data.results.length, routes.length);
      assert.equal(data.baseline.existing_count, initial.findings.length);
      assert.equal(data.baseline.new_count, name === 'new' ? 1 : 0);
      if (name === 'new') {
        assert.equal(data.baseline.new_findings[0].rule, 'button-name');
        assert.equal(data.baseline.new_findings[0].route, '/demo');
        assert.match(data.baseline.new_findings[0].target, /#new-button/);
      }
    }
    const artifacts = await report(output, stateDir, discoveryPath);
    outcomes.push({ state: name, exit_code: result.code, scanned_pages: data.results.length,
      errors: data.errors.length, existing_count: data.baseline?.existing_count ?? null,
      new_count: data.baseline?.new_count ?? null, new_findings: data.baseline?.new_findings ?? null,
      scan: path.relative(outputDir, output), report: artifacts });
  }
  const evidence = { evidence_kind: 'real-browser-synthetic-fixture', observed_at: new Date().toISOString(),
    runtime: process.version, axe_version: initial.axe_version, browser_version: initial.browser_version,
    sandbox: fixtureNoSandbox ? 'explicit trusted-fixture override' : 'enabled', source_files_sha256: Object.fromEntries([
      'scripts/test-baseline-demo.mjs', 'a11y-audit/scripts/discover.js',
      'a11y-audit/scripts/scan.js', 'a11y-audit/scripts/report.js',
    ].map(file => [file, sha(path.join(root, file))])),
    discovery: 'discovery.json', discovered_pages: discovery.totalPages,
    selected_pages: discovery.selectedPages, discovery_sha256: discoveryDigest,
    candidate_baseline: 'candidate-baseline.json', candidate_baseline_sha256: baselineDigest,
    initial_scan: 'initial/scan.json', initial_report: initialReport, initial_findings: initial.findings,
    outcomes, limitations: ['Synthetic local fixture, not adoption or production-baseline acceptance.',
      'No manual, assistive-technology, authenticated-state or external-provider evaluation.',
      'Generated report recommendations are not evidence that manual testing occurred.'] };
  fs.writeFileSync(path.join(outputDir, 'evidence.json'), JSON.stringify(evidence, null, 2) + '\n');
  console.log(JSON.stringify({ ...evidence, artifact_directory: outputDir }));
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
}
