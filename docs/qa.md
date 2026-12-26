# XPRMTS UI verification

Developers should be able to install a component and operate it by keyboard with predictable state and events.

## Design and architecture

Use CONTRIBUTING.md and the nearest example in gallery. Preserve accessible naming, focus, tokens and attribution.

The installable pieces live in src. The gallery and examples demonstrate integration. See docs/data.md and docs/example-guide.md for local inputs and service boundaries.

## Safety

Test with synthetic data. Keep credentials, local paths and unpublished assets out of examples. Follow SECURITY.md for sensitive reports. A PR merge never authorizes publishing a package.

## Checks

Use Node 24, npm ci, npm run check, npm run build, npm run gallery -- --all and npm run test:browser.

Exercise Tab, Space and Enter. Verify focus, pressed state and event payloads for Bookmark and Like. Move between prints in both directions.

The visual and performance workflow builds or serves the base and proposed merge in isolation. It compares five cold loads per side at 1440 and 390 CSS pixels. The candidate also runs the interaction checks in `.github/qa/journey.mjs`. Phone coverage uses emulation. External requests are blocked in the browser.

Open the compare job summary and its visual-evidence artifact. Inspect both views, including the journey screenshots. Investigate unexpected diffs, new overflow, browser errors and weight growth. Record the reason for an intentional change in the PR. Keep approved assets and limits intact during diagnosis.

## Change review

Record the user-visible goal, the relevant existing decision, the options considered and the reason for a new convention. Include the tested revision, exact commands, results, gaps and rollback in the PR. Revert the scoped change through review if a regression is confirmed. A review or merge does not authorize a separate deployment.
