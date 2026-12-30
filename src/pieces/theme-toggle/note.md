# Theme toggle

Switch between light, dark and system themes. The transition spreads from the button. Activating it again reverses the transition from its current position.

- It writes `data-xpui-theme` (the choice) and `data-xpui-ground` (the look) on the `html` element, or on the nearest
  `data-xpui-theme-area`. Other toggles on the page follow.
- It keeps nothing itself. Save `detail.theme` from `xpui-theme-toggle-change` under `xpui-theme`, and put this in the `head`,
  before the styles, so that nothing flashes while the page loads:
  `<script>{let t;try{t=localStorage.getItem("xpui-theme")}catch{}const r=document.documentElement;r.dataset.xpuiTheme=t??="system";r.dataset.xpuiGround=t=="system"?matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light":t}</script>`
- A page with a theme of its own sets it in that event: it comes while the edge has not begun, so it is part of the spread.
- The next press always looks different, except the one from "Light" or "Dark" back to the same look of the system.
- Less movement, or a browser without view transitions: the look changes at once. Without JavaScript the button is not shown.
- Follows corners, spacing and speed. The accent only in its focus ring.
