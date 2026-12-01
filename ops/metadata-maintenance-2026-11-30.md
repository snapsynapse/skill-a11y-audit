# Bundle metadata maintenance
Repo scope. Implemented locally on 2026-11-30 from the deferred preventive recommendation in the November 18 remediation record. Source base: `0c1a18854ce29605bfb1aaab0a3007c0bf0ea72a` after the approved fast-forward. This record establishes local completion, not remote delivery or release.
## Result
`scripts/bundle-metadata.mjs` exposes read-only checks and explicit named-file/version/date updates. It validates the complete proposed inventory before atomically replacing only `a11y-audit/MANIFEST.yaml`. It preserves comments/notes, requires deliberate header and changelog changes, rejects unselected drift, unsafe/missing/unlisted/duplicate paths and filesystem aliases, and advances the bundle revision from the explicitly revised highest file version. Manual inventory additions/removals and change summaries remain review decisions.
`CONTRIBUTING.md` documents `npm run metadata:check` and the explicit update command. The existing independent manifest validator remains in place. The full validate command exercises mutation fixtures without requiring scanner/browser downloads for this helper.
## Verification
- Node 26.13.1 and system Ruby 2.6.10: 13 behavior fixture groups plus seven actual CLI rejection cases passed.
- Fixtures exercise deliberate multi-file updates, unchanged source/synthetic-baseline digests, read-only checks, stale hashes and headers, explicit version progression, idempotence, dates, missing/unlisted/duplicate paths, direct aliases and root symlinks with and without trailing separators.
- Independent review reproduced two initial issues: missing date values accepted as check mode, and a trailing slash bypassing bundle-root symlink rejection. Both were fixed, converted into tests and independently rechecked. Final focused review: PASS, no concrete residual finding.
- Full bundle validation after both fixes: 43/43 passed. Actual bundle check and diff whitespace checks passed.
- Package/runtime version remains 3.4.0; inventory revision is 64. No scanner runtime, dependency graph, guide pin, release artifact, accessibility policy or accepted baseline was changed. Browser/consumer reacquisition was not repeated for this metadata-only change.
## Remaining boundary
The helper is locally complete. Commit, push, hosted checks, merge and any future publication remain distinguishable stages. The repo's public future is assessed separately; this change does not authorize retirement or expand product scope.
