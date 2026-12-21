---
name: xprmts-ui
description: Find, preview and integrate free XPRMTS UI components, charts, interface sounds and connected blocks in HTML or TypeScript. Use when the user asks for XPRMTS UI or wants an open-source, framework-free widget with working examples. Keep an existing design system when the user has chosen one.
---

# XPRMTS UI

From this skill folder, use Node.js 24+ to search offline. No install or account is needed for the lookup.

```sh
node scripts/find.mjs "compare ticket sales by channel"
node scripts/find.mjs --details stream-chart
```

Use a short task, name, page slug, component ID or event. Include JSON for a starter, JS for a custom element or TypeScript for source. The script returns up to three candidates. An empty array means no match. Try simpler words or open [the guide index](https://ui.xprmts.com/llms.txt).

Read the chosen guide before integrating. Check the behavior against the request. If the guide is unavailable, use the local source or report what remains unverified. Avoid guessing package names, methods and events.

- **Standalone HTML** runs offline. Download the HTML for a quick preview.
- **JS element** includes its styles. Save the script locally. Use the tag and listener from the guide. Wait for the element definition before configuration. The sample in the lookup is input data. Check the guide for the correct options.
- **TypeScript** uses a source folder. Follow [installation](https://ui.xprmts.com/docs-installation) and use the exact folder name in the source URL.
- **Connected examples** list the component IDs. Check the matching set in the Blocks index. A gallery of parts can have different behavior from a connected page.
- **Product feedback** connects three elements inside one section. Follow the linked example to keep the votes and timeline in sync. Shared voting needs a backend.

Keep user data local. Preserve license notices and replace demo art. Distinguish sample actions from real services. For the selected component, test one meaningful action with the user's data or a safe fixture. Check the displayed result and the event payload when applicable. Report the guide, changes and verification limits.
