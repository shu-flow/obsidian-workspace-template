---
trigger: glob
globs: "*.css, **/*.css"
description: "Minimalist CSS snippet rules for Obsidian 1.15 Default dark theme, glass Bento UI, and Area Hubs."
---
# Obsidian 1.15 CSS Snippet Rules

- Store snippets in `.obsidian/snippets/` (`00-` → `10-` → `15-` → `20-` → `30-` → `40-`); scope homepage via `cssclasses: [home-bento]`, hubs via `area-hub`, daily notes via `note-daily`.
- Target `body.theme-dark` with official Obsidian 1.15 variables, sphere tokens `--sphere-*` from `10-lifeos-core.css` (never duplicate hex), and `color-mix(in oklch, ...)` instead of deprecated `--color-*-rgb`.
- Enforce strict budgets:
  - `!important`: `0` in `00-`/`10-`/`15-`/`40-`, `<= 15` in `20-bento-home.css`, `<= 85` in `30-bases-clean.css`.
  - `backdrop-filter`: strictly `0` in `40-lifeos-notes.css`; never nest `backdrop-filter` on inner cards/chips or animate `backdrop-filter`, `box-shadow`, or layout properties.
- Scrollbars (Chromium 150 Windows): never set `scrollbar-width: thin` on dark popovers/views (disables `::-webkit-scrollbar` and reverts to native Windows arrows); use `6px` translucent `::-webkit-scrollbar` instead.
- Hover Preview isolation: `720×460px` strictly for standalone `.base` popovers (`:not(:has(.markdown-preview-view))`); `540×420px` (auto-height up to `420px`) for notes and `.area-hub`.
- Always include `@media (prefers-reduced-motion: reduce)` and `@media (prefers-reduced-transparency: reduce)` fallbacks (Windows desktop only; zero mobile rules).
