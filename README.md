# Obsidian Workspace Template

A local-first desktop workspace system built on vanilla Obsidian Default Dark — **0** external themes, **0** network requests, **3** lightweight community plugins (`Dataview`, `Templater`, `Task Count`) alongside core `Obsidian Bases`, four zero-dependency JavaScript views, and a **42-check Node.js regression validator**.

![Obsidian LifeOS Dashboard](./assets/dashboard.png)

## Engineering Highlights

- **Declarative Cockpit & Single Shared Runtime:** A 22-line `00_Home.md` Bento cockpit delegates rendering to 4 zero-dependency JS views (`home-header`, `home-today`, `area-header`, `campaign-board`) backed by a single shared runtime (`window.__lifeos` in `99_Meta/Templates/startup-lifeos.md`) with folder-independent Auto-Reading View for hubs and project campaigns.
- **Deterministic Regression Validator:** `99_Meta/Scripts/validate-lifeos.mjs` (**42/42 checks** across 19 groups) verifies JS syntax, DOM/SVG invariants, Bases YAML schemas, CSS specificity and optics budgets, Web Clipper JSON sync, and strict English/ASCII i18n hygiene (`i18n.zeroCyrillic`).
- **Scoped OKLCH CSS Architecture (Smoked Indigo Glass):** Six ordered snippets (`.obsidian/snippets/00-` through `40-`) governed by strict per-file `!important` budget caps (`0` across core, wallpaper, typography, and notes layers; capped overrides only for core Obsidian Bases) and `0` nested `backdrop-filter` rules.
- **Machine-Readable Maintainer & Agent Contracts:** Explicit vault invariants, YAML schemas, and CSS/Bases rules documented in `AGENTS.md` and `.agents/rules/` so human maintainers and AI coding agents stay aligned without drift.

## Workflow & Analytics

- **5 Area Hubs:** Five life-sphere hubs (`Tech`, `Career`, `Health`, `Hobby`, `Life`) in `01_Areas/` powered by `98_Bases/Area_Hub.base` and local Tokyo Night WebP covers (`99_Meta/Covers/`).
- **Unified Priority & Campaign System:** Daily `## Tasks` capture with inline `[P1]`–`[P4]` priorities and an interactive priority popover; projects in `02_Projects/` use `P1–P3` (`Critical / High / Medium`) YAML priorities, the `campaign-board/view.js` interactive cockpit, reactive metadata chips, hidden Reading View Properties, and a 1-click `Edit` toggle.
- **Rhythm & Progression Engine:** 28-day asymmetric EWMA `Rhythm` analytics paired with 5-sphere resonance rings and a 100-level piecewise `step-2000` curve (`3xP1/day` anti-inflation cap and capped sphere-only Project XP strictly isolated from daily Rhythm).
- **Headerless Daily Notes & Capture:** Full-height Daily Notes (`04_Daily/`) with a non-editable DOM masthead, pre-wired hotkeys (`Alt+D` Daily Notes, `Alt+T` New Task, `Alt+Left` / `Alt+Right` navigation), and Obsidian Web Clipper JSON presets (`99_Meta/WebClipper/`).

## Repository Structure

| Path | Role |
| :--- | :--- |
| `00_Home.md` | Declarative 22-line Bento dashboard entry point |
| `01_Areas/` | 5 sphere hubs (`Tech`, `Career`, `Health`, `Hobby`, `Life`) |
| `02_Projects/`, `03_Resources/`, `04_Daily/`, `06_Archive/` | Clean content folders preserved via `.gitkeep` |
| `98_Bases/` | Core Bases schemas (`Area_Hub.base`, `Projects.base`, `Resources.base`) and `Weekly_Review.md` |
| `99_Meta/Views/` | 4 zero-dependency DataviewJS views (`home-header`, `home-today`, `area-header`, `campaign-board`) |
| `99_Meta/Scripts/validate-lifeos.mjs` | 42-check Node.js regression validator (zero npm dependencies) |
| `99_Meta/Templates/` | Shared startup runtime (`startup-lifeos.md`), daily/project templates, and task dispatcher |
| `99_Meta/WebClipper/` | Pre-configured JSON templates for Web, YouTube, and GitHub capture |
| `99_Meta/Covers/` & `Audit_Attachments.md` | Local WebP sphere covers (`<= 100 KB` each) and attachment hygiene audit view |
| `.obsidian/` | Pre-wired appearance, hotkeys, plugin `data.json` configs, and 6 CSS snippets (`00-`..`40-`) |
| `AGENTS.md` & `.agents/rules/` | Machine-readable architecture contracts for maintainers and AI agents |

## Target Environment

- **Platform:** Desktop-only scope — JS views, CSS, and the Node.js `18+` validator are cross-platform across desktop Obsidian; reference test viewport is Windows 11 Desktop (`1920x1080 @ 100–125%`)
- **Obsidian:** `1.15.1+`, Default Dark theme, English UI
- **Runtime:** Node.js `18+` (for running the validator)
- **Fonts & Background:** Optional `IBM Plex Sans / Mono Variable` fonts with graceful `Segoe UI Variable` / `Cascadia Mono` fallback. `00-wallpaper.css` embeds an offline WebP background; disable that snippet in Obsidian Settings if you want to customize or remove the wallpaper.

## Quick Start

### Verify Without Obsidian

Clone the repository and run the zero-dependency regression validator from the vault root (requires Node.js `18+`, no Obsidian installation needed):

```sh
node 99_Meta/Scripts/validate-lifeos.mjs
```

### Open in Obsidian

1. Click **Use this template** on GitHub (or use your local clone).
2. Open the folder as a Vault in **Obsidian 1.15.1+** with **English UI** and **Default Dark** theme.
3. Disable **Restricted Mode** under *Settings -> Community plugins* and install `Dataview`, `Templater`, and `Task Count` (all plugin `data.json` configs and hotkeys are pre-wired).
4. Reload Obsidian (`Ctrl+R`) so `99_Meta/Templates/startup-lifeos.md` initializes `window.__lifeos`.
5. Open `00_Home.md` in **Reading View** (`Ctrl+E`; Area Hubs and project notes auto-switch to Reading View).

## License

[MIT](./LICENSE)
