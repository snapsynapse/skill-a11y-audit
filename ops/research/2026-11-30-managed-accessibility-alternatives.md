# Managed accessibility and team workflow alternatives

Research date: 2026-11-30. Scope: repo-local product positioning and retirement planning. This is a documented-capability comparison, not a product trial, price comparison, conformance assessment, or procurement recommendation. No products were installed, accounts created, or paid services invoked.

## Recommendation

Retirement remains reasonable. Maintained alternatives already cover browser journeys, component states, new-issue gates, reporting, and assisted review. The distinctive reason to keep this repository privately is its combination of self-hosted artifacts, template-aware route selection, source ownership mapping, and explicit reviewed selector baselines. A team that does not need that combination should prefer an existing maintained workflow over adopting this additional runner.

Do not add commercial integrations merely to make an archived project appear current. Publish a short choice guide and migration boundaries. If private use continues, require a named workflow and acceptance test before implementing any adapter.

## Best-fit comparison

| Option | When it is a better fit | Boundary relative to this repository |
|---|---|---|
| Deque Axe Developer Hub with Axe Watcher | Existing functional browser tests need state capture, new-issue comparison, PR thresholds, and shared result management. | Strongest commercial overlap with regression gating. Its service-selected branch/run baseline is a different contract from a reviewed baseline committed in this repo. |
| BrowserStack Accessibility Testing | A team needs managed test infrastructure, scheduled scans, workflow exploration, shared reports, and assisted/manual checks. | Broader managed workflow; requires an account and appropriate commercial plan. Do not assume its run comparison reproduces reviewed on-disk debt acceptance or template/ownership mapping. |
| Storybook accessibility addon with Vitest | A frontend team already maintains stories representing component variants and interaction states. | Directly tests authored component states. It does not replace deployed route coverage, authenticated site journeys, template sampling, or this repo's accepted selector baseline. |

These are fit judgments based on the capabilities below. None was benchmarked against this repository, and feature overlap alone does not establish an exact migration.

## Deque Axe Developer Hub and Axe Watcher

Watcher instruments existing browser tests and detects distinct DOM states. Documented integrations include Puppeteer, Playwright, Cypress, WebdriverIO, and Selenium-related options. This is materially stronger than treating a URL as a single static page, provided the team's tests actually visit the important states. [Watcher platforms](https://docs.deque.com/devtools-for-web/4/en/wa-test-platforms/), [Hub terminology](https://docs.deque.com/developer-hub/2/en/dh-glossary/)

Developer Hub supports thresholds for all issues or new issues and selected impacts. Its GitHub Action can fail a check. Baselines depend on the workflow: cross-branch comparisons use the latest default-branch pipeline run; within-branch comparisons use earlier results on that branch. Matching includes the rule, element identity, and full URL, including query parameters. This is useful regression management, but importing this repo's accepted baseline requires an explicit semantic comparison. [Thresholds](https://docs.deque.com/developer-hub/2/en/dh-a11y-threshold/), [Baseline and issue definitions](https://docs.deque.com/developer-hub/2/en/dh-glossary/)

The Puppeteer integration sends results using a project ID and API key. A configurable server URL supports regional, private-cloud, and on-premises arrangements. Access, licensing, data handling, and deployment terms therefore belong in a procurement review, especially for authenticated or private applications. Keep credentials and sensitive page data out of trial artifacts. [Puppeteer integration](https://docs.deque.com/developer-hub/2/en/dh-ts-puppeteer/)

Currentness signal: the documented Watcher 4.7.0 release dated 2026-10-06 uses axe-core 4.14.0. This is a maintenance comparison, not evidence that changing this repo's engine version is behavior-preserving. [Release notes](https://docs.deque.com/developer-hub/2/en/dh-rn-acw/)

Recommended integration posture: document this as a migration route for teams that already own E2E journeys. Do not build a duplicate Hub uploader into a retiring runner without an actual user requirement.

## BrowserStack Accessibility Testing

BrowserStack combines automated accessibility checks within functional test suites, workflow exploration, scheduled website scanning, and shared dashboards. Its automated-test documentation describes checks on rendered states traversed by the tests and states that automated accessibility testing is available on paid plans. Browser and framework coverage varies; do not describe this as universal browser coverage. [Accessibility overview](https://browserstack.com/docs/accessibility), [Automated tests](https://browserstack.com/docs/accessibility/automated-tests)

Workflow Analyzer lets an operator interact with pages and states, scope a scan to a page or part of its DOM, then save, share, or export results. This is a useful alternative when manual exploration and centralized review matter more than a minimal local CI gate. The broader product also documents authenticated/internal testing and assisted keyboard and screen-reader workflows. Those workflows assist evaluation; they do not turn an automated result into certification. [Workflow Analyzer](https://browserstack.com/docs/accessibility/workflow-analyzer/run-workflow-analyzer), [Product overview](https://browserstack.com/docs/accessibility)

BrowserStack already offers accessibility MCP tools, including starting scans, fetching issues, comparing two runs, and saved authentication configurations. An accessibility license is required and enablement may require support. A custom MCP wrapper in this repo would therefore need a concrete missing capability to justify maintenance. [Official accessibility MCP tools](https://browserstack.com/docs/browserstack-mcp-server/tools/accessibility)

Recommended integration posture: a migration recommendation for teams accepting commercial infrastructure and cloud data processing. Validate authentication, local-network access, export portability, and the treatment of existing findings in a bounded trial before choosing it. These trial criteria are recommendations, not verified product limitations.

## Storybook accessibility addon and Vitest

Storybook's addon runs axe-core against stories and exposes violations, passes, and incomplete checks. Incomplete checks need human review. The Vitest integration runs accessibility checks alongside component tests. The `a11y.test` setting supports `off`, `todo` for warnings, and `error` for test failures, with configuration at global, component, and story scope. [Official accessibility testing guide](https://storybook.js.org/docs/writing-tests/accessibility-testing/)

This is the clearest lightweight recommendation for a team already using Storybook: make representative stories cover important variants, focus states, dialogs, errors, and interactions, then fail relevant tests in CI. A warning-only `todo` setting is not equivalent to accepting an exact set of existing selectors while blocking new violations. Storybook also cannot test states that nobody authored or interactions that tests never reach.

Recommended integration posture: link to the official workflow and, only if a real adopter needs it, provide a small companion example. Do not add Storybook as a runtime dependency or claim that component coverage replaces deployed-page evaluation. A hosted service is a separate choice; the addon recommendation does not require one.

## What the public description should make explicit

- This project produces automated accessibility regression evidence for selected rendered pages; it does not establish WCAG conformance, certify accessibility, or replace manual assistive-technology testing. W3C explicitly says that tools alone cannot determine whether a site meets accessibility standards. [WAI evaluation overview](https://w3.org/WAI/test-evaluate/)
- Template sampling reduces scan volume. It is a coverage tradeoff, not proof that unsampled routes and interaction states are accessible.
- A reviewed baseline records existing automated findings under a chosen gate. It does not mean those findings have been fixed or are acceptable to users.
- Existing browser E2E tests should generally be extended with maintained accessibility tooling when journey coverage is the primary need. Existing Storybook projects should generally check component states there.
- Managed platforms are stronger candidates when shared dashboards, assigned review, scheduled monitoring, broad infrastructure, or assisted testing are the main requirement.
- Retirement should distinguish preserved source/releases from a maintained security or browser-compatibility commitment. Document the last tested runtime and engine versions, retained limitations, and migration choices without promising future updates.

## Evidence limits and follow-up criteria

The official documentation establishes advertised capabilities, not operational quality, accuracy, security posture, or economic superiority. No prices, trial outcomes, private-source guarantees, or certifications are asserted here. Before any migration, use a small shared fixture covering an authenticated page, a dynamic dialog, an existing accepted violation, a new violation, and an inaccessible state outside the chosen sample. Compare coverage, new-issue semantics, exported evidence, manual-review handling, runtime cost, and maintenance burden. Keep that evaluation separate from any decision to buy or integrate a service.
