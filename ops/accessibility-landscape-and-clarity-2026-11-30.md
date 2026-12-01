# Accessibility landscape and clarity review
Repo scope. Researched November 30, 2026 for an informed public archive or private continuation. Owner direction is to keep source and releases public as a read-only archive and stop public maintenance. That direction has not been executed. This document records recommendations and outstanding work, not permission to publish, purchase, migrate or archive.
## Recommendation
Preserve the useful planning and evidence workflow; do not build another general accessibility platform. Established tools cover the main adjacent workloads. Correct the description now, offer workload-specific alternatives, and require a real private consumer before adding integrations. Retirement remains reasonable even though public installation references exist; those references do not establish regular execution or a maintenance commitment.
## What this project is
A self-hosted Node CLI and reusable GitHub Action around axe-core and Puppeteer, packaged with coding-agent instructions. Its useful combination is representative-route planning, reviewed source-to-surface ownership, accepted finding baselines, explicit operational failures and portable evidence. These individual features are not unique. Sampling and rule-pattern grouping are heuristics, not proof of full coverage or a shared source defect.
It does not establish WCAG conformance, provide a legal assessment, replace manual assistive-technology evaluation, or supply hosted monitoring. Native scanning does not run Lighthouse. Tracker planning is dry-run; real writes are a separate authorized agent workflow. [W3C's evaluation guidance](https://w3.org/WAI/test-evaluate/) supports combining tools with human evaluation.
## Better options by need
These are fit recommendations inferred from official documentation, not comparative benchmark results or security endorsements. No alternative was installed, trialed or purchased.

| Need | Stronger starting point | Tradeoff to check |
|---|---|---|
| Existing browser journeys and dynamic states | [Playwright with axe](https://playwright.dev/docs/accessibility-testing) | Scans can follow deliberate interactions; retain explicit coverage of important states. Known-issue snapshots overlap baseline functionality but are not a drop-in conversion of this repo's policy. |
| Straightforward URL lists or sitemaps in CI | [Pa11y CI](https://github.com/pa11y/pa11y-ci) | Already supports multi-page scans. Count thresholds alone cannot distinguish an old issue replaced by a new one at the same count. |
| Existing component stories | [Storybook accessibility tests](https://storybook.js.org/docs/writing-tests/accessibility-testing/) | Tests only authored states; deployed pages still need evaluation. |
| Another rules engine and baseline workflow | [IBM Equal Access](https://github.com/IBMa/equal-access) | Different rule and XPath identity semantics require fresh review, not mechanical baseline translation. |
| Captured browser states with managed regression review | [Deque Developer Hub and Watcher](https://docs.deque.com/developer-hub/2/en/dh-glossary/) | Compare new-issue policy, hosted data, credentials, licensing and exports in a bounded trial. |
| Monitoring, shared review and broader assisted workflows | [BrowserStack Accessibility](https://browserstack.com/docs/accessibility) | A managed program adds procurement and data-handling decisions. It already has accessibility MCP tools; another wrapper needs a demonstrated gap. |

For a large content estate needing reviewed sample and ownership planning, retaining this repo privately can still be reasonable. A universal replacement recommendation would require a named site and workflow. [OSS research](research/2026-11-30-oss-accessibility-alternatives.md), [managed-tool research](research/2026-11-30-managed-accessibility-alternatives.md) and [integration research](research/2026-11-30-accessibility-integration-options.md) preserve the supporting sources and qualifications. QualWeb is a secondary evaluation candidate; its old core repository is archived but a replacement monorepo exists.
## Integrations ranked by value
1. Keep native JSON and CI artifacts as the portable contract. Attach raw scanner results separately from aggregated report JSON. This needs no new runtime dependency.
2. If an actual private application already uses Playwright, develop a small companion recipe or adapter around its existing journeys. First define identity for states, authentication/readiness, operational failures and evidence compatibility. Do not advertise it as supported until exercised.
3. Leave Lighthouse separate. Its score is not equivalent to selector-level regression acceptance; native scans currently mark it skipped. Pin and review any separately authorized runner rather than using an unconditional sandbox override or assuming the repo's Node floor covers latest Lighthouse.
4. Defer SARIF until a named consuming workflow exists. DOM selectors and route ownership do not establish exact source lines; do not invent source locations for annotations. Preserve canonical JSON and test failure/incomplete handling.
5. Defer EARL export, additional engines, Storybook runtime dependencies and a custom MCP server. No concrete consuming requirement was established. Link to maintained upstream workflows instead.
## Currentness and reproducibility
The current scanner pins axe-core 4.12.1 and Puppeteer 25.16.0; published latest metadata observed November 30 reports 4.14.1 and 25.19.0 respectively. See the retained [registry observation](research/2026-11-30-registry-versions.json). This research does not establish security acceptance or compatibility of either version. No dependencies were changed.
For continuing private execution, evaluate a bounded engine/browser refresh against representative fixtures and inspect rule, target and incomplete-result changes. Never automatically accept a new baseline to make an upgrade pass. For an archive, record the last tested pins/date and explicitly end the maintenance promise. Frozen reproducible bytes cannot stay perpetually current. Preserve third-party licenses separately from the root MIT license.
WCAG 2.2 remains a useful target for new work; the repo already supports a 2.2 evidence matrix. [W3C's WCAG 2.2 Recommendation](https://w3.org/TR/WCAG22/) does not make an automated subset a conformance assessment. Keep the declared policy explicit rather than silently changing existing gates or regulatory assumptions.
## Clarity changes made locally
- README now explains the executable/agent boundary and alternatives, qualifies historical scan reductions, and treats shared patterns as candidate causes.
- Skill instructions distinguish raw scanner JSON from aggregated report JSON, native execution from optional Lighthouse, and dry-run planning from live tracker actions. The unconditional Lighthouse sandbox override was removed.
- Website source and both llms.txt copies state sampling limits and baseline identity scope. Documentation dates reflect these edits; package and released guide versions remain unchanged.
- No archive notice, sponsor policy, public repository setting, runtime, dependency or accepted baseline was changed. These source edits are not deployed content.
## Remaining weaknesses and deterministic evaluation recommendations

| Weakness | Mitigation | Useful deterministic proof |
|---|---|---|
| Generated report text still says matching fingerprints prove a shared underlying cause and a fix resolves all grouped pages (`a11y-audit/scripts/report.js`, shared-template section) | Replace with candidate-pattern wording; groups actually match rule IDs and impacts. Update the bundled version/hash and released acquisition pins deliberately. | Two unrelated templates with identical rule/impact sets must not produce a guaranteed shared-cause or all-pages-fixed claim. Include different selectors and unsampled pages. |
| Baseline identity excludes origin, query and named interaction state | Keep separate reviewed scopes now; define a versioned identity migration before multi-state acceptance. | Same path on two origins, query variants and an open dialog must not silently masquerade as independent accepted state coverage. |
| Sampling can miss a unique page/state | Report selected/unscanned coverage and preserve conservative fallback selection. | Unique inaccessible page outside the sample; shared-component change; ambiguous grouping and missing history must retain disclosed coverage/fallback behavior. |
| Count-based alternative policies can conceal churn | Compare identity and gate semantics before migration. | Unchanged, new, fixed, and one-fixed/one-new-at-equal-count cases, recording findings and operational status separately. |
| Auth or runner failure can look like an empty scan in a new adapter | Preserve existing fail-closed behavior across integrations. | Login redirect, missing page, failed readiness, incomplete evidence, timeout and cancelled run cannot become clean acceptance. |
| Dependency updates can change findings and browser behavior | Test pinned candidates; retain old bytes and require human baseline review. | Compare rule sets, normalized targets, incomplete checks, sandbox behavior and failure outcomes across pins. |

These are proposed additions or targeted assertions, not claims that the existing suite lacks every corresponding fixture. Inspect current eval coverage before adding overlapping tests. Existing local validation verifies this change's consistency, not alternative-tool performance or manual accessibility.
## Migration and archival pickup
1. Choose a real consumer and enumerate routes, authenticated contexts and interaction states. Export scope, raw findings, accepted debt and operational evidence without credentials.
2. Select the tool for that workload. Compare it with the small fixture above, including new/resolved debt, coverage and errors. Review a fresh baseline under the replacement's identity scheme.
3. Resolve generated-report wording, the legacy graphic listing Lighthouse without its separate-workflow qualification, and any desired pinned dependency refresh as separate, tested changes before a final public freeze. Do not imply the current research already delivered them.
4. Preserve installation and baseline compatibility before any independently scoped migration. This release does not relocate installations.
5. Reconcile release/acquisition integrity before publishing. The website release gate expects source assets to match the selected release; local unreleased metadata is not v3.4.0. Do not bypass that gate to deploy documentation.
6. Execute public maintenance retirement only with explicit authority for the concrete notice/site/repository changes. Retain source, tags, release assets and migration guidance; state the tested environment and end of maintenance honestly.

The [public future assessment](public-project-future-2026-11-30.md) holds adoption evidence, private-use dependencies and the detailed transition proposal. No further owner decision is needed to preserve this research locally. Public changes and any integration trial remain separate actions.

## Local verification
November 30, 2026: bundle metadata check, site build and search check passed (one sitemap page, zero defects or infrastructure failures). The full validation suite passed 43/43 with local loopback access under Node 26.13.1 and Ruby 2.6.10. The initial sandboxed run was 41/43 because two local-server fixture groups could not bind 127.0.0.1; it was not a product pass. No alternative-tool benchmark, paid trial, new browser acquisition or production acceptance was performed. These checks do not establish deployment or authorize publication.

## Workflow placement follow-up
The [reader-facing walkthrough](../WORKFLOW.md) now documents first adoption, each PR, inputs/outputs, result triage and reuse of frozen artifacts. README and website lead with the build-to-PR placement and link concrete companion tools for component, journey, monitoring and human-evaluation gaps. AI-agent use is explicitly optional. This addresses a plausible documentation barrier; no user research establishes that unclear placement caused low adoption.

Documentation-only checks passed: site build, search check (one sitemap page, zero defects/infrastructure failures), bundle metadata check, local Markdown target/anchor checks, staged HTML fragment/unique-ID checks and synchronized discovery summaries. Independent read-only review found no actionable workflow/runtime description defects. Scanner code, bundle bytes and dependencies were unchanged in this follow-up, so the previous full runtime suite was not repeated. No deployment or archival occurred.

## Remaining completeness recommendations
The [completeness review](completeness-review-2026-11-30.md) records the next bounded tranche, existing eval coverage, targeted additions, website acceptance and a clear stop condition. It distinguishes proposed agent-adherence evals from deterministic script tests and historical evidence.
