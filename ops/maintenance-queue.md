# Maintenance queue
Repo scope. Reconciled 2026-11-19 after the v3.4.0 release and the separate setup-uv maintenance merge. Product direction is owned by [the roadmap](../a11y-audit/ROADMAP.md). This queue records remaining work, not release authority.
## Delivered and verified
- Local maintenance on 2026-11-30 completed the deferred bundle metadata helper with explicit updates and independent mutation coverage. See [the local verification record](metadata-maintenance-2026-11-30.md). This is not part of the immutable v3.4.0 release.
- The separately reviewed remediation PRs #39, #37, #38 and #40 through #45 shipped in [v3.4.0](v3.4.0-publication-receipt.md). The scanner lock, installed-graph identity, search decoding, containment, readiness, discovery and report pin fixes are released. Synthetic baseline demonstration is evidence only; no production baseline was accepted.
- Dependabot closed duplicate PR #36 on 2026-11-19 because `follow-redirects` was current. PR #35's one-line `setup-uv` action pin update was merged separately after all ten protected checks passed on its up-to-date head. The [November 19 verification record](maintenance-verification-2026-11-19.md) identifies the exact heads and local evidence limits.
- The hosted Action consumer passes its first run with a new temporary Chrome cache and its second run with a clean package reinstall. This establishes hosted fresh acquisition. A local empty-cache attempt installed scanner packages but could not download Chrome from its provider; it did not pass. Do not treat the local failure as a product pass or the hosted pass as a local one.
- Hosted GuideCheck fetched guide 0.3.19 and its sidecar and matched the released guide SHA-256. It achieved Level 3, zero blockers and the accepted Pages `nosniff` warning. The [full response](v3.4.0-hosted-guidecheck.json) says the current hosted verifier awards Levels 1 through 3 only and reports the matching repository anchor as unverified. Level 4 is unavailable from that verifier; do not keep requesting it as a routine A11y release gate.
## Research and clarity follow-up
- The [completeness review](completeness-review-2026-11-30.md) ranks the remaining skill/report/lifecycle consistency corrections and targeted eval additions. These are recommendations, not implemented features or new public maintenance commitments.
- The [November 30 landscape review](accessibility-landscape-and-clarity-2026-11-30.md) compares alternatives and records proposed evals, demand-gated integrations and the remaining generated-report wording correction. Public archival direction is selected but not executed; see the [future assessment](public-project-future-2026-11-30.md).

## Work requiring a new trigger
- Production baseline acceptance and manual assistive-technology testing need a named adopter, target site, policy and human reviewer. Real consumer adoption needs a named repository and owner. A synthetic fixture cannot supply these decisions.
- Authenticated deterministic journeys, state-aware baseline identity, SARIF output and first-class Playwright execution are demand-gated in [the roadmap](../a11y-audit/ROADMAP.md). Start one bounded tranche only after an adopter or concrete CI failure establishes need.
- Real authenticated tracker creation remains outside the dry-run issue-planning contract and needs provider settings, data and write authority. Future consumer upgrades need exact published-pin and baseline compatibility evidence. Never automatically refresh accepted baselines.
- Revisit local fresh Chrome acquisition only in an environment that can reach the browser provider, or when diagnosing a demonstrated consumer failure. The hosted gate already proves fresh acquisition for the supported CI path.
## Standing boundaries
- Keep `fail-on new` regression and `fail-on major` total-current acceptance separate. A passing gate does not certify conformance.
- Preserve reviewed origins, redaction, sandboxing and exact axe-version baseline checks for authenticated input. The accepted Pages `nosniff` limitation is disclosed, not a hosting migration request.

## Local completeness disposition
The approved November 30 completeness tranche is [implemented and verified locally](completeness-implementation-2026-11-30.md). The remaining acceptance gap is interactive website review through a working shared Comet connection or human review. Unexecuted agent scenarios are definitions, not missing deterministic implementation. Public release/deployment/archival and private-install relocation remain separate actions.

## Browser acceptance disposition
The [interactive Comet review](browser-review-2026-11-30.md) is complete for the local landing page, including the narrow-header focus correction, keyboard scrolling and actual 200% browser zoom. The earlier connection blocker is resolved. Public delivery/archival and private-install relocation remain separate actions.
