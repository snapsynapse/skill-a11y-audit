# Contributing

## Scope

This repository packages a public agent skill bundle. Keep changes
focused on:

- skill behavior
- bundled references
- bundled helper scripts
- eval coverage
- sample artifacts
- repository validation and publishing support

## Current lifecycle

Public maintenance ended on November 30, 2026 because Sam was the only person
running the project. Read-only GitHub archival is a separate setting and is not
claimed by this documentation. The development instructions below are retained
for reproducibility and forks; they do not promise contribution review,
security updates or continuing browser compatibility. The preserved
[roadmap](a11y-audit/ROADMAP.md) is not a delivery commitment.

## Before Opening a PR

Use Node.js 22.12.0 or later. The CI matrix includes the exact minimum.

Run the same validation command used in the GitHub Actions workflow:
Literal
```bash
npm run validate
```

For scanner runtime or dependency changes, also run `npm run eval:browser`
and `npm run eval:consumer`. The consumer check needs Ruby, npm, network,
and loopback access; it downloads Chrome into a temporary cache and executes
the Action shell steps from a separate workspace. Hosted CI still validates
setup-node, artifact uploads, and actual pull-request base/head objects.

If you update bundle files, also keep these in sync:

- `a11y-audit/MANIFEST.yaml`
- `a11y-audit/CHANGELOG.md`
- `a11y-audit/ROADMAP.md` when priorities or product boundaries change

## Bundle Metadata

Check inventory hashes, embedded versions and complete file coverage without writing:
Literal
```bash
npm run metadata:check
```
For a deliberate update, first edit the source version headers and changelog.
Choose the changed file's next inventory version explicitly. Include the changelog
with a new highest version so the bundle revision advances. Files without headers,
such as lockfiles, still need an explicit inventory version. The helper validates
the entire candidate and changes only `a11y-audit/MANIFEST.yaml`; it preserves
comments and notes and does not update source headers, guide pins or baselines.

Repeat `--update` for every changed inventory file in the same invocation.
The date must be the actual revision date in YYYY-MM-DD form. The following
command updates one changed file plus the deliberately revised changelog.
Replace: FILE_PATH -> the changed file's bundle-relative path, such as the path shown in the manifest.
Replace: FILE_VERSION -> the explicitly selected next inventory version, matching its header when present.
Replace: CHANGELOG_VERSION -> the new changelog version, higher than the current bundle revision.
Replace: REVISION_DATE -> the actual revision date in YYYY-MM-DD form.
Customize
```bash
npm run metadata:update -- --date REVISION_DATE --update FILE_PATH=FILE_VERSION --update CHANGELOG.md=CHANGELOG_VERSION
```
Missing/unlisted files, aliases, duplicate entries, decreasing versions and
unselected drift fail before publication. Adding or removing inventory entries
and writing change summaries remain reviewed edits. `npm run validate` retains
the independent inventory validator and exercises the helper's mutation fixtures.

## Editing Rules

- Keep `a11y-audit/SKILL.md` portable across Claude Code and Codex.
- Put detailed or variant-specific guidance in `references/` rather than
  bloating `SKILL.md`.
- Prefer updating bundled scripts in `scripts/` over reintroducing large
  inline code templates.
- Keep mutable project state out of the skill directory. Use
  workspace-local `.a11y-audit/PROJECT_CONTEXT.md`.

## Validation Philosophy

- Structural validation is not enough when behavior changes.
- If you change runtime behavior, add or update an executable eval in
  `a11y-audit/evals/run-evals.js` and record the expectation in
  `a11y-audit/evals/evals.json`.
- If you add a new helper or output mode, include at least one sample
  artifact or explicit eval expectation.

## Pull Requests

Include:

- what changed
- why it changed
- how it was validated
- any remaining gaps or unvalidated paths

## Documentation and evidence checks

Run the static documentation contract and its mutation fixtures:
Literal
```sh
npm run check:docs
npm run eval:docs
```
The check covers selected reader-facing Markdown links/anchors, HTML fragments
and IDs, executable command labels/replacements, and synchronized llms copies.
It does not establish external link availability or visual/browser acceptance.

The workflow graphic source is `imgs/workflow.svg`. With librsvg installed,
regenerate both PNG copies from the repository root (last rendered with
rsvg-convert 2.63.4; fonts/renderers can change bytes):
Literal
```sh
rsvg-convert -o imgs/og.png imgs/workflow.svg
cp imgs/og.png docs/imgs/og.png
```
Guide 0.3.20 acquires v3.4.1 source and pins that release's executable bytes.
Validation checks guide pins against the prepared source; the Pages gate also
requires the selected release, site and acquisition artifacts to match. Keep
current-source integrity and provider-confirmed publication evidence distinct.
Do not overwrite a released tag, publish changed runtime bytes under an old
version or bypass the Pages release identity gate. Retained v3.4.0 guide records
are historical evidence, not verification of v3.4.1.
