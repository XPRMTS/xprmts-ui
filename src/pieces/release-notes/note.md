# Release notes

Show releases in date order, newest first. The first version opens by default. Select a version to see its changes.
You can keep several versions open for comparison.

```html
<ol class="xpui-release-notes" data-xpui="release-notes" aria-label="Release notes">
  <li class="xpui-release-notes__board" data-xpui-latest>
    <details class="xpui-release-notes__slate" open>
      <summary class="xpui-release-notes__head" aria-label="Version 2.4.0, latest, December 8, 2026, 3 changes">
        <span class="xpui-release-notes__stick" aria-hidden="true"></span>
        <span class="xpui-release-notes__number">2.4.0</span>
        <span class="xpui-release-notes__tag">Latest</span>
        <time class="xpui-release-notes__date" datetime="2026-12-08">Dec 8, 2026</time>
      </summary>
      <div class="xpui-release-notes__notes">
        <ul class="xpui-release-notes__list">
          <li class="xpui-release-notes__change"><span class="xpui-release-notes__kind">Added</span> <span class="xpui-release-notes__words">Two proofs side by side.</span></li>
        </ul>
      </div>
    </details>
  </li>
  <!-- older releases: the same, without data-xpui-latest and open, with "2 changes" in the tag -->
</ol>
```

Use `releaseBoards(releases)` in `markup.ts` to create this list. Give each release a version, an ISO date and an array of changes.
Each change has a short `kind` and a sentence in `words`. Invalid dates cause an error.
The Releases control shows one to four sample versions.

Press Enter or Space on a version to open or close it. Native `details` elements work without JavaScript.
With JavaScript, the icon and the notes move together. Select the same version again to reverse the movement.
Reduced motion applies the change immediately. Use the native `toggle` event to track open versions.

The timeline uses the theme accent for open versions. Headers follow the corner and spacing settings.
Below 300 px, the date moves under the version number. Long version numbers wrap in their own column.
