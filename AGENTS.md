## XPRMTS UI engineering checks

Read the [project playbook](docs/qa.md) and any closer instructions before editing. Start from an isolated checkout of the current default branch for new work. Preserve unrelated changes. Use Node 24, npm ci, npm run check, npm run build, npm run gallery -- --all and npm run test:browser.

Before an authorized merge, check the current head against the latest default branch. Require a successful Visual and performance checks / compare job and all applicable CI and provider checks. Inspect the diff, open review findings and evidence. Stop for a draft, conflict, outdated base, missing result, failure or unresolved blocker. Recheck after pushes. Pin the merge to the verified head. Report the resulting commit and post-merge checks.
