// Report accuracy at the boundary: synthetic evidence, no browser or network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { buildAuditEvidence, evaluateMajorGate } = require('../a11y-audit/scripts/scan.js');
const Ajv = require('ajv/dist/2020.js');
const addFormats = require('ajv-formats');
const ajv = new Ajv({ allErrors: true });
addFormats(ajv);
const validate = ajv.compile(JSON.parse(fs.readFileSync(path.join(root, 'a11y-audit/references/output-schema.json'))));
const publishedAjv = new Ajv({ allErrors: true });
addFormats(publishedAjv);
const validatePublished = publishedAjv.compile(JSON.parse(fs.readFileSync(path.join(root, 'a11y-audit/evals/fixtures/eval-23/published-audit-v1-schema.json'))));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'a11y-report-evidence-'));
const url = name => `https://example.com/${name}`;
const violation = selector => ({
  id: 'button-name', impact: 'critical', description: 'Missing accessible name',
  help: 'Buttons need names', helpUrl: 'https://example.com/help', tags: ['wcag412'],
  nodes: [{ target: [selector], html: '<button></button>' }],
});
const result = (name, selector) => ({
  url: url(name), axe: { violations: [violation(selector)], passes: [], incomplete: [] },
});
function report(name, scan, discovery) {
  const directory = path.join(temp, name);
  fs.mkdirSync(directory);
  const input = path.join(directory, 'scan.json');
  fs.writeFileSync(input, JSON.stringify(scan));
  const args = [path.join(root, 'a11y-audit/scripts/report.js'), '--input', input, '--output-dir', directory];
  if (discovery) {
    const plan = path.join(directory, 'discover.json');
    fs.writeFileSync(plan, JSON.stringify(discovery));
    args.push('--discover', plan);
  }
  const child = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' });
  assert.equal(child.status, 0, child.stderr);
  const outputs = fs.readdirSync(directory).filter(file => file.startsWith('audit-'));
  const markdown = fs.readFileSync(path.join(directory, outputs.find(file => file.endsWith('.md'))), 'utf8');
  const json = JSON.parse(fs.readFileSync(path.join(directory, outputs.find(file => file.endsWith('.json')))));
  assert.ok(validate(json), ajv.errorsText(validate.errors));
  assert.ok(validatePublished(json), publishedAjv.errorsText(validatePublished.errors));
  return { markdown, json, evidence: json.evidence_summary };
}
try {
  const scan = {
    urls: [url('docs/a'), url('news/b'), url('missing')],
    results: [result('docs/a', '#docs-control'), result('news/b', '#unrelated-control')],
    errors: [{ url: url('missing'), error: 'HTTP 404' }],
    axe_version: '4.12.1', browser: 'puppeteer', browser_version: '25.16.0',
    // Contradictory imported evidence must not suppress recorded errors.
    gate: evaluateMajorGate(buildAuditEvidence([]), []),
  };
  scan.results[0].axe.incomplete = [{ id: 'contrast-review', impact: 'minor', tags: ['wcag143'], nodes: [{ target: ['#docs-control'] }] }];
  scan.results[0].axe.passes = [{ id: 'contrast-pass', tags: ['wcag143'] }];
  const discovery = {
    source: 'fixture', totalPages: 9, selectedPages: 3,
    groups: [
      { pattern: 'docs/*', count: 5, selected: [url('docs/a')], reason: 'fixture' },
      { pattern: 'news/*', count: 3, selected: [url('news/b')], reason: 'fixture' },
      { pattern: 'missing', count: 1, selected: [url('missing')], reason: 'fixture' },
    ],
  };
  const detailed = report('partial-scope', scan, discovery);
  assert.deepEqual([
    detailed.evidence.requested_pages, detailed.evidence.discovered_pages,
    detailed.evidence.selected_pages, detailed.evidence.scanned_pages,
    detailed.evidence.page_errors, detailed.evidence.incomplete_candidates,
  ], [3, 9, 3, 2, 1, 1]);
  const invalid = structuredClone(detailed.json);
  invalid.evidence_summary.selected_pages = -1;
  assert.equal(validate(invalid), false, 'new summary rejects negative counts');
  assert.equal(detailed.json.summary.critical, 2);
  assert.equal(detailed.json.pages.length, detailed.evidence.scanned_pages);
  assert.equal(detailed.evidence.gate_status, detailed.json.acceptance.status);
  assert.equal(detailed.evidence.browser_adapter_version, '25.16.0');
  assert.equal(detailed.evidence.scan_node_version, null);
  assert.equal(detailed.json.matrix['1.4.3'], 'manual');
  assert.equal(detailed.json.criterion_review['1.4.3'], 'needs-review');
  assert.match(detailed.markdown, /Candidate shared pattern on/);
  assert.match(detailed.markdown, /do not prove a shared source/);
  assert.match(detailed.markdown, /partial evidence, not a clean scan/);
  assert.match(detailed.markdown, /3 representative pages were selected and 2 scan result\(s\) were recorded/);
  assert.match(detailed.markdown, /Incomplete candidate instances \| 1;/);
  assert.doesNotMatch(detailed.markdown, /share the same underlying issues|Fixing the shared template resolves/);
  assert.ok(detailed.markdown.indexOf('### Evidence Summary') < detailed.markdown.indexOf('## Executive Summary'));

  const baseline = report('baseline-not-gate', {
    results: [result('docs/a', '#docs-control')],
    baseline: { baseline_count: 3, existing_count: 1, new_count: 0, resolved_count: 2, baseline_axe_version: '4.12.1' },
  });
  assert.equal(baseline.evidence.gate_mode, null, 'comparison does not prove new-only mode');
  assert.equal(baseline.evidence.gate_status, null);
  assert.equal(baseline.evidence.page_errors, null, 'missing errors is unknown, not zero');
  assert.equal(baseline.evidence.requested_pages, null);
  assert.equal(baseline.evidence.discovered_pages, null);
  assert.equal(baseline.evidence.selected_pages, null);
  assert.equal(baseline.evidence.axe_version, null);
  assert.deepEqual(baseline.evidence.baseline_comparison, { accepted: 3, existing: 1, new: 0, resolved: 2, axe_version: '4.12.1' });
  assert.match(baseline.markdown, /Recorded gate policy \/ result \| Unknown \/ not supplied \/ Unknown \/ not supplied/);
  assert.match(baseline.markdown, /excludes origin, query and named interaction state/);
  assert.doesNotMatch(baseline.markdown, /### Sampling Strategy/);

  const empty = report('explicit-zero', { urls: [], results: [], errors: [] });
  assert.equal(empty.evidence.requested_pages, 0);
  assert.equal(empty.evidence.scanned_pages, 0);
  assert.equal(empty.evidence.page_errors, 0);
  assert.equal(empty.evidence.incomplete_candidates, 0);
  assert.equal(empty.evidence.discovered_pages, null);
  assert.equal(empty.evidence.baseline_comparison, null);
  assert.match(empty.evidence.untested_scope, /manual and assistive-technology evaluation is not established/);
  console.log('PASS report evidence: candidate causes, scope/errors, unknown metadata, policy boundaries and compatible JSON');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
