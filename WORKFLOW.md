# Where Skill A11y Audit fits

Use this as a rendered-page check after a site build and during PR review. Its
strongest fit is a content-heavy site with repeated page structures, existing
accessibility debt and a maintainer who wants scope and finding policy stored
in the repository.

The CLI and GitHub Action work without an AI agent. The skill adds instructions
for an agent to plan and explain the same deterministic pipeline. axe-core is
the rules engine; Puppeteer is the bundled browser runner.

## Choose the missing check

| Your current workflow | Next step |
|---|---|
| You build a documentation or content site but have no reviewed page-scan gate | Start with the first-run walkthrough below. |
| You already test application journeys in Playwright | Add [axe at deliberate checkpoints](https://playwright.dev/docs/accessibility-testing) there. Add this repo only if you also need its route/ownership planning. |
| You already maintain component stories | Use [Storybook accessibility tests](https://storybook.js.org/docs/writing-tests/accessibility-testing/) for those variants. |
| You only need a URL list or sitemap scanned in CI | Consider [Pa11y CI](https://github.com/pa11y/pa11y-ci) before adopting this workflow. |
| You need a program dashboard, monitoring or shared managed review | Evaluate [Deque Developer Hub](https://docs.deque.com/developer-hub/2/en/dh-glossary/) or [BrowserStack Accessibility](https://browserstack.com/docs/accessibility). |
| You need evidence of usability or conformance | Plan [human evaluation](https://w3.org/WAI/test-evaluate/), including assistive technology and appropriate user involvement. |

These links describe separately operated tools, not implemented integrations.
The comparison was reviewed November 30, 2026; it is not a product benchmark.

## First run: understand the site before blocking changes

Consider a documentation site with guides, reference pages and release notes.
A shared navigation change may affect several route groups. This repo helps
plan representative checks for that change; it cannot infer that every URL or
interaction state shares the same implementation.

1. Acquire a reviewed release using the [installation instructions](README.md#install).
   v3.4.1 needs Node.js 22.12.0 or later. Review dependency/browser acquisition
   and [network policy](a11y-audit/references/network-policy.md) before running.
2. Build and serve the target site's actual output, or choose an approved preview.
   This repo scans the rendered site; it does not build your application for you.
3. [Discover and scan the site](README.md#quick-start). Review discovered URLs, selected
   representatives and omitted scope. Route grouping is heuristic unless you
   supply a reviewed map. For a build without a sitemap, use the documented
   crawl option; do not assume a production sitemap describes a preview build.
4. Inspect raw findings, incomplete checks and the report. Confirm affected
   source owners; repeated rules alone do not prove a shared component defect.
   Record separate manual and interaction checks for states outside this scan.
5. If adopting `fail-on: new`, [create a candidate baseline](README.md#adopt-on-a-site-with-existing-accessibility-debt)
   against the same discovery plan and scope you intend to use in CI. Review its
   rule, route, selector and impact entries, then commit the accepted file.
   Acceptance records existing debt; it does not fix or waive that debt.
6. [Adapt the CI starter](README.md#adopt-in-github-actions): set the site's build
   command and served output directory, choose discovery inputs and point to the
   reviewed baseline. Start without optional route/ownership maps if you cannot
   review them yet. Remove their inputs from the starter in that case.

Do not create a baseline from a single URL and assume it covers a multi-route CI
plan. The candidate and comparison need compatible scope, rule-engine identity
and baseline policy. Never regenerate the baseline automatically to get green CI.

## Run the synthetic walkthrough

From this source checkout, `scripts/test-baseline-demo.mjs` runs the same
first-run/PR sequence against three disposable local routes. It requires the
already installed, lock-verified scanner dependencies and their matching cached
browser; it refuses to install packages or download Chrome. Use the separate
[dependency/browser acquisition instructions](a11y-audit/references/runtime-compatibility.md)
if those prerequisites are missing. Chromium sandboxing stays enabled by default.
The isolated hosted fixture lane explicitly sets `A11Y_AUDIT_TEST_NO_SANDBOX=true`
for runners without a usable sandbox; the evidence labels that override. It is
not a setting for application audits.

Run from the repository root. The script prints its temporary artifact directory
and a JSON evidence record; it does not require prompted input.

Literal
```sh
node scripts/test-baseline-demo.mjs
```
To retain artifacts at a chosen path, provide a directory that does not exist.
The script refuses an existing directory rather than overwriting its contents.

Replace: NEW_DIRECTORY -> new artifact directory path whose parent already exists
Customize
```sh
node scripts/test-baseline-demo.mjs --output-dir NEW_DIRECTORY
```
The directory contains the discovery plan, candidate synthetic baseline,
`evidence.json`, and raw scan JSON plus generated Markdown/aggregated JSON for
`initial`, `unchanged`, `new`, `restored` and `required-page-failure` states.
Report filenames use the actual UTC run date. The checks assert:

| State | Scanned routes | Existing/new findings | Native exit |
|---|---:|---|---:|
| Unchanged | 3 | 1 existing, 0 new | 0 |
| New unnamed button | 3 | 1 existing, 1 new | 2 |
| Button name restored | 3 | 1 existing, 0 new | 0 |
| Required route returns 404 | 2 of 3 | Comparison unavailable; 1 operational error | 1 |

Every comparison reuses the exact discovery plan and verifies unchanged baseline
and plan bytes. The fixture's single accepted `image-alt` finding is deliberate.
These are synthetic browser results, not a production baseline, observed adoption,
manual acceptance, screen-reader testing or evidence of all-site coverage. Read
the raw scan alongside its report; report generation does not turn a failed scan
into a pass.

## Each PR: build, check, review, fix

1. The target repository builds its site. The reusable Action can serve the
   static output locally, or scan an already reachable approved preview.
2. Discovery selects representatives. Optional reviewed route and ownership
   maps support changed-surface selection. Without those maps, scan the full
   representative plan. Conservative fallback is still a sample, not all states.
3. The scan compares rule/path/selector findings against the reviewed baseline.
   CI retains scan, discovery and, when enabled, selection artifacts.
4. The maintainer reviews new findings and incomplete evidence, fixes the
   responsible source, rebuilds and reruns. A baseline change requires its own
   review; it is not the default response to a failing check.
5. Continue component tests, authored journeys and human testing alongside the
   page scan. Run a broader reviewed discovery/scan when scope or ownership
   changes; do not rely solely on the last PR's selected subset.

For the example navigation change, an ownership map can select the mapped route
groups. A reviewer still needs to confirm which components are shared and test
keyboard/focus behavior. A matching rule in two groups is a lead to investigate,
not proof that one edit will fix both.

## Inputs and outputs at the boundary

| You provide | This repo produces | Reviewer responsibility |
|---|---|---|
| Reachable built site and approved origins | Discovery JSON with route groups and selected URLs | Confirm coverage and missing pages/states. |
| Optional reviewed route/ownership maps and Git comparison | Changed-surface selection evidence | Confirm mappings reflect actual ownership; retain fallback scope. |
| Optional supported authentication state plus readiness assertions | Per-target scan evidence | Confirm the intended page was reached; protect credentials and private artifacts. |
| Human-reviewed baseline and a finding-gate mode | Raw scan JSON, baseline comparison and process outcome | Review new findings separately from existing debt and operational errors. |
| Scan JSON, optional discovery evidence and report options | Markdown report and aggregated report JSON | Interpret results within scanned scope; raw scanner JSON remains a separate artifact. |

The [Action](.github/actions/scan/action.yml) retains scan/planning artifacts.
Generate the human-readable report separately with
[the report command](README.md#quick-start), or use the
[JSON process adapter](a11y-audit/references/interoperability.md) when one process
should coordinate discovery, selection, scanning and reporting. Report generation
is not an additional accessibility test. Live tracker writes and Lighthouse runs
are separate workflows; dry-run issue plans do not create tickets.

## What a result means

| Result | Meaning | Next action |
|---|---|---|
| `fail-on: new` passes | No new findings compared with the accepted baseline in the scanned scope | Keep remediating existing debt; review uncovered states and manual checks. |
| `fail-on: new` finds new violations | The comparison found unaccepted finding identities | Inspect the evidence, fix the source and rescan, or explicitly review a proposed acceptance change. |
| Browser, discovery, authentication or required-page failure | Required operational evidence is missing | Repair the run; do not label it a clean accessibility result. |
| Incomplete/manual-review evidence | The automated result alone cannot settle the check | Investigate and retain human disposition; gate behavior depends on the selected policy. |
| `fail-on: major` passes | No blocking current major finding or inconclusive condition under that policy | This is a separate total-current policy, not the same as accepting baseline debt or establishing conformance. |

Read the [gate details](README.md#enforce-a-zero-major-findings-bar) before choosing
policy. Baseline identity excludes origin, query parameters and named interaction
state. Keep distinct sites/states in separate reviewed scopes; this release is
not a state-aware journey baseline.

## Using the artifacts if public maintenance ends

A preserved release remains useful as a workflow example, a source of route and
ownership-map formats, and a reproducible record of its tested behavior. A frozen
browser/rules dependency set needs reassessment before continuing execution; it
is not a promise of future security or browser compatibility.

For migration, retain reviewed scope, raw findings, existing-debt decisions and
operational evidence. Choose the replacement for the actual gap above, exercise
unchanged/new/fixed findings and failure cases, then review a new baseline under
its identity scheme. Do not translate a green result or a file format into proof
that two tools have equivalent coverage or acceptance policy.

See the [companion-tool map](README.md#tools-for-the-other-parts-of-the-workflow)
for Lighthouse and other adjacent work, and the
[dated research review](ops/accessibility-landscape-and-clarity-2026-11-30.md)
for evidence and further evaluation recommendations. Public archival has not
been executed by this documentation change.
