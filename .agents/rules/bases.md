---
trigger: glob
globs: "*.base, **/*.base"
description: "Obsidian 1.15 Bases YAML syntax, safe `note.area` filtering, table-first embeds, and property conventions."
---
# Obsidian 1.15 Bases Rules

- `.base` files must be valid YAML without Markdown frontmatter (`---` causes parse errors).
- In `Area_Hub.base`, filter area membership via typed `note.area` checks (`.isType("link"|"string"|"list")`), never `file.hasLink(this.file)`; reserve `file.hasLink(this.file)` strictly for `Related.base`.
- Use `type: table` (not `type: list`) for embedded hub/dashboard views to avoid Bases 1.14–1.15 list virtualizer glitches and empty-state bugs; omit `summaries` on empty-prone dashboard/hub tables.
- Use native `file.*` properties, `note.due` (never `deadline`), and `formula.*`; keep pure `<div>` tracks inside `html()` instead of `<progress>` (guard against division by zero).
- Exclude archived/system folders via `'!file.inFolder("06_Archive")'` and `'!file.inFolder("99_Meta")'` unless building an archive/audit view.
- Keep project statuses exact Title Case (`Active`, `Backlog`, `Paused`, `Done`, `Archived`); in Kanban views, filter out empty statuses (`!status.isEmpty()` / `!note.status.isEmpty()`) and never include `null` in `groupOrder`.
