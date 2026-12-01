# Skill A11y Audit

Retired from public maintenance on November 30, 2026. Sam was the only person running the project. Final release: [v3.4.1](https://github.com/snapsynapse/skill-a11y-audit/releases/tag/v3.4.1). The workflow guidance and companion-tool links below are preserved; a frozen dependency set needs review before continued execution. GitHub archival is separate from this maintenance status.

[![Watch the project record](https://skilla11y.dev/imgs/legacy-poster.jpg)](https://skilla11y.dev/#record-video)
[Skill A11y Audit: for the record](https://skilla11y.dev/#record-video) · [Transcript](https://skilla11y.dev/#transcript)

[![Validate Skill](https://github.com/snapsynapse/skill-a11y-audit/actions/workflows/validate-skill.yml/badge.svg)](https://github.com/snapsynapse/skill-a11y-audit/actions/workflows/validate-skill.yml)
[![Product release](https://img.shields.io/github/v/release/snapsynapse/skill-a11y-audit?filter=v*)](https://github.com/snapsynapse/skill-a11y-audit/releases/latest)
[![skills.sh](https://skills.sh/b/snapsynapse/skill-a11y-audit)](https://skills.sh/snapsynapse/skill-a11y-audit)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Add a rendered-page accessibility regression check after your site build and before PR review.

Skill A11y Audit is for maintainers of documentation, public-information and
content-heavy sites who need to check many routes without making every existing
accessibility finding block every change. It discovers URLs, plans representative
scans, runs axe-core, and compares findings with a human-reviewed baseline.

It is a Node.js CLI and GitHub Action with coding-agent instructions. You can run
it without an AI agent. The browser runner is Puppeteer; axe-core supplies the
accessibility rules.

## Where it goes in your workflow

1. Build and serve your site, locally in CI or at an approved preview URL.
2. Run this tool against the rendered pages: discover routes, review the sample,
   scan representatives, and retain findings and coverage evidence.
3. Review the result with the PR. With `fail-on: new`, new findings fail the gate;
   accepted findings stay visible. Fix the source, rebuild and rescan.
4. Keep component tests, interaction tests and human evaluation alongside this
   check. A passing sample does not establish that the whole site is accessible.

For first adoption, review current findings and commit a candidate baseline
before enabling the new-finding gate. CI never accepts a baseline automatically.
[Follow the first-run and PR walkthrough](WORKFLOW.md), or
[adapt the GitHub Actions starter](#adopt-in-github-actions).

## Is this the check you need?

| What you need today | Start here |
|---|---|
| Representative rendered-page checks across a content site, with reviewed existing debt | This repo: [workflow walkthrough](WORKFLOW.md) |
| Checks inside existing login, dialog or checkout tests | [Playwright plus axe](https://playwright.dev/docs/accessibility-testing) |
| Checks for component variants you already maintain as stories | [Storybook accessibility tests](https://storybook.js.org/docs/writing-tests/accessibility-testing/) |
| A straightforward list of URLs or sitemap scans in CI | [Pa11y CI](https://github.com/pa11y/pa11y-ci) |
| Keyboard, screen-reader, usability or conformance evaluation | [Human evaluation and W3C guidance](https://w3.org/WAI/test-evaluate/) |

You do not need every tool. If your existing test suite already covers the
rendered states and finding policy you need, keep that workflow. This repo adds
value when representative route planning, source-to-surface maps and portable
review evidence solve a gap. [See the companion-tool map](#tools-for-the-other-parts-of-the-workflow).

## See the baseline gate work

A [three-route local browser walkthrough](ops/evidence/2026-11-30-completeness/walkthrough/evidence.json)
kept one existing `image-alt` finding at `/demo` on `#existing-image`. Removing
the accessible name from `#new-button` added one `button-name` finding:

| Page state | Existing findings | New findings | Native exit |
|---|---:|---:|---:|
| Unchanged | 1 | 0 | 0 |
| Button name removed | 1 | 1 | 2 |
| Button name restored | 1 | 0 | 0 |

The new `baseline.new_findings` entry records `button-name`, `/demo`,
`#new-button`, and critical impact. All three comparisons used the same
candidate baseline bytes. The script starts its own disposable local page,
inspects the synthetic finding, and tests the unchanged, new, and restored states.
From a source checkout containing this trial script, use Node.js 22.12.0 or
later and npm. The locked install may download Puppeteer's matching Chrome;
keep the same browser cache for install and scan. Run from the repository root:

Literal
```sh
npm ci --prefix a11y-audit/deps
node scripts/test-baseline-demo.mjs
```
The November 30 walkthrough also discovers and scans three routes and tests a
required-page 404. See the [actual generated report](ops/evidence/2026-11-30-completeness/walkthrough/new/audit-2026-12-01.md),
[raw scan JSON](ops/evidence/2026-11-30-completeness/walkthrough/new/scan.json)
and [aggregated report JSON](ops/evidence/2026-11-30-completeness/walkthrough/new/audit-2026-12-01.json).
Artifact dates are UTC December 1; the local run date was November 30.
Public scan copies redact local home paths; the [export manifest](ops/evidence/public-export.json) records transformations and original/export hashes.

The script's baseline is a synthetic candidate. On a real site, inspect each
rule, route, selector, and impact before a human accepts baseline debt.
`--write-baseline` creates a candidate; the Action never accepts or refreshes
one automatically. The [CI starter](a11y-audit/assets/ci/github-actions/accessibility-audit.yml)
shows how to pin the v3.4.1 Action, serve one built page, compare it
with a reviewed `.a11y-audit/baseline.json`, and retain scan output. A hosted
red/green consumer run has not been claimed for this local example.

A passing regression check means no new findings in the scanned scope.
Existing violations still need remediation; this is not accessibility
conformance certification. `--fail-on major` separately evaluates all current
critical and serious standards findings, including baseline debt. Operational
failures such as a missing page, non-HTML response, browser setup failure, or
incomplete required sitemap fail regardless of finding gate mode. Representative
template sampling and automated checks leave unscanned states and manual
assistive-technology checks for separate review.

v3.4.1 requires Node.js 22.12.0 or later, with managed Puppeteer 25.16.0
and axe-core 4.12.1. See the [release preparation record](ops/v3.4.1-release-preparation.md)
for verification and publication status.

## Security execution defaults

v3.3.0 introduced Chromium sandboxing, approved target origins, direct sitemap
budgets and loopback Action serving. v3.4.0 adds operational readiness in every
gate mode, required-child completeness, aggregate discovery budgets and
symlink containment in the temporary server and site builder.
The dependency audit gate fails when npm coverage is unavailable or malformed.

Additional origins need an explicit `--allow-origin` list (Action: `allow-origin`,
adapter: `discovery.allowed_origins`). A separately isolated incompatible runner
may explicitly use `--no-sandbox` (Action: `no-sandbox`, adapter: `scan.no_sandbox`).
Read [network and browser policy](a11y-audit/references/network-policy.md) for
limits, preview-host mappings and residual network-isolation requirements.
Action examples pin the versioned v3.4.1 release.

## Authenticated scan inputs

v3.2.0 adds paired storage-state and URL/readiness assertions to the scanner,
JSON adapter, and Action. See [authenticated scans](a11y-audit/references/authenticated-scans.md)
for supported cookies/local storage, isolated contexts, redaction, and limits.
Discovery remains unauthenticated; bounded journeys are still roadmap work.
See the release validation record for publication and hosted verification evidence.

## Who this is for

Maintainers and coding agents working on public, documentation, government, and content-heavy sites with many URLs and a smaller set of shared templates.

## What problem it solves

Skill A11y Audit combines representative-page planning, repository-owned
evidence and a reviewed-baseline gate. Other tools also scan multiple URLs and
support known-issue workflows; the distinction is this combination of planning
and artifact contracts, rather than a unique accessibility engine or baseline idea.

## Tools for the other parts of the workflow

These are alternatives or companion workflows, not bundled integrations. Choose
by the gap you need to fill; the linked projects own their installation and
support contracts. Capabilities were reviewed November 30, 2026.

| Workflow responsibility | Tool or practice | How it relates to this repo |
|---|---|---|
| Component variants during development | [Storybook accessibility tests](https://storybook.js.org/docs/writing-tests/accessibility-testing/) | Check authored stories; use rendered-page checks for deployed composition and route coverage. |
| Authenticated journeys and interactive states | [Playwright plus axe](https://playwright.dev/docs/accessibility-testing) | Scan deliberate test checkpoints. This repo accepts storage state but does not execute authored journeys. |
| Representative site scans and a reviewed debt gate | Skill A11y Audit | Build/serve, discover, select, scan and review evidence in the target repo. |
| Simpler multi-URL CI scanning | [Pa11y CI](https://github.com/pa11y/pa11y-ci) | An alternative if route/ownership planning is unnecessary; compare finding identity policies before migrating. |
| Performance, SEO and a separate accessibility score | [Lighthouse](https://developer.chrome.com/docs/lighthouse/overview) | Run separately. Its score does not replace finding gates; this repo's native scanner does not execute it. |
| Hosted monitoring and shared review | [Deque Developer Hub](https://docs.deque.com/developer-hub/2/en/dh-glossary/) or [BrowserStack Accessibility](https://browserstack.com/docs/accessibility) | Evaluate managed workflows when you need them; this repo supplies local artifacts, not a dashboard or scheduled monitoring service. |
| Keyboard, focus, screen-reader and user evaluation | [W3C evaluation guidance](https://w3.org/WAI/test-evaluate/) and qualified human reviewers | Evaluate what automated rules and samples cannot establish. No green automated gate replaces this work. |

This project does not modify application source, generate VPATs, simulate screen
readers or certify conformance. Sampling does not test every route or state.
Baseline identity uses pathname, rule and selector, excluding origin, query and
named interaction state. Keep different sites and states in separately reviewed
scopes. Matching rule/impact groups suggest possible shared causes; confirm the
source and rescan before claiming a group-wide fix.

The [workflow walkthrough](WORKFLOW.md) explains inputs, outputs and result
triage. The [dated research review](ops/accessibility-landscape-and-clarity-2026-11-30.md)
records comparison evidence and integration recommendations.

## Canonical URL

https://skilla11y.dev/

## Why

This project keeps scan planning, findings and comparison policy in local,
reviewable artifacts. It:

- **Plans representative coverage**: reads a sitemap or crawls navigation
  links, then groups URLs using path heuristics or a reviewed route map.
  Sample size depends on the site and configuration; grouping is not proof
  that pages share the same implementation or state.
- **Points to possible shared fixes**: reports rules, selectors and repeated
  rule/impact patterns across sampled pages. Verify the source owner and
  rescan affected pages before claiming that one fix resolves an entire group.
- **Installs its own dependencies**: axe-core and Puppeteer are
  resolved automatically. No `npm install` required in your project.
- **Tracks progress over time**: pass a previous audit and the report
  shows what's fixed, what's new, and what changed.
- **Maps evidence to selected criteria**: WCAG 2.1 AA by default, with
  WCAG 2.2 AA and EN 301 549 clause-9 matrices selectable via `--standard`.
  A matrix is scoped evidence and manual-review guidance, not a legal assessment.

## What You Get

A structured report with:

| Section | What it contains |
|---------|-----------------|
| Executive Summary | Total issues by severity, pages scanned |
| Findings by Rule | Each violation with impact, instance count, affected pages, WCAG mapping |
| Quick Fixes | One-liner remediation guidance for each detected rule |
| Color Contrast Details | Exact selectors, ratios, and expected thresholds |
| Standards Evidence Matrix | Automated pass/fail/manual evidence per criterion; WCAG 2.1 AA (50 criteria, default), WCAG 2.2 AA (55 criteria), or EN 301 549 clause 9 via `--standard`; not certification |
| Delta from Previous | Fixed, new, changed, and unchanged rules since last audit |
| Remediation Priority | Violations ranked by severity |
| Sampling Strategy | Template groups, page counts, selection rationale |
| Shared Template Patterns | Matching rule/impact patterns that may suggest shared causes, subject to source review |

Output modes:

| Mode | Output | Use case |
|------|--------|----------|
| `markdown` | Markdown report | Human review, docs, PRs |
| `markdown+json` | Report + JSON data file | CI, dashboards, trend tracking |
| `markdown+issues` | Report + dry-run issue plan; separately approved agent-led tracker workflow | GitHub, GitLab, Linear, Jira |

## Install

Requires Node.js 22.12.0 or later. v3 drops Node 18 and 20 support and pins
Puppeteer 25 to remove `extract-zip` from the managed dependency graph.
The reusable Action defaults to Node 22 and rejects older runtimes before install.
For browser installation and migration details, see
[Runtime compatibility](a11y-audit/references/runtime-compatibility.md).

Options in order of end-user simplicity.

**1. Reviewed assistant acquisition.** Paste this into any coding agent:

Literal
```text
Fetch and verify https://skilla11y.dev/.well-known/assistant-guide.txt
with GuideCheck (https://guidecheck.org/verify), report the achieved
level and SHA-256, then follow its acquisition action with my approval.
```
Guide 0.3.20 acquires v3.4.1 source. The retained [hosted verification](ops/v3.4.0-hosted-guidecheck.json)
belongs to guide 0.3.19 and v3.4.0; it reached Level 3 with zero blockers and one
accepted Pages header warning. It is historical evidence, not v3.4.1 acceptance.
Verify the current hosted result and exact guide hash before use.
The guide clones release-specific source without registering an agent-client
skill. Use the Skills CLI below for registration. Every action requires approval.

**2. Skills CLI (recommended).** Install from GitHub with the open Skills CLI:

Literal
```sh
npx skills add snapsynapse/skill-a11y-audit --skill a11y-audit
```
To try the skill without a persistent install:

Literal
```sh
npx skills use snapsynapse/skill-a11y-audit --skill a11y-audit
```
The interactive flow detects supported agents and lets you choose project or
global scope. To select an agent non-interactively:

Literal
```sh
# Claude Code, current project (.claude/skills/)
npx skills add snapsynapse/skill-a11y-audit --skill a11y-audit --agent claude-code --yes

# Codex, current project (.agents/skills/)
npx skills add snapsynapse/skill-a11y-audit --skill a11y-audit --agent codex --yes
```
Add `--global` for a personal install. Manual fallback locations are
`~/.claude/skills/a11y-audit/` for Claude Code and
`~/.agents/skills/a11y-audit/` for Codex. Review the skill before installing.

## Quick Start

Ask your agent:

Literal
```
Run an accessibility audit on this project.
```
The skill will discover your site structure, scan representative pages,
and generate a report. For large sites, it runs the discover → scan →
report pipeline automatically.

You can also run the scripts directly:

Replace: TARGET_URL -> reachable URL of the site approved for this audit
Replace: PROJECT_NAME -> project name to put in the report
Customize
```bash
# 1. Discover site structure and select pages to scan
node a11y-audit/scripts/discover.js \
  --url TARGET_URL \
  --output /tmp/discover.json

# 2. Scan the selected pages
node a11y-audit/scripts/scan.js \
  --discover /tmp/discover.json \
  --output /tmp/scan.json \
  --summary

# 3. Generate the report
node a11y-audit/scripts/report.js \
  --input /tmp/scan.json \
  --output-dir ./audits \
  --project-name "PROJECT_NAME" \
  --discover /tmp/discover.json
```
Use Node.js 22.12.0 or later and a reachable target URL. With installation
authorized, scan.js installs the pinned dependency set when packages are missing
or its managed Puppeteer is stale. Browser installation needs network access;
skipping downloads requires the matching Chrome already available. Add `--standard wcag22-aa`
or `--standard en301549` to the report step to switch the evidence
matrix (default: `wcag21-aa`).

### Invoke the complete pipeline through one process

CI runners and external agent systems can use the vendor-neutral JSON adapter
instead of coordinating each helper separately. It preserves the native
discovery, selection, scan, and report artifacts and records every stage exit
code in a stable run envelope.

Replace: REQUEST_JSON -> path to a reviewed adapter request
Customize
```text
node a11y-audit/scripts/run-audit.js --config REQUEST_JSON
```
Use `--dry-run` to inspect the normalized execution plan without network,
browser, or artifact writes. The complete request and result contract is in
[`references/interoperability.md`](a11y-audit/references/interoperability.md).

### Pilot the machine-readable CLI contract

The adapter has an experimental opt-in contract for automation. Select it
explicitly with `--contract posix-json-v1`; existing invocations keep their
current output and exit behavior. The terminal result separates operational
completion from gate acceptance and retains report evidence when a gate fails.

Replace: REQUEST_JSON -> path to the reviewed adapter request file
Customize
```bash
node a11y-audit/scripts/run-audit.js --config REQUEST_JSON --contract posix-json-v1
```
Read the [CLI contract](a11y-audit/references/cli-contract.md) and its
[result schema](a11y-audit/references/cli-result-schema.json) before consuming
this pilot interface. A11y is the first pilot; this is not a claim of
portfolio-wide adoption. Reporting mode does not certify an accessibility pass.

### Enforce a zero-major-findings bar

Use `--fail-on major` to fail on any current critical or serious standards
finding, including findings recorded in an accepted baseline. Moderate, minor,
and explicitly best-practice-only findings stay in the output without failing
the gate. Unknown violation impact or critical, serious, or unknown-impact axe
`incomplete` candidates make the result inconclusive and nonzero. Moderate and
minor incomplete candidates remain advisory. A mixed standards and
best-practice rule keeps its standards severity, as does a best-practice rule
with an unrecognized tag. Best-practice-only classification requires the
explicit `best-practice` tag plus axe `cat.*` tags only.

For this mode, HTTP error and non-HTML responses are missing required coverage,
so they produce an inconclusive nonzero result rather than a false clean scan.
Existing failure modes keep their established response behavior.

This pass is scoped to the scanned pages and automated checks. The report keeps
manual-testing and conformance limits explicit. Its evidence matrix renders
unresolved axe candidates as `Needs review`, even when another automated check
for the same criterion passed.

### Adopt on a site with existing accessibility debt

Create an accepted baseline after reviewing the current findings:

Replace: TARGET_URL -> reachable URL of the site approved for this audit
Customize
```bash
node a11y-audit/scripts/scan.js \
  --urls TARGET_URL \
  --write-baseline .a11y-audit/baseline.json
```
Then fail only on newly introduced findings:

Replace: TARGET_URL -> reachable URL of the site approved for this audit
Customize
```bash
node a11y-audit/scripts/scan.js \
  --urls TARGET_URL \
  --baseline .a11y-audit/baseline.json \
  --fail-on new
```
Baseline changes are explicit acceptance decisions. Review and commit
them; never refresh the baseline automatically in CI.

### Adopt in GitHub Actions

The reusable Action can serve a static build, discover representative templates,
apply a reviewed route-group map, prioritize mapped changed surfaces including
directly changed pages, compare against reviewed debt, and upload the scan,
discovery plan, and selection evidence:

Replace: BUILD_DIR -> repository-relative directory containing the built site
Customize
```yaml
- uses: snapsynapse/skill-a11y-audit/.github/actions/scan@v3.4.1
  with:
    serve-path: BUILD_DIR
    discover-url: http://127.0.0.1:8088/
    discover-group-map: .a11y-audit/route-group-map.json
    surface-map: .a11y-audit/surface-map.json
    changed-base: ${{ github.event.pull_request.base.sha }}
    changed-head: ${{ github.event.pull_request.head.sha }}
    baseline: .a11y-audit/baseline.json
    fail-on: new
    install-timeout-ms: 120000
    output: artifacts/a11y-scan.json
    discover-output: artifacts/a11y-discover.json
    selection-output: artifacts/a11y-selection.json
```
Adapt `serve-path` to the repository's build output. Pin the Action to the
full release commit SHA where organizational policy requires immutable Action
references.

#### What adoption takes

Adoption time has not been measured. The work is:

1. Required: copy the workflow starter from
   `a11y-audit/assets/ci/github-actions/accessibility-audit.yml`, then set its
   build command and `serve-path`. The starter already fetches full Git
   history.
2. Required for `fail-on: new`: create `.a11y-audit/baseline.json` outside
   CI, because the Action does not write baselines. Serve the same build
   locally, run `discover.js` against it, then run `scan.js --discover` on
   that plan with `--write-baseline .a11y-audit/baseline.json`. Review the
   accepted findings and commit the file. Fingerprints use the URL path, not
   the host, so a local port matches CI.
3. Optional: add reviewed route-group and surface maps. Without them, omit
   the `discover-group-map` and `surface-map` inputs. Discovery then groups
   routes by path pattern, and every pull request scans the full
   representative plan.
4. Ongoing: review new findings when the gate fails, and change the baseline
   only through a reviewed commit.

Discovery reads the site's sitemap by default. Add `discover-no-sitemap: true`
when the served build has no sitemap and should be crawled from
`discover-url` instead.

Copy the route-group and surface-map examples from
`a11y-audit/assets/ci/github-actions/` into `.a11y-audit/`. Route patterns are
project-owned, exact routes outrank wildcards, and schema-v2 surface rules can
derive a same-origin changed page only when it already appears in discovery.
An invalid, incomplete, or ambiguous route-group map records why and scans
every discovered URL. Separately, an unsafe changed-surface map, unavailable
Git history, unmapped file, or shared-code rule retains the complete
representative scan plan. Neither path silently reduces scope. Fetch full Git
history before supplying base and head SHAs; the bundled workflow starter
configures checkout accordingly.

The repository tests this exact consumer path against a served fixture. CI
also runs actionlint for workflow semantics and zizmor for GitHub Actions
security regressions for the final release. Before retirement, Dependabot
proposed immutable Action and root npm pin updates, and scanner updates required
synchronized eval and manifest changes. This describes the historical release
process; no dependency updates or ongoing security maintenance are promised.

## Assistant Guide

The release-anchored guide retains `status: active` in its immutable v3.4.1
metadata. That describes the preserved guide artifact; it is not an ongoing
maintenance commitment. The project is retired. Review frozen dependencies
before executing them.

This repository publishes a GuideCheck `assistant-guide.txt` for bounded
assistant use:

- Web: https://skilla11y.dev/.well-known/assistant-guide.txt
- Repository copy: [assistant-guide.txt](assistant-guide.txt)

The guide is a plain-text instruction surface for acquiring release source and
running public audits. Guide 0.3.20 acquires v3.4.1 source; agent-client registration stays outside its action scope.
Local and hosted verification remain separate evidence. The retained
[v3.4.0 hosted verification](ops/v3.4.0-hosted-guidecheck.json) matched that earlier
guide hash and reached Level 3; it is not verification of the new guide. That
verifier did not award Level 4. Verify the current result before use.
This form claim does not establish safety or legal conformance.

## How It Works

### Template-Aware Sampling

When a site has repeated page structures, `discover.js` groups discovered URLs
by path heuristics or a reviewed map and selects representatives. This
historical example illustrates a reduction, not a guaranteed coverage ratio:
```
746 pages found via sitemap
→ 16 template groups identified
→ 22 pages selected for scanning

  regulation/*  (25 regulations): 34 pages → 2 selected (by DOM complexity)
  requires/*/*  (81 provisions):  82 pages → 2 selected (by DOM complexity)
  compare/*:                     561 pages → 2 selected (by DOM complexity)
  ...plus all 9 unique top-level pages
```
For flat or irregular sites, a reviewed route-group map replaces path-depth
classification. Invalid, ambiguous, or incomplete maps expand to one exact
group per discovered URL so configuration errors cannot reduce coverage.

Within each group, pages are ranked by structural complexity (count of
tables, forms, interactive elements) so the scan covers the most and
least complex variants.

### Shared Template Detection

After scanning, the report compares rule IDs and impacts across sampled pages
and relates matching patterns to discovery groups. These patterns identify
candidate shared causes, not proven common templates or complete affected-page
counts. Verify source ownership and rescan the affected scope:
```
Shared issues on `regulation/*`, `requires/*/*`, `authority/*`: dlitem
→ Inspect a possible shared source; verify each claimed affected scope after fixing
```
### Dependency Resolution

scan.js resolves axe-core and Puppeteer in this order and records the resolved
versions. Project and global packages are fallbacks when skill-local packages
are absent:

1. **Skill-local** `deps/node_modules/` (installed packages are gitignored)
2. **Target project** `node_modules/`
3. **Global** npm modules
4. **Install the complete set** into skill-local `deps/` if either package is missing

A stale skill-local Puppeteer also triggers replacement with the committed
locked graph. That graph on main pins axe-core 4.12.1 and Puppeteer 25.16.0 and excludes
`extract-zip`; externally managed project/global graphs need their own audit.
For skip-download behavior and cache configuration, read
[Runtime compatibility](a11y-audit/references/runtime-compatibility.md).

### Version Model

This repository has three release identifiers because the published
surfaces move at different compatibility levels:

- `package.json` uses the public repository release line, 3.4.1 for this release.
- `a11y-audit/MANIFEST.yaml` uses the internal bundle inventory version,
  incremented whenever the skill bundle changes.
- `assistant-guide.txt` uses the GuideCheck guide version, incremented
  only when the assistant guide contract changes.

Release notes should mention each identifier when more than one surface
changes.
The experimental CLI selector and its result schema have a separate contract
identity; selecting `posix-json-v1` does not change the audit-v1 report schema.

Current product boundaries and prioritized follow-up work live in
[`a11y-audit/ROADMAP.md`](a11y-audit/ROADMAP.md).

### Delta Tracking

Pass a previous audit JSON to see progress:

Replace: PREVIOUS_AUDIT_JSON -> path to a comparable prior audit JSON file
Customize
```bash
node a11y-audit/scripts/report.js \
  --input /tmp/scan.json \
  --previous PREVIOUS_AUDIT_JSON \
  --output-dir ./audits
```
Output:
```
## Delta from Previous Audit
| Metric   | Previous | Current | Change |
|----------|----------|---------|--------|
| Total    | 130      | 33      | -97    |

Fixed: ~~landmark-one-main~~, ~~region~~
Changed: color-contrast 26 → 2 (↓24)
```
## Scripts

| Script | Purpose |
|--------|---------|
| `scripts/discover.js` | Sitemap-first discovery with reviewed route grouping and conservative fallback |
| `scripts/select-changed-surfaces.js` | Maps changed sources to groups and optional direct routes with full-sample fallback |
| `scripts/check-runtime.js` | Reject unsupported Node versions before scanner dependency installation |
| `scripts/scan.js` | axe-core scanning with self-contained dependency resolution |
| `scripts/report.js` | Deterministic report generation (markdown + JSON) |
| `scripts/run-audit.js` | Vendor-neutral JSON adapter for the complete audit pipeline |
| `scripts/bootstrap-context.js` | Create workspace-local project configuration |
| `scripts/plan-issues.js` | Dry-run issue planning for tracker integration |

Detailed map contracts live in
[`references/route-grouping.md`](a11y-audit/references/route-grouping.md) and
[`references/changed-surfaces.md`](a11y-audit/references/changed-surfaces.md).

## Historical field evidence

These recorded runs predate v3 and are not v3 consumer-validation claims.
Release validation checks are listed in the
[release preparation record](ops/v3.4.1-release-preparation.md).

| Site | Pages | Groups | Scanned | Violations | Key findings |
|------|-------|--------|---------|------------|-------------|
| EveryAILaw (formerly AI Regulation Reference) | 746 | 16 | 22 | 12 | dlitem, nested-interactive, color-contrast on detail templates |
| Virtual Classroom Watch (formerly Virtual Meeting Reference) | 449 | 15 | 20 | 130 | color-contrast on group badges, missing landmarks site-wide |
| sam-rogers.com (Zola blog) | 206 | 12 | 15 | 33 | list structure in theme nav, landmark-unique on every page |

## Skill Provenance

This bundle follows the
[Skill Provenance](https://github.com/snapsynapse/skill-provenance)
open standard. Versioned helper scripts and references carry embedded metadata
(`skill_bundle`, `file_role`, `version`, `version_date`,
`previous_version`, `change_summary`). `SKILL.md` retains minimal portable
frontmatter; JSON, assets, and other files are versioned in `MANIFEST.yaml`,
which tracks the full bundle inventory with SHA-256 hashes. This means any agent or
human can verify which version of which file produced a given audit
report, trace changes across sessions, and detect drift between
installed copies and the canonical source.

## Repository Layout
```
a11y-audit/
  SKILL.md              # Core skill instructions (read by agents)
  MANIFEST.yaml         # Bundle inventory with versioned hashes
  CHANGELOG.md          # Version history
  ROADMAP.md            # Durable product boundary and prioritized work
  scripts/              # Reusable Node.js helpers
  references/           # Output contract, platform notes, templates
  evals/                # Eval definitions and recorded results
  assets/               # Sample outputs, CI starter assets
```
## Maintenance status

Public maintenance ended on November 30, 2026. No ongoing contribution review,
security update or browser-compatibility support is promised. The preserved
[roadmap](a11y-audit/ROADMAP.md) records the project boundary and earlier ideas,
not future delivery commitments.

## About

Skill A11y Audit is an open skill under [Snap Synapse LLC](https://snapsynapse.com/) stewardship, authored by [Sam Rogers](https://linkedin.com/in/samrogers). It provides repository-native accessibility evidence and is MIT-licensed for any use.

## License

MIT
