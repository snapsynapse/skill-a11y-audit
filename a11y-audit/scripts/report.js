#!/usr/bin/env node
/*
skill_bundle: a11y-audit
file_role: script
version: 10
version_date: 2026-11-30
previous_version: 9
change_summary: >
  Qualifies shared-pattern claims and summarizes recorded scan evidence without inferring coverage.
*/

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
// The guide pins report.js itself. Bind the imported executable before require;
// scan.js verifies its own local executable dependencies before loading them.
const SCAN_SHA256 = '513fc335e11f22671da6b280c50d61cc1c5531e7bd3d9f9a83821fc4da4ee8e8';
const scanPath = path.join(__dirname, 'scan.js');
const scanHash = crypto.createHash('sha256').update(fs.readFileSync(scanPath)).digest('hex');
if (scanHash !== SCAN_SHA256) throw new Error('Report dependency integrity mismatch: scan.js');
const { buildAuditEvidence } = require('./scan.js');

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) { args[key] = true; continue; }
    args[key] = next;
    i += 1;
  }
  return args;
}

// ---------------------------------------------------------------------------
// Standards data (criteria matrices live in references/standards/*.json)
// ---------------------------------------------------------------------------

// Criteria matrices are data, not code, so a standards revision is a JSON
// file rather than a script rewrite. wcag21-aa stays the default: the ADA
// Title II final rule and EN 301 549 V3.2.1 both cite WCAG 2.1 AA.
const STANDARDS_DIR = path.join(__dirname, '..', 'references', 'standards');
const DEFAULT_STANDARD = 'wcag21-aa';
const REPORT_VERSION = 7;
const OUTPUT_SCHEMA_VERSION = 1;

function listStandards() {
  try {
    return fs.readdirSync(STANDARDS_DIR)
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.replace(/\.json$/, ''))
      .sort();
  } catch {
    return [];
  }
}

function loadStandard(id) {
  if (!/^[a-z0-9][a-z0-9.-]*$/.test(id)) {
    throw new Error(`Invalid standard id: ${id}. Available: ${listStandards().join(', ')}`);
  }
  const file = path.join(STANDARDS_DIR, `${id}.json`);
  if (!fs.existsSync(file)) {
    throw new Error(`Unknown standard: ${id}. Available: ${listStandards().join(', ')}`);
  }
  const std = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!std.id || !std.name || !Array.isArray(std.criteria) || std.criteria.length === 0) {
    throw new Error(`Malformed standard file: ${file} (requires id, name, non-empty criteria)`);
  }
  for (const c of std.criteria) {
    if (typeof c.sc !== 'string' || typeof c.name !== 'string' || typeof c.level !== 'string') {
      throw new Error(`Malformed criterion in ${file}: ${JSON.stringify(c)}`);
    }
  }
  return std;
}

// axe tag → WCAG SC mapping. Tags like "wcag111" map to "1.1.1".
function axeTagToSC(tag) {
  const m = tag.match(/^wcag(\d)(\d)(\d+)$/);
  if (!m) return null;
  return `${m[1]}.${m[2]}.${m[3]}`;
}

// ---------------------------------------------------------------------------
// Data aggregation
// ---------------------------------------------------------------------------

function aggregateScan(scanData) {
  const violationMap = new Map();   // ruleId → merged violation
  const passTags = new Set();
  const failTags = new Set();
  const incompleteTags = new Set();
  const inapplicableTags = new Set();
  const pageUrls = [];

  for (const result of scanData.results) {
    pageUrls.push(result.url);
    const axe = result.axe;

    // Violations — full detail, merge across pages
    for (const v of axe.violations || []) {
      if (!violationMap.has(v.id)) {
        violationMap.set(v.id, {
          rule: v.id,
          impact: v.impact,
          description: v.description,
          help: v.help,
          helpUrl: v.helpUrl,
          tags: v.tags || [],
          pages: [],
          nodes: [],
          instances: 0,
        });
      }
      const entry = violationMap.get(v.id);
      entry.pages.push(result.url);
      for (const n of v.nodes || []) {
        entry.nodes.push({ ...n, page: result.url });
        entry.instances += 1;
      }
      for (const t of v.tags || []) failTags.add(t);
    }

    // Passes — tags only
    for (const p of axe.passes || []) {
      for (const t of p.tags || []) passTags.add(t);
    }

    // Inapplicable — tags only
    for (const ia of axe.inapplicable || []) {
      for (const t of ia.tags || []) inapplicableTags.add(t);
    }

    for (const item of axe.incomplete || []) {
      for (const tag of item.tags || []) incompleteTags.add(tag);
    }
  }

  return { violationMap, passTags, failTags, incompleteTags, inapplicableTags, pageUrls };
}

// ---------------------------------------------------------------------------
// Shared-template detection (pages with identical violation fingerprints)
// ---------------------------------------------------------------------------

function detectSharedTemplates(scanData, discoverData) {
  // Build per-page violation fingerprint: sorted rule IDs + impact
  const pageFingerprints = new Map();
  for (const result of scanData.results) {
    const rules = (result.axe.violations || [])
      .map((v) => `${v.id}:${v.impact}`)
      .sort();
    const fp = rules.length > 0 ? rules.join('|') : '__clean__';
    pageFingerprints.set(result.url, fp);
  }

  // Group pages by fingerprint
  const fpGroups = new Map();
  for (const [url, fp] of pageFingerprints) {
    if (!fpGroups.has(fp)) fpGroups.set(fp, []);
    fpGroups.get(fp).push(url);
  }

  // Cross-reference with discover groups to find template patterns sharing issues
  const sharedTemplates = [];
  if (discoverData) {
    // Build URL → template pattern lookup
    const urlToPattern = new Map();
    for (const g of discoverData.groups) {
      for (const url of g.selected) {
        urlToPattern.set(url, g.pattern);
      }
    }

    for (const [fp, urls] of fpGroups) {
      if (urls.length < 2) continue;
      const patterns = [...new Set(urls.map((u) => urlToPattern.get(u) || 'unknown'))];
      const rules = fp === '__clean__' ? [] : fp.split('|').map((r) => r.split(':')[0]);
      sharedTemplates.push({
        patterns,
        pages: urls,
        fingerprint: fp === '__clean__' ? 'no violations' : fp,
        rules,
      });
    }
  }

  return sharedTemplates;
}

// ---------------------------------------------------------------------------
// WCAG automation evidence matrix
// ---------------------------------------------------------------------------

function buildMatrix(criteria, passTags, failTags, inapplicableTags) {
  const matrix = {};
  for (const criterion of criteria) {
    const scTag = `wcag${criterion.sc.replace(/\./g, '')}`;
    if (failTags.has(scTag)) {
      matrix[criterion.sc] = 'fail';
    } else if (passTags.has(scTag)) {
      matrix[criterion.sc] = 'pass';
    } else if (inapplicableTags.has(scTag)) {
      matrix[criterion.sc] = 'not-applicable';
    } else {
      matrix[criterion.sc] = 'manual';
    }
  }
  return matrix;
}

function buildCriterionReview(criteria, failTags, incompleteTags) {
  const review = {};
  for (const criterion of criteria) {
    const scTag = `wcag${criterion.sc.replace(/\./g, '')}`;
    if (!failTags.has(scTag) && incompleteTags.has(scTag)) {
      review[criterion.sc] = 'needs-review';
    }
  }
  return review;
}

// ---------------------------------------------------------------------------
// Color-contrast detail extraction
// ---------------------------------------------------------------------------

function extractContrastDetails(violationMap) {
  const cc = violationMap.get('color-contrast');
  if (!cc) return null;
  return cc.nodes.map((n) => {
    const data = n.any && n.any[0] && n.any[0].data;
    return {
      selector: (n.target || [])[0] || n.html,
      page: n.page,
      fgColor: data ? data.fgColor : null,
      bgColor: data ? data.bgColor : null,
      contrastRatio: data ? data.contrastRatio : null,
      expectedRatio: data ? data.expectedContrastRatio : null,
      fontSize: data ? data.fontSize : null,
      fontWeight: data ? data.fontWeight : null,
    };
  });
}

// ---------------------------------------------------------------------------
// Markdown safety
// ---------------------------------------------------------------------------

function normalizeCell(value) {
  return String(value ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '\\|')
    .replace(/`/g, '\\`')
    .trim();
}

function escapeInlineCode(value) {
  return String(value ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/`/g, '\\`')
    .replace(/\|/g, '\\|')
    .trim();
}

function escapeLinkLabel(value) {
  return normalizeCell(value).replace(/([\[\]])/g, '\\$1');
}

function safeMarkdownUrl(value) {
  try {
    const url = new URL(String(value));
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
  } catch { /* fall through */ }
  return null;
}

function pathnameOrDash(value) {
  try {
    return new URL(value).pathname || '/';
  } catch {
    return '-';
  }
}

// ---------------------------------------------------------------------------
// Impact summary
// ---------------------------------------------------------------------------

function buildSummary(violationMap) {
  const summary = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  for (const v of violationMap.values()) {
    const impact = ['critical', 'serious', 'moderate', 'minor'].includes(v.impact)
      ? v.impact
      : null;
    if (impact) summary[impact] += v.instances;
  }
  return summary;
}

// Keep unknown source metadata explicit. A report cannot reconstruct a scan's
// selected gate mode or runtime from findings or a baseline comparison alone.
function buildEvidenceSummary(scanData, discoverData, matrix, auditEvidence) {
  const count = value => Number.isInteger(value) && value >= 0 ? value : null;
  const text = value => typeof value === 'string' && value.length > 0 ? value : null;
  const baseline = scanData.baseline && typeof scanData.baseline === 'object'
    ? scanData.baseline : null;
  return {
    requested_pages: Array.isArray(scanData.urls) ? scanData.urls.length : null,
    discovered_pages: count(discoverData?.totalPages),
    selected_pages: count(discoverData?.selectedPages),
    scanned_pages: scanData.results.length,
    page_errors: Array.isArray(scanData.errors) ? scanData.errors.length : null,
    gate_mode: text(scanData.gate?.mode),
    gate_status: text(scanData.gate?.status),
    baseline_comparison: baseline ? {
      accepted: count(baseline.baseline_count),
      existing: count(baseline.existing_count),
      new: count(baseline.new_count),
      resolved: count(baseline.resolved_count),
      axe_version: text(baseline.baseline_axe_version),
    } : null,
    baseline_identity: 'rule + normalized pathname + normalized axe target; excludes origin, query and named interaction state',
    axe_version: text(scanData.axe_version),
    browser_adapter: text(scanData.browser),
    browser_adapter_version: text(scanData.browser_version),
    scan_node_version: text(scanData.node_version),
    incomplete_candidates: count(auditEvidence.incomplete.counts.total),
    criteria_needing_review: Object.values(matrix).filter(value => value === 'manual' || value === 'needs-review').length,
    untested_scope: 'Pages and interaction states outside the recorded scan are untested by this evidence; manual and assistive-technology evaluation is not established.',
  };
}

// ---------------------------------------------------------------------------
// JSON output (per output-schema.json)
// ---------------------------------------------------------------------------

function buildJson(opts) {
  const { date, pageUrls, violationMap, matrix, criterionReview, lighthouse, runtimeUrl, expectedUrl, axeVersion, standard, auditEvidence, acceptance, evidenceSummary } = opts;
  const violations = [];
  for (const v of violationMap.values()) {
    const wcag = v.tags.map(axeTagToSC).filter(Boolean);
    violations.push({
      rule: v.rule,
      impact: v.impact,
      wcag: [...new Set(wcag)],
      pages: [...new Set(v.pages)],
      instances: v.instances,
    });
  }
  const json = {
    schema_version: OUTPUT_SCHEMA_VERSION,
    date,
    tool: `a11y-audit report.js v${REPORT_VERSION}`,
    standard: standard ? { id: standard.id, name: standard.name } : undefined,
    pages: pageUrls,
    lighthouse: lighthouse || { status: 'skipped', reason: 'Not run by report.js' },
    summary: buildSummary(violationMap),
    violations,
    matrix,
    audit_evidence: auditEvidence,
    evidence_summary: evidenceSummary,
  };
  if (expectedUrl) json.expected_url = expectedUrl;
  if (runtimeUrl) json.runtime_url = runtimeUrl;
  if (axeVersion) json.axe_version = axeVersion;
  if (acceptance) json.acceptance = acceptance;
  if (Object.keys(criterionReview).length > 0) json.criterion_review = criterionReview;
  return json;
}

// ---------------------------------------------------------------------------
// Delta comparison
// ---------------------------------------------------------------------------

function computeDelta(currentViolationMap, previousJson, currentAxeVersion) {
  if (!previousJson || !previousJson.violations) return null;

  // axe-core rule sets change between releases: a rule appearing or
  // disappearing across versions is not evidence the site changed. Surface
  // the version pair so the report can qualify cross-version comparisons.
  const previousAxeVersion = typeof previousJson.axe_version === 'string' ? previousJson.axe_version : null;
  const axeVersionMismatch = previousAxeVersion && currentAxeVersion
    ? previousAxeVersion !== currentAxeVersion
    : null; // unknown — at least one audit did not record its axe version

  const prevMap = new Map();
  for (const v of previousJson.violations) {
    prevMap.set(v.rule, {
      ...v,
      pages: [...new Set(v.pages || [])].sort(),
    });
  }

  const fixed = [];      // rules in previous but not current
  const newRules = [];   // rules in current but not previous
  const changed = [];    // rules in both but instance count changed
  const unchanged = [];  // same rule, same count

  const diffPages = (previousPages, currentPages) => {
    const previousSet = new Set(previousPages);
    const currentSet = new Set(currentPages);
    return {
      added: currentPages.filter((page) => !previousSet.has(page)),
      removed: previousPages.filter((page) => !currentSet.has(page)),
    };
  };

  for (const [rule, prev] of prevMap) {
    if (!currentViolationMap.has(rule)) {
      fixed.push({ rule, impact: prev.impact, previousInstances: prev.instances });
    }
  }

  for (const [rule, curr] of currentViolationMap) {
    const prev = prevMap.get(rule);
    const currentPages = [...new Set(curr.pages || [])].sort();
    if (!prev) {
      newRules.push({ rule, impact: curr.impact, instances: curr.instances, pages: currentPages });
    } else {
      const pageDelta = diffPages(prev.pages || [], currentPages);
      const pagesChanged = pageDelta.added.length > 0 || pageDelta.removed.length > 0;
      if (curr.instances !== prev.instances || pagesChanged) {
      changed.push({
        rule,
        impact: curr.impact,
        previousInstances: prev.instances,
        currentInstances: curr.instances,
        delta: curr.instances - prev.instances,
        previousPages: prev.pages || [],
        currentPages,
        addedPages: pageDelta.added,
        removedPages: pageDelta.removed,
      });
      } else {
        unchanged.push({ rule, impact: curr.impact, instances: curr.instances, pages: currentPages });
      }
    }
  }

  const prevTotal = previousJson.violations.reduce((sum, v) => sum + v.instances, 0);
  const currTotal = [...currentViolationMap.values()].reduce((sum, v) => sum + v.instances, 0);

  return {
    previousDate: previousJson.date,
    previousPages: previousJson.pages ? previousJson.pages.length : null,
    previousAxeVersion,
    currentAxeVersion: currentAxeVersion || null,
    axeVersionMismatch,
    fixed,
    newRules,
    changed,
    unchanged,
    previousTotal: prevTotal,
    currentTotal: currTotal,
    netDelta: currTotal - prevTotal,
  };
}

// ---------------------------------------------------------------------------
// Remediation hints for common axe rules
// ---------------------------------------------------------------------------

const REMEDIATION_HINTS = {
  'landmark-one-main': 'Wrap the primary content area in a `<main>` element. This also resolves most `region` violations.',
  'region': 'Ensure all page content is inside a landmark region (`<main>`, `<nav>`, `<header>`, `<footer>`, or `role="..."`).',
  'color-contrast': 'Increase contrast ratio to ≥4.5:1 for normal text or ≥3:1 for large text. See Color Contrast Details below.',
  'dlitem': '`<dt>` and `<dd>` elements must be direct children of a `<dl>`. Wrap definition list items in `<dl>` or remove stray items.',
  'nested-interactive': 'Interactive elements (buttons, links) must not be nested inside other interactive elements. Flatten the hierarchy.',
  'image-alt': 'Add descriptive `alt` attributes to `<img>` elements. Use `alt=""` for purely decorative images.',
  'button-name': 'Buttons must have discernible text. Add visible text, `aria-label`, or `aria-labelledby`.',
  'link-name': 'Links must have discernible text. Add visible text content or `aria-label`.',
  'label': 'Form inputs must have associated labels via `<label for="...">`, `aria-label`, or `aria-labelledby`.',
  'html-has-lang': 'Add a `lang` attribute to the `<html>` element (e.g., `<html lang="en">`).',
  'document-title': 'Add a descriptive `<title>` element inside `<head>`.',
  'list': 'Ensure `<li>` elements are direct children of `<ul>` or `<ol>`. Do not place non-list content directly inside list containers.',
  'heading-order': 'Heading levels should increase by one (h1 → h2 → h3). Do not skip levels.',
  'aria-allowed-attr': 'Remove ARIA attributes that are not valid for the element\'s role.',
  'aria-required-attr': 'Add missing required ARIA attributes for the element\'s role.',
  'duplicate-id': 'Ensure all `id` attribute values are unique within the page.',
  'meta-viewport': 'Do not use `maximum-scale=1` or `user-scalable=no` in the viewport meta tag.',
  'tabindex': 'Avoid `tabindex` values greater than 0. Use `tabindex="0"` or `tabindex="-1"` only.',
};

// ---------------------------------------------------------------------------
// Markdown output (per output-contract.md section order)
// ---------------------------------------------------------------------------

function buildMarkdown(opts) {
  const { date, projectName, pageUrls, violationMap, matrix, summary, contrastDetails, lighthouse, runtimeUrl, expectedUrl, discoverData, sharedTemplates, delta, standard, auditEvidence, acceptance, evidenceSummary } = opts;
  const lines = [];
  const ln = (s = '') => lines.push(s);

  // 1. Header
  ln('# Accessibility Audit Report');
  ln();
  ln('## Header');
  ln();
  ln('| Field | Value |');
  ln('|---|---|');
  ln(`| Project | ${normalizeCell(projectName)} |`);
  ln(`| Date | ${date} |`);
  ln(`| Standards | ${normalizeCell(standard.name)} |`);
  ln(`| Tool Version | axe-core (via scan.js); report.js v${REPORT_VERSION} |`);
  if (runtimeUrl && expectedUrl && runtimeUrl !== expectedUrl) {
    ln(`| Runtime URL | ${normalizeCell(runtimeUrl)} (expected ${normalizeCell(expectedUrl)}) |`);
  }
  ln();

  ln('### Evidence Summary');
  ln();
  ln('| Recorded evidence | Value |');
  ln('|---|---|');
  const known = value => value === null ? 'Unknown / not supplied' : normalizeCell(value);
  ln(`| Requested / discovered / selected / scanned pages | ${known(evidenceSummary.requested_pages)} / ${known(evidenceSummary.discovered_pages)} / ${known(evidenceSummary.selected_pages)} / ${evidenceSummary.scanned_pages} |`);
  ln(`| Page errors | ${known(evidenceSummary.page_errors)} |`);
  ln(`| Recorded gate policy / result | ${known(evidenceSummary.gate_mode)} / ${known(evidenceSummary.gate_status)} |`);
  const baseline = evidenceSummary.baseline_comparison;
  ln(`| Baseline comparison | ${baseline ? `accepted ${known(baseline.accepted)}; existing ${known(baseline.existing)}; new ${known(baseline.new)}; resolved ${known(baseline.resolved)}; baseline axe ${known(baseline.axe_version)}` : 'Not recorded'} |`);
  ln(`| Baseline identity | ${normalizeCell(evidenceSummary.baseline_identity)} |`);
  ln(`| axe-core / browser adapter / adapter package / scan Node.js | ${known(evidenceSummary.axe_version)} / ${known(evidenceSummary.browser_adapter)} / ${known(evidenceSummary.browser_adapter_version)} / ${known(evidenceSummary.scan_node_version)} |`);
  ln(`| Incomplete candidate instances | ${known(evidenceSummary.incomplete_candidates)}; review candidates, not confirmed violations |`);
  ln(`| Criteria needing review | ${evidenceSummary.criteria_needing_review}; automated evidence does not establish human completion |`);
  ln();
  ln(normalizeCell(evidenceSummary.untested_scope));
  ln();
  ln('A baseline comparison does not establish the selected gate mode. Browser adapter package version is not the actual Chromium version. Use the raw scanner JSON for per-target findings and failures.');
  ln();
  if (evidenceSummary.page_errors > 0) {
    ln('**Required-page errors are recorded. This report is partial evidence, not a clean scan; a recorded gate result does not waive those errors.**');
    ln();
  }

  // 2. Executive Summary
  ln('## Executive Summary');
  ln();
  const total = auditEvidence.violations.counts.total;
  const ruleCount = violationMap.size;
  ln(`${normalizeCell(projectName)} was audited across ${pageUrls.length} page(s). Automated scanning found **${total} issue instance(s)** across **${ruleCount} rule(s)**.`);
  ln();
  ln(`| Impact | Instances |`);
  ln('|---|---|');
  for (const level of ['critical', 'serious', 'moderate', 'minor']) {
    if (summary[level] > 0) ln(`| ${level} | ${summary[level]} |`);
  }
  if (auditEvidence.violations.counts.unknown > 0) {
    ln(`| unknown | ${auditEvidence.violations.counts.unknown} |`);
  }
  ln();
  if (acceptance && acceptance.mode === 'major') {
    const label = acceptance.status.toUpperCase();
    ln(`**Automated major-findings gate: ${label}.** Critical and serious standards findings block; moderate, minor, and explicitly best-practice-only findings remain reported and nonblocking.`);
    ln();
    if (acceptance.status === 'pass') {
      ln('This is a scoped automated pass. It is not a claim of full accessibility or standards conformance.');
      ln();
    } else if (acceptance.status === 'inconclusive') {
      ln(`The scan cannot claim a pass until these signals are adjudicated: ${acceptance.reasons.join(', ')}.`);
      ln();
    }
  }
  const incompleteCounts = auditEvidence.incomplete.counts;
  if (incompleteCounts.total > 0) {
    ln(`axe reported **${incompleteCounts.total} incomplete candidate instance(s)** requiring review (${incompleteCounts.critical} critical, ${incompleteCounts.serious} serious, ${incompleteCounts.moderate} moderate, ${incompleteCounts.minor} minor, ${incompleteCounts.unknown} unknown impact). These are review candidates, not confirmed violations.`);
    ln();
  }
  if (lighthouse && lighthouse.status === 'skipped') {
    ln(`Lighthouse was skipped: ${normalizeCell(lighthouse.reason)}.`);
    ln();
  }

  // 3. Automated Scan Results
  ln('## Automated Scan Results');
  ln();
  ln('### Pages Scanned');
  ln();
  for (const url of pageUrls) ln(`- ${normalizeCell(url)}`);
  ln();
  if (violationMap.size === 0) {
    ln('No automated violations found.');
    ln();
  } else {
    ln('### Findings by Rule');
    ln();
    ln('| Rule | Impact | Instances | Pages | WCAG |');
    ln('|---|---|---|---|---|');
    for (const v of violationMap.values()) {
      const wcag = v.tags.map(axeTagToSC).filter(Boolean);
      const wcagStr = [...new Set(wcag)].map((sc) => `SC ${sc}`).join(', ') || '-';
      const pageCount = new Set(v.pages).size;
      const label = escapeLinkLabel(v.rule);
      const href = safeMarkdownUrl(v.helpUrl);
      const ruleCell = href ? `[${label}](${href})` : label;
      ln(`| ${ruleCell} | ${normalizeCell(v.impact)} | ${v.instances} | ${pageCount} | ${normalizeCell(wcagStr)} |`);
    }
    ln();

    // Remediation hints for detected rules
    const hints = [...violationMap.values()]
      .filter((v) => REMEDIATION_HINTS[v.rule])
      .sort((a, b) => {
        const order = { critical: 0, serious: 1, moderate: 2, minor: 3 };
        return (order[a.impact] ?? 4) - (order[b.impact] ?? 4);
      });
    if (hints.length > 0) {
      ln('### Quick Fixes');
      ln();
      for (const v of hints) {
        ln(`- **${normalizeCell(v.rule)}** (${normalizeCell(v.impact)}, ${v.instances} instances): ${normalizeCell(REMEDIATION_HINTS[v.rule])}`);
      }
      ln();
    }
  }

  // Color-contrast detail
  if (contrastDetails && contrastDetails.length > 0) {
    ln('### Color Contrast Details');
    ln();
    ln('| Selector | Page | Ratio | Expected | FG | BG |');
    ln('|---|---|---|---|---|---|');
    for (const d of contrastDetails) {
      const ratio = d.contrastRatio ? d.contrastRatio.toFixed(2) : '-';
      const expected = d.expectedRatio ? `${d.expectedRatio}:1` : '-';
      const page = d.page ? pathnameOrDash(d.page) : '-';
      ln(`| \`${escapeInlineCode(d.selector)}\` | ${normalizeCell(page)} | ${normalizeCell(`${ratio}:1`)} | ${normalizeCell(expected)} | ${normalizeCell(d.fgColor || '-')} | ${normalizeCell(d.bgColor || '-')} |`);
    }
    ln();
  }

  // 4. Automated Evidence Matrix (criteria from the configured standard)
  const hasClauses = standard.criteria.some((c) => c.clause);
  ln(`## ${normalizeCell(standard.matrixTitle || `${standard.name} Automated Evidence Matrix`)}`);
  ln();
  ln('> This records automated evidence only. A pass means the configured automated checks found no failure; it does not establish conformance.');
  ln();
  let currentPrinciple = '';
  if (hasClauses) {
    ln('| Clause | SC | Name | Level | Automated status |');
    ln('|---|---|---|---|---|');
  } else {
    ln('| SC | Name | Level | Automated status |');
    ln('|---|---|---|---|');
  }
  for (const c of standard.criteria) {
    if (c.principle !== currentPrinciple) {
      currentPrinciple = c.principle;
      ln(hasClauses ? `| **${c.principle}** | | | | |` : `| **${c.principle}** | | | |`);
    }
    const status = matrix[c.sc] || 'manual';
    const icon = status === 'pass' ? 'Pass' : status === 'fail' ? '**Fail**' : status === 'needs-review' ? '**Needs review**' : status === 'not-applicable' ? 'N/A' : 'Manual';
    const row = `| SC ${c.sc} | ${c.name} | ${c.level} | ${icon} |`;
    ln(hasClauses ? `| ${normalizeCell(c.clause || '-')} ${row}` : row);
  }
  ln();

  // 5. Delta from Previous Audit
  if (delta) {
    ln('## Delta from Previous Audit');
    ln();
    ln(`Compared against audit from ${normalizeCell(delta.previousDate)}${delta.previousPages ? ` (${delta.previousPages} pages)` : ''}.`);
    ln();
    if (delta.axeVersionMismatch === true) {
      ln(`> **Caution:** axe-core version changed between audits (${normalizeCell(delta.previousAxeVersion)} → ${normalizeCell(delta.currentAxeVersion)}). Rule-set differences between axe-core releases can appear as new or fixed rules. Treat cross-version deltas as advisory, not as evidence of site regressions or fixes.`);
      ln();
    } else if (!delta.previousAxeVersion && delta.currentAxeVersion) {
      ln(`> **Note:** The previous audit did not record its axe-core version (current run: ${normalizeCell(delta.currentAxeVersion)}). This comparison assumes an unchanged rule set.`);
      ln();
    }
    ln(`| Metric | Previous | Current | Change |`);
    ln('|---|---|---|---|');
    const sign = (n) => n > 0 ? `+${n}` : `${n}`;
    ln(`| Total instances | ${delta.previousTotal} | ${delta.currentTotal} | ${sign(delta.netDelta)} |`);
    ln();

    if (delta.fixed.length > 0) {
      ln('**Fixed** (no longer detected):');
      ln();
      for (const f of delta.fixed) {
        ln(`- ~~${normalizeCell(f.rule)}~~ (${normalizeCell(f.impact)}, was ${f.previousInstances} instances)`);
      }
      ln();
    }

    if (delta.newRules.length > 0) {
      ln('**New** (not in previous audit):');
      ln();
      for (const n of delta.newRules) {
        ln(`- **${normalizeCell(n.rule)}** (${normalizeCell(n.impact)}, ${n.instances} instances)`);
      }
      ln();
    }

    if (delta.changed.length > 0) {
      ln('**Changed**:');
      ln();
      for (const c of delta.changed) {
        const direction = c.delta > 0 ? '↑' : '↓';
        const pageNotes = [];
        if ((c.addedPages || []).length > 0) pageNotes.push(`added pages: ${c.addedPages.map(normalizeCell).join(', ')}`);
        if ((c.removedPages || []).length > 0) pageNotes.push(`removed pages: ${c.removedPages.map(normalizeCell).join(', ')}`);
        const pageSuffix = pageNotes.length > 0 ? `; ${pageNotes.join('; ')}` : '';
        ln(`- ${normalizeCell(c.rule)}: ${c.previousInstances} → ${c.currentInstances} (${direction}${Math.abs(c.delta)})${pageSuffix}`);
      }
      ln();
    }

    if (delta.unchanged.length > 0) {
      ln(`**Unchanged**: ${delta.unchanged.map((u) => normalizeCell(u.rule)).join(', ')}`);
      ln();
    }
  }

  // 6. Project-Specific Standard — placeholder
  // Omitted per output-contract.md: "Omit sections that are truly empty"

  // 7. Manual Testing Recommendations — placeholder for LLM
  ln('## Manual Testing Recommendations');
  ln();
  ln('<!-- report.js: This section should be populated by the auditing agent -->');
  ln('<!-- based on Phase 4 manual check guidance, which requires reasoning -->');
  ln('<!-- about the specific findings pattern. -->');
  ln();

  // 8. Remediation Priority
  ln('## Remediation Priority');
  ln();
  if (violationMap.size === 0) {
    ln('No violations to prioritize.');
  } else {
    ln('| Priority | Rule | Impact | Instances | WCAG |');
    ln('|---|---|---|---|---|');
    const sorted = [...violationMap.values()].sort((a, b) => {
      const order = { critical: 0, serious: 1, moderate: 2, minor: 3 };
      return (order[a.impact] ?? 4) - (order[b.impact] ?? 4);
    });
    sorted.forEach((v, i) => {
      const wcag = v.tags.map(axeTagToSC).filter(Boolean);
      const wcagStr = [...new Set(wcag)].map((sc) => `SC ${sc}`).join(', ') || '-';
      ln(`| P${Math.min(i, 3)} | ${normalizeCell(v.rule)} | ${normalizeCell(v.impact)} | ${v.instances} | ${normalizeCell(wcagStr)} |`);
    });
  }
  ln();

  // 9. Issues Created — placeholder
  ln('## Issues Created');
  ln();
  ln('Issue creation was not executed by the report generator.');
  ln();

  // 10. Methodology
  ln('## Methodology');
  ln();
  ln('| Field | Value |');
  ln('|---|---|');
  ln(`| Scan Date | ${date} |`);
  ln(`| Pages Scanned | ${pageUrls.length} |`);
  ln(`| Viewport | 1280 x 800 |`);
  ln(`| Browser | Headless Chromium (Puppeteer) |`);
  ln(`| Scanner | axe-core via scan.js |`);
  if (lighthouse && lighthouse.status === 'skipped') {
    ln(`| Lighthouse | Skipped: ${normalizeCell(lighthouse.reason)} |`);
  }
  if (runtimeUrl) ln(`| Runtime URL | ${normalizeCell(runtimeUrl)} |`);
  if (expectedUrl && runtimeUrl !== expectedUrl) ln(`| Expected URL | ${normalizeCell(expectedUrl)} |`);
  ln();

  // Sampling strategy (when discover.js was used)
  if (discoverData) {
    ln('### Sampling Strategy');
    ln();
    const originNote = discoverData.discoveredOrigins && discoverData.discoveredOrigins.length > 0
      ? ` Origins: ${discoverData.discoveredOrigins.map(normalizeCell).join(', ')}.`
      : '';
    ln(`Pages were selected via template-aware sampling (discover.js). ${known(evidenceSummary.discovered_pages)} total pages were classified into ${discoverData.groups.length} template groups; ${known(evidenceSummary.selected_pages)} representative pages were selected and ${pageUrls.length} scan result(s) were recorded.${originNote}`);
    ln();
    ln('| Template Group | Total Pages | Selected | Selection |');
    ln('|---|---|---|---|');
    for (const g of discoverData.groups) {
      const entityLabel = g.entity && g.entity.count ? ` (${g.entity.count} ${g.entity.entityType})` : '';
      ln(`| \`${escapeInlineCode(g.pattern)}\`${normalizeCell(entityLabel)} | ${g.count} | ${g.selected.length} | ${normalizeCell(g.reason)} |`);
    }
    ln();
  }

  // Shared template detection
  if (sharedTemplates && sharedTemplates.length > 0) {
    ln('### Shared Template Patterns');
    ln();
    ln('Sampled pages with matching rule IDs and impacts suggest candidate shared patterns. Matching patterns do not prove a shared source, component or underlying cause. Confirm ownership and rescan the affected scope after a fix; unscanned pages and states remain unverified.');
    ln();
    for (const st of sharedTemplates) {
      const patternList = st.patterns.map((p) => `\`${escapeInlineCode(p)}\``).join(', ');
      if (st.fingerprint === 'no violations') {
        ln(`- **No violations in matching sampled results:** ${patternList}; incomplete checks and unscanned scope still need review.`);
      } else {
        ln(`- **Candidate shared pattern on ${patternList}:** ${st.rules.map(normalizeCell).join(', ')}`);
      }
    }
    ln();
  }

  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main() {
  const args = parseArgs(process.argv.slice(2));
  const inputPath = args.input;
  if (!inputPath) {
    console.error('Usage: report.js --input <scan.json> --output-dir <dir> [--standard <id>] [--project-name <name>] [--expected-url <url>] [--runtime-url <url>] [--discover <discover.json>] [--previous <prior-audit.json>]');
    console.error(`Available standards: ${listStandards().join(', ')} (default: ${DEFAULT_STANDARD})`);
    process.exit(1);
  }

  let standard;
  try {
    standard = loadStandard(typeof args.standard === 'string' ? args.standard : DEFAULT_STANDARD);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  const scanData = JSON.parse(fs.readFileSync(path.resolve(inputPath), 'utf8'));
  const outputDir = path.resolve(args['output-dir'] || process.cwd());
  const projectName = args['project-name'] || 'Project';
  const expectedUrl = args['expected-url'] || null;
  const runtimeUrl = args['runtime-url'] || null;
  const discoverPath = args.discover || null;
  const discoverData = discoverPath ? JSON.parse(fs.readFileSync(path.resolve(discoverPath), 'utf8')) : null;
  const previousPath = args.previous || null;
  const previousJson = previousPath ? JSON.parse(fs.readFileSync(path.resolve(previousPath), 'utf8')) : null;
  const axeVersion = typeof scanData.axe_version === 'string' ? scanData.axe_version : null;
  const date = new Date().toISOString().slice(0, 10);

  // Aggregate
  const { violationMap, passTags, failTags, incompleteTags, inapplicableTags, pageUrls } = aggregateScan(scanData);
  const matrix = buildMatrix(standard.criteria, passTags, failTags, inapplicableTags);
  const criterionReview = buildCriterionReview(standard.criteria, failTags, incompleteTags);
  for (const sc of Object.keys(criterionReview)) matrix[sc] = 'manual';
  const displayMatrix = { ...matrix, ...criterionReview };
  const summary = buildSummary(violationMap);
  const contrastDetails = extractContrastDetails(violationMap);
  const lighthouse = scanData.results[0]?.lighthouse || { status: 'skipped', reason: 'Not available' };

  // Shared template detection
  const sharedTemplates = discoverData ? detectSharedTemplates(scanData, discoverData) : [];

  // Delta comparison
  const delta = previousJson ? computeDelta(violationMap, previousJson, axeVersion) : null;

  // Generate outputs
  const auditEvidence = scanData.audit_evidence || buildAuditEvidence(scanData.results);
  const acceptance = scanData.gate || null;
  const evidenceSummary = buildEvidenceSummary(scanData, discoverData, displayMatrix, auditEvidence);
  const mdOpts = { date, projectName, pageUrls, violationMap, matrix: displayMatrix, summary, contrastDetails, lighthouse, runtimeUrl, expectedUrl, discoverData, sharedTemplates, delta, standard, auditEvidence, acceptance, evidenceSummary };
  const markdown = buildMarkdown(mdOpts);
  const json = buildJson({ date, pageUrls, violationMap, matrix, criterionReview, lighthouse, runtimeUrl, expectedUrl, axeVersion, standard, auditEvidence, acceptance, evidenceSummary });
  if (discoverData) {
    json.sampling = {
      source: discoverData.source,
      originPolicy: discoverData.originPolicy || null,
      discoveredOrigins: discoverData.discoveredOrigins || [],
      blockedFetches: discoverData.blockedFetches || [],
      totalPages: discoverData.totalPages,
      selectedPages: discoverData.selectedPages,
      groups: discoverData.groups.map((g) => ({
        pattern: g.pattern,
        count: g.count,
        scanned: g.selected.length,
        entity: g.entity || null,
      })),
    };
  }
  if (sharedTemplates && sharedTemplates.length > 0) {
    json.sharedTemplates = sharedTemplates.map((st) => ({
      patterns: st.patterns,
      rules: st.rules,
      pageCount: st.pages.length,
    }));
  }
  if (delta) {
    json.delta = {
      previousDate: delta.previousDate,
      previousAxeVersion: delta.previousAxeVersion,
      currentAxeVersion: delta.currentAxeVersion,
      axeVersionMismatch: delta.axeVersionMismatch,
      previousTotal: delta.previousTotal,
      currentTotal: delta.currentTotal,
      netDelta: delta.netDelta,
      fixed: delta.fixed.map((f) => f.rule),
      newRules: delta.newRules.map((n) => n.rule),
      changed: delta.changed.map((c) => ({
        rule: c.rule,
        delta: c.delta,
        previousPages: c.previousPages,
        currentPages: c.currentPages,
        addedPages: c.addedPages,
        removedPages: c.removedPages,
      })),
    };
  }

  // Write files
  fs.mkdirSync(outputDir, { recursive: true });
  const mdPath = path.join(outputDir, `audit-${date}.md`);
  const jsonPath = path.join(outputDir, `audit-${date}.json`);
  fs.writeFileSync(mdPath, markdown);
  fs.writeFileSync(jsonPath, JSON.stringify(json, null, 2));

  console.log(mdPath);
  console.log(jsonPath);
}

main();
