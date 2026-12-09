# Obsidian LifeOS Workspace

A local-first desktop LifeOS workspace template built on vanilla Obsidian Default Dark with 0 external themes, 0 network requests, and only 3 lightweight community plugins (`Dataview`, `Templater`, `Task Count`) alongside core `Obsidian Bases`.

![Obsidian LifeOS Dashboard](./assets/daily-note.png)

## Target Environment

- **Platform:** Windows 11 Desktop (`1920x1080 @ 100%`)
- **Obsidian:** `1.15.1+`, Default Dark theme, English UI
- **Scope:** Desktop only; mobile layouts and third-party themes are out of scope.

## Architecture & Key Features

- **Declarative Bento Dashboard:** A 22-line `00_Home.md` dashboard delegating UI rendering to standalone JS views (`99_Meta/Views/home-header/view.js`, `99_Meta/Views/home-today/view.js`) and a single shared runtime (`window.__lifeos` in `99_Meta/Templates/startup-lifeos.md`).
- **Unified Priority System:** Inline `[P1]`–`[P4]` task priorities styled with vivid OKLCH tokens plus an interactive priority/section popover, paired with canonical `Critical / High / Medium / Low` YAML priorities across projects and Bases.
- **Progression & Rhythm Analytics:** 100-level piecewise progression (`step-2000` curve with `200/600/1200/2000` tier milestones, `resonanceCap: 5`, weighted `P1=1.0 / P2=0.60 / P3=0.25 / P4=0.10` points, `3xP1/day` anti-inflation cap) combined with asymmetric 28-day EWMA `Rhythm` analytics and 6-sphere resonance rings.
- **6 Area Hubs & Daily Notes:** Six sphere hubs (`01_Areas/`: Tech, Career, Study, Health, Hobby, Life) powered by `Obsidian Bases` (`98_Bases/`) and custom Tokyo Night WebP covers (`99_Meta/Covers/`), alongside headerless full-height Daily Notes (`04_Daily/`) featuring a non-editable DOM masthead (live `done/total` progress counter and contextual `<- Yesterday` / `Today` / `Tomorrow ->` navigation) and `Tasks` / `Extra` / `Notes` sections.
- **Modular OKLCH CSS Layer:** Six ordered snippets (`.obsidian/snippets/00-` through `40-`) governed by strict `!important` budgets (`0` in core/typography/notes, `11/15` in Bento, `35/85` in Bases) and 0 nested `backdrop-filter` rules.
- **Built-In Regression Validator:** `99_Meta/Scripts/validate-lifeos.mjs` (**40/40 checks**) enforces JS syntax, DOM/CSS invariants, Bases schema integrity, and strict zero-Cyrillic hygiene (`i18n.zeroCyrillic`).

## Quick Start

1. Click **Use this template** on GitHub (or clone this repository locally).
2. Open the folder as a Vault in **Obsidian 1.15.1+** with **English UI** and **Default Dark** theme.
3. Enable **Community Plugins** and install `Dataview`, `Templater`, and `Task Count` (all plugin `data.json` configurations and hotkeys are pre-wired).
4. Reload Obsidian so `startup-lifeos.md` initializes `window.__lifeos`.
5. Open `00_Home.md` in **Reading View** and run the validator from the vault root to verify your setup:
   ```powershell
   node 99_Meta/Scripts/validate-lifeos.mjs
   ```

## License

[MIT](./LICENSE)
