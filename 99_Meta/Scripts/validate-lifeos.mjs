import fs from "node:fs";
import path from "node:path";

const VAULT_ROOT = process.cwd();
const errors = [];
const checks = [];

const ok = (name) => checks.push(`OK: ${name}`);
const fail = (name, detail) => errors.push(`FAIL: ${name} -> ${detail}`);

const readRel = (relPath) => {
  const full = path.join(VAULT_ROOT, relPath);
  if (!fs.existsSync(full)) {
    fail("File exists", `Missing ${relPath}`);
    return null;
  }
  return fs.readFileSync(full, "utf8");
};

const listRelFiles = (relDir, ext) => {
  const full = path.join(VAULT_ROOT, relDir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter((f) => f.endsWith(ext))
    .map((f) => path.posix.join(relDir, f));
};

const stripCssComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

const extractDataviewJsBlocks = (md) => {
  const blocks = [];
  const re = /(?:^|\r?\n)>?\s*```dataviewjs\r?\n([\s\S]*?)\r?\n>?\s*```/g;
  let m;
  while ((m = re.exec(md)) !== null) {
    const code = m[1]
      .split(/\r?\n/)
      .map((line) => line.replace(/^>\s?/, ""))
      .join("\n");
    blocks.push(code);
  }
  return blocks;
};

// 1. Snippets order & appearance.json
const expectedSnippets = [
  "00-wallpaper.css",
  "10-lifeos-core.css",
  "15-lifeos-typography.css",
  "20-bento-home.css",
  "30-bases-clean.css",
  "40-lifeos-notes.css"
];
const snippetsDir = path.join(VAULT_ROOT, ".obsidian/snippets");
const actualSnippets = fs.existsSync(snippetsDir)
  ? fs.readdirSync(snippetsDir).filter((f) => f.endsWith(".css")).sort()
  : [];

if (JSON.stringify(actualSnippets) === JSON.stringify(expectedSnippets)) {
  ok("Exactly 6 expected CSS snippets exist");
} else {
  fail("CSS snippets list", `Expected ${expectedSnippets.join(", ")}, got ${actualSnippets.join(", ")}`);
}

const appearanceRaw = readRel(".obsidian/appearance.json");
if (appearanceRaw) {
  const appearance = JSON.parse(appearanceRaw);
  const expectedIds = expectedSnippets.map((s) => s.replace(/\.css$/, ""));
  if (JSON.stringify(appearance.enabledCssSnippets) === JSON.stringify(expectedIds)) {
    ok("appearance.json enabledCssSnippets order matches 00 -> 10 -> 15 -> 20 -> 30 -> 40");
  } else {
    fail("appearance.json order", `Got ${JSON.stringify(appearance.enabledCssSnippets)}`);
  }
}

// 2. CSS !important limits, forbidden properties & nested backdrop-filter
const importantLimits = {
  "00-wallpaper.css": 0,
  "10-lifeos-core.css": 0,
  "15-lifeos-typography.css": 0,
  "20-bento-home.css": 15,
  "30-bases-clean.css": 85,
  "40-lifeos-notes.css": 0
};

const forbiddenCssPatterns = [
  { name: "mobile selector", re: /\b(?:is-mobile|is-phone)\b/i },
  { name: "will-change", re: /\bwill-change\s*:/i },
  { name: "-webkit-font-smoothing", re: /-webkit-font-smoothing\s*:/i }
];

const cssContents = {};
for (const file of expectedSnippets) {
  const rel = `.obsidian/snippets/${file}`;
  const raw = readRel(rel);
  if (!raw) continue;
  cssContents[file] = raw;
  const clean = stripCssComments(raw);
  const impCount = (clean.match(/!important/g) || []).length;
  const limit = importantLimits[file];
  if (impCount <= limit) {
    ok(`${file} !important count (${impCount} <= ${limit})`);
  } else {
    fail(`${file} !important limit`, `${impCount} > ${limit}`);
  }
  for (const pat of forbiddenCssPatterns) {
    if (pat.re.test(clean)) {
      fail(`${file} forbidden ${pat.name}`, `Matched ${pat.re}`);
    }
  }
}

// Check nested backdrop-filter in 20-bento-home.css / 30- / 40-
const nestedBlurSelectors = [
  ".callout-content",
  ".bases-embed",
  ".bases-view",
  ".lo-badge",
  ".bento-sphere-chip",
  ".bento-task-badge",
  ".bento-task-row",
  ".lifeos-prio-popover"
];
for (const file of ["20-bento-home.css", "30-bases-clean.css", "40-lifeos-notes.css"]) {
  const clean = stripCssComments(cssContents[file] || "");
  const blocks = clean.split("}");
  for (const blk of blocks) {
    const parts = blk.split("{");
    if (parts.length < 2) continue;
    const selector = parts[0];
    const body = parts.slice(1).join("{");
    if (!/backdrop-filter\s*:\s*(?!none)/i.test(body)) continue;
    if (nestedBlurSelectors.some((ns) => selector.includes(ns))) {
      fail(`${file} nested backdrop-filter`, `Selector ${selector.trim()} uses backdrop-filter`);
    }
  }
}
ok("0 nested backdrop-filter rules on inner cards/badges/chips");

// 3. 10-lifeos-core.css required tokens, components & v1.5 modal invariants
const coreCss = cssContents["10-lifeos-core.css"] || "";
const coreCssClean = stripCssComments(coreCss);
for (const token of [
  "--lifeos-bg-deep",
  "--lifeos-bg-base",
  "--lifeos-bg-elev",
  "--prio-critical",
  "--status-active",
  "--res-inbox",
  "--due-overdue",
  "--ease-ui: cubic-bezier(0.2, 0, 0, 1)",
  "--ease-spring-snappy: linear(",
  "--lo-ico-prio-critical",
  "--lo-ico-status-active",
  ".lo-badge",
  ".lo-dash",
  ".lo-empty",
  ":focus-visible",
  ":focus:not(:focus-visible)",
  "data-daily-label"
]) {
  if (!coreCss.includes(token)) {
    fail("10-lifeos-core.css token/component", `Missing ${token}`);
  }
}
if (/scrollbar-width\s*:\s*thin/i.test(coreCssClean)) {
  fail("10-lifeos-core.css scrollbar", "Forbidden scrollbar-width: thin (use ::-webkit-scrollbar)");
}
if (/#(?:4c58be|5e6ad2)\b/i.test(coreCssClean)) {
  fail("10-lifeos-core.css legacy modal hex", "Forbidden hardcoded #4c58be / #5e6ad2");
}
if (/rgba\(\s*15\s*,\s*20\s*,\s*34\b/i.test(coreCssClean)) {
  fail("10-lifeos-core.css legacy modal surface", "Forbidden hardcoded rgba(15, 20, 34, ...)");
}
for (const m of coreCssClean.matchAll(/\.lifeos-modal-backdrop[^{]*\{([^}]*)\}/g)) {
  if (/backdrop-filter\s*:/i.test(m[1])) {
    fail("10-lifeos-core.css modal backdrop", "Forbidden backdrop-filter on .lifeos-modal-backdrop");
  }
}
for (const m of coreCssClean.matchAll(/\.lifeos-modal-label[^{]*\{([^}]*)\}/g)) {
  if (/text-transform\s*:\s*uppercase/i.test(m[1])) {
    fail("10-lifeos-core.css modal label", "Forbidden text-transform: uppercase on .lifeos-modal-label");
  }
}
ok("10-lifeos-core.css tokens, --lo-ico-* masks, v1.5 modals, .lo-badge, .lo-dash, .lo-empty, :focus-visible & 144Hz curves verified");

// 4. 20-bento-home.css layout, optics & reduced-transparency
const homeCss = cssContents["20-bento-home.css"] || "";
for (const req of [
  "--lo-badge-alpha: 86%",
  "container-name: home-bento",
  "@container home-bento (min-width: 1220px)",
  "@container home-bento (min-width: 780px) and (max-width: 1219px)",
  "@container home-bento (max-width: 779px)",
  "minmax(0, 25fr) minmax(0, 13.3fr) minmax(0, 21.7fr)",
  "overscroll-behavior: contain",
  "scrollbar-gutter: stable",
  "prefers-reduced-transparency: reduce"
]) {
  if (!homeCss.includes(req)) {
    fail("20-bento-home.css requirement", `Missing ${req}`);
  }
}
if (homeCss.includes("max-width: 0")) {
  fail("20-bento-home.css table cell regression", "Forbidden max-width: 0 breaks Bases table column rendering");
}
ok("20-bento-home.css container queries, scrim optics, scroll & overflow guards verified");

// 5. 30-bases-clean.css auto-grid, empty cell, 140ms empty state & full-width geometry
const basesCss = cssContents["30-bases-clean.css"] || "";
for (const req of [
  'alt~="auto-grid"',
  ".value-empty::after",
  'content: "—"',
  "140ms",
  "@keyframes lo-empty-in",
  "prefers-reduced-motion: reduce",
  "min-width: 100%",
  "max-width: 100%",
  ":not(:has(.bases-tbody .bases-tr))",
  ".note-knowledge",
  'content: "Записей пока нет"'
]) {
  if (!basesCss.includes(req)) {
    fail("30-bases-clean.css requirement", `Missing ${req}`);
  }
}
if (basesCss.includes("max-width: 0")) {
  fail("30-bases-clean.css table cell regression", "Forbidden max-width: 0 breaks Bases table column rendering");
}
if (/\.bases-table-container\s*\{[^}]*(?:display\s*:\s*none|height\s*:\s*0(?:\D|$))/i.test(basesCss) || /\.bases-table-container\s*\{[^}]*(?:display\s*:\s*none|height\s*:\s*0(?:\D|$))/i.test(homeCss)) {
  fail("Bases table-container deadlock", "Forbidden display: none or height: 0 on .bases-table-container breaks ResizeObserver row mounting");
}
if (/--bases-table-row-height\s*:/i.test(stripCssComments(basesCss + homeCss))) {
  fail("Bases row height invariant", "Forbidden override of --bases-table-row-height");
}
ok("30-bases-clean.css auto-grid, full-width geometry, em-dash & 140ms empty state verified");

// 6. 40-lifeos-notes.css hybrid project properties compaction, Area Hub showcase & Home header isolation
const notesCss = cssContents["40-lifeos-notes.css"] || "";
const notesCssClean = stripCssComments(notesCss);
if (/backdrop-filter\s*:/i.test(notesCssClean)) {
  fail("40-lifeos-notes.css backdrop-filter", "Forbidden backdrop-filter in 40-lifeos-notes.css");
}
for (const req of [
  "repeat(auto-fit, minmax(240px, 1fr))",
  ".metadata-container:not(.is-collapsed) .metadata-properties-heading",
  '[data-property-key="tasks_uncompleted"]',
  '[data-property-key="cssclasses"]',
  ':not(:has(.home-bento)) > .view-header',
  "container-name: area-hub",
  "@container area-hub (max-width: 760px)",
  'alt~="hub-half"',
  ".popover.hover-popover:has(.markdown-preview-view.area-hub)",
  ".ah-action-btn"
]) {
  if (!notesCss.includes(req)) {
    fail("40-lifeos-notes.css requirement", `Missing ${req}`);
  }
}
if (!coreCss.includes(".popover.hover-popover:has(.bases-view):not(:has(.markdown-preview-view))")) {
  fail("10-lifeos-core.css Hover Preview", "Missing narrowed :not(:has(.markdown-preview-view)) selector");
}
const typoCss = cssContents["15-lifeos-typography.css"] || "";
if (!typoCss.includes('[data-property-key="tasks_uncompleted"]')) {
  fail("15-lifeos-typography.css", 'Missing [data-property-key="tasks_uncompleted"]');
}
ok("40-lifeos-notes.css Reading View .note-project Properties grid, Area Hub showcase, 0 backdrop-filter & Hover Preview isolation verified");

// 7. No legacy sphere hex outside 10-lifeos-core.css & aligned SVG covers
const legacyHexRe = /#(?:38bdf8|a855f7|f59e0b|22c55e|ec4899|94a3b8)\b/i;
const filesToScanHex = [
  "00_Home.md",
  ...listRelFiles("01_Areas", ".md"),
  ...listRelFiles("99_Meta/Templates", ".md"),
  ...listRelFiles("99_Meta/Covers", ".svg"),
  ".obsidian/snippets/15-lifeos-typography.css",
  ".obsidian/snippets/20-bento-home.css",
  ".obsidian/snippets/30-bases-clean.css",
  ".obsidian/snippets/40-lifeos-notes.css"
];
for (const rel of filesToScanHex) {
  const txt = readRel(rel);
  if (txt && legacyHexRe.test(txt)) {
    fail(`${rel} legacy sphere hex`, "Found hardcoded sphere hex color");
  }
}
const coverExpectations = {
  "99_Meta/Covers/area-tech.svg": { hex: "#0ecafb", label: "ТЕХНОЛОГИИ" },
  "99_Meta/Covers/area-career.svg": { hex: "#f0bc12", label: "КАРЬЕРА" },
  "99_Meta/Covers/area-study.svg": { hex: "#ba98fe", label: "ОБУЧЕНИЕ" },
  "99_Meta/Covers/area-health.svg": { hex: "#51dd83", label: "ЗДОРОВЬЕ" },
  "99_Meta/Covers/area-hobby.svg": { hex: "#fe8863", label: "ХОББИ" },
  "99_Meta/Covers/area-life.svg": { hex: "#fe79b9", label: "ЖИЗНЬ" }
};
for (const [rel, exp] of Object.entries(coverExpectations)) {
  const txt = readRel(rel) || "";
  if (!txt.toLowerCase().includes(exp.hex)) {
    fail(`${rel} palette`, `Expected OKLCH sRGB color ${exp.hex}`);
  }
  if (!txt.includes(exp.label)) {
    fail(`${rel} label`, `Expected 1-word label ${exp.label}`);
  }
}
ok("0 legacy sphere hex colors & all 6 SVG covers match OKLCH sphere palette");

// 8. JS checks: 0 forbidden DOM contains calls, 0 inline style.color/backgroundColor, syntax check
const forbiddenContainsRe = new RegExp("\\.con" + "tains\\(");
const homeMd = readRel("00_Home.md") || "";
const homeBlocks = extractDataviewJsBlocks(homeMd);
if (homeBlocks.length !== 3) {
  fail("00_Home.md dataviewjs blocks", `Expected 3 blocks, found ${homeBlocks.length}`);
} else {
  homeBlocks.forEach((code, idx) => {
    try {
      new Function(code);
    } catch (err) {
      fail(`00_Home.md dataviewjs[${idx}] syntax`, err.message);
    }
    if (forbiddenContainsRe.test(code)) {
      fail(`00_Home.md dataviewjs[${idx}]`, "Forbidden DOM contains() call");
    }
    if (/\.style\.(?:color|backgroundColor)\s*=/.test(code)) {
      fail(`00_Home.md dataviewjs[${idx}]`, "Forbidden inline style.color / style.backgroundColor");
    }
  });
  ok("00_Home.md dataviewjs syntax, 0 contains(), 0 inline sphere colors");
}

const auditMd = readRel("99_Meta/Audit_Attachments.md") || "";
const auditBlocks = extractDataviewJsBlocks(auditMd);
if (auditBlocks.length !== 1) {
  fail("Audit_Attachments.md dataviewjs", `Expected 1 block, found ${auditBlocks.length}`);
} else {
  const code = auditBlocks[0];
  try {
    new Function(`return (async () => {\n${code}\n})`);
  } catch (err) {
    fail("Audit_Attachments.md dataviewjs syntax", err.message);
  }
  if (forbiddenContainsRe.test(code)) {
    fail("Audit_Attachments.md dataviewjs", "Forbidden DOM contains() call");
  }
  if (/\.style\.(?:color|backgroundColor)\s*=/.test(code)) {
    fail("Audit_Attachments.md dataviewjs", "Forbidden inline style.color / style.backgroundColor");
  }
  ok("Audit_Attachments.md dataviewjs syntax, 0 contains(), 0 inline sphere colors");
}

for (const rel of [...listRelFiles("99_Meta/Templates", ".md"), ...listRelFiles("99_Meta/Scripts", ".mjs")]) {
  const txt = readRel(rel);
  if (!txt) continue;
  if (forbiddenContainsRe.test(txt)) {
    fail(`${rel} JS check`, "Forbidden DOM call");
  }
  if (/\.style\.(?:color|backgroundColor)\s*=/.test(txt)) {
    fail(`${rel} inline style check`, "Forbidden inline style.color / style.backgroundColor");
  }
}

const startupMd = readRel("99_Meta/Templates/startup-lifeos.md") || "";
const startupMatch = startupMd.match(/^<%\*([\s\S]*?)-?%>\s*$/);
if (!startupMatch) {
  fail("startup-lifeos.md", "Expected single Templater <%* ... -%> script block");
} else {
  try {
    new Function(`return (async () => {\n${startupMatch[1]}\n})`);
  } catch (err) {
    fail("startup-lifeos.md syntax", err.message);
  }
  for (const req of [
    "window.LIFEOS_SCHEMA",
    "window.__lifeosModals",
    "window.__lifeosRhythm",
    "tasks_uncompleted: 0",
    "dataview:index-ready",
    "lifeos:rhythm-ready",
    'app.workspace.on("file-open"',
    "data-daily-label",
    "window.__lifeosDailyNavCleanup",
    'label: "P1"',
    'label: "P2"',
    'label: "P3"',
    'label: "P4"',
    "schemaVersion: 4",
    "todayP1Done",
    "piecewise-growth"
  ]) {
    if (!startupMd.includes(req)) {
      fail("startup-lifeos.md content", `Missing ${req}`);
    }
  }
  if (/["'`][^"'`]*иде[яи][^"'`]*["'`]/i.test(startupMd)) {
    fail("startup-lifeos.md copy", 'Forbidden legacy string literal "Идея"/"идеи"');
  }
}

const areaHeaderJs = readRel("99_Meta/Views/area-header/view.js") || "";
if (areaHeaderJs) {
  try {
    new Function(`return (async () => {\n${areaHeaderJs}\n})`);
  } catch (err) {
    fail("99_Meta/Views/area-header/view.js syntax", err.message);
  }
  if (forbiddenContainsRe.test(areaHeaderJs)) {
    fail("99_Meta/Views/area-header/view.js", "Forbidden DOM call");
  }
  if (/\.style\.(?:color|backgroundColor)\s*=/.test(areaHeaderJs)) {
    fail("99_Meta/Views/area-header/view.js", "Forbidden inline style.color / style.backgroundColor");
  }
  if (/svg\.setAttribute\(\s*["']aria-label["']/.test(areaHeaderJs)) {
    fail("99_Meta/Views/area-header/view.js", "Forbidden aria-label on SVG");
  }
  for (const req of [
    "createDocumentFragment",
    'aria-hidden", "true"',
    "ah-slot-actions",
    "window.__lifeosModals",
    "defaultArea",
    'openLinkText("00_Home"',
    "lifeos:rhythm-ready",
    "recentPts",
    "totalPts"
  ]) {
    if (!areaHeaderJs.includes(req)) {
      fail("99_Meta/Views/area-header/view.js", `Missing ${req}`);
    }
  }
}
ok("Templates, Scripts, startup-lifeos & area-header/view.js syntax and invariants verified");

// 9. 00_Home.md required blocks, schema, empty states & headings
for (const req of [
  "LIFEOS_SCHEMA",
  "window.__lifeosModals",
  "window.__lifeosModals?.isOpen()",
  "> [!bento-header]",
  "> [!bento-spheres]",
  "> [!bento-today] Сегодня",
  "> [!bento-projects] Проекты",
  "> [!bento-ideas] База знаний",
  "> [!bento-resources] Входящие ресурсы",
  "На сегодня задач нет",
  "Все задачи на сегодня выполнены",
  "lo-empty--done",
  "bento-task-badge--prio",
  "schemaVersion: 4",
  "todayP1Done",
  "piecewise-growth"
]) {
  if (!homeMd.includes(req)) {
    fail("00_Home.md content", `Missing ${req}`);
  }
}
if (homeMd.includes("openLifeosModal")) {
  fail("00_Home.md dedup", "Forbidden duplicated openLifeosModal in 00_Home.md");
}
ok("00_Home.md flat callouts, window.__lifeosModals delegation, 4 Today states & Входящие ресурсы verified");

// 10. Area hubs: flat showcase structure, 1-word titles & 3 base embeds
const areaExpectations = {
  "01_Areas/Tech.md": { title: "Технологии", slug: "tech", projView: "Проекты" },
  "01_Areas/Career.md": { title: "Карьера", slug: "career", projView: "Проекты" },
  "01_Areas/Study.md": { title: "Обучение", slug: "study", projView: "Проекты" },
  "01_Areas/Health.md": { title: "Здоровье", slug: "health", projView: "Проекты · Лайт" },
  "01_Areas/Hobby.md": { title: "Хобби", slug: "hobby", projView: "Проекты · Лайт" },
  "01_Areas/Life.md": { title: "Жизнь", slug: "life", projView: "Проекты" }
};
for (const [rel, exp] of Object.entries(areaExpectations)) {
  const txt = readRel(rel) || "";
  if (!txt.includes(`title: ${exp.title}`)) {
    fail(`${rel} title`, `Expected title: ${exp.title}`);
  }
  if (!txt.includes(`cssclasses: [area-hub, area-${exp.slug}]`)) {
    fail(`${rel} cssclasses`, `Expected cssclasses: [area-hub, area-${exp.slug}]`);
  }
  if (!txt.includes('await dv.view("99_Meta/Views/area-header")')) {
    fail(`${rel} header view`, 'Missing await dv.view("99_Meta/Views/area-header")');
  }
  if (txt.includes("> [!")) {
    fail(`${rel} callout`, "Area hub must be flat Markdown without Callout wrappers");
  }
  for (const emb of [
    `![[98_Bases/Area_Hub.base#${exp.projView}|hub-projects]]`,
    "![[98_Bases/Area_Hub.base#База знаний|hub-kb hub-half]]",
    "![[98_Bases/Area_Hub.base#Ресурсы|hub-res hub-half]]"
  ]) {
    if (!txt.includes(emb)) {
      fail(`${rel} embed`, `Missing ${emb}`);
    }
  }
}
ok("All 6 Area hubs have flat showcase structure, 1-word titles & 3 Area_Hub.base embeds");

// 11. Bases 1.15.1 checks
const baseChecks = {
  "98_Bases/Projects.base": [
    "prio_rank:",
    "status_rank:",
    "sphere_badge:",
    "prio_badge:",
    "status_badge:",
    "due_badge:",
    "area.asFile().basename",
    "/ 86400000).round(0)",
    "bh-prog",
    'priority == "Критичный"',
    'priority == "Высокий"'
  ],
  "98_Bases/Area_Hub.base": [
    'note.area.isType("string")',
    'note.area.isType("list")',
    "updated_short:",
    "prio_rank:",
    "status_rank:",
    "sphere_badge:",
    "prio_badge:",
    "status_badge:",
    "res_status_badge:",
    "due_badge:",
    "area.asFile().basename",
    "bh-prog",
    'priority == "Критичный"',
    'priority == "Высокий"',
    "displayName: Название",
    "name: Проекты",
    "name: Проекты · Лайт",
    "name: Канбан проектов",
    "name: База знаний",
    "name: Ресурсы",
    "name: Все записи"
  ],
  "98_Bases/Resources.base": [
    "status_rank:",
    "sphere_badge:",
    "res_status_badge:",
    "area.asFile().basename",
    "Reading",
    "Processed"
  ],
  "98_Bases/Knowledge.base": [
    "sphere_badge:",
    "status_badge:",
    "area.asFile().basename",
    "- formula.sphere_badge",
    "- formula.status_badge"
  ],
  "98_Bases/Related.base": [
    "file.hasLink(this.file)",
    "this.file.hasLink(file)",
    "sphere_badge:",
    "status_badge:",
    "prio_badge:",
    "area.asFile().basename"
  ]
};
for (const [rel, reqs] of Object.entries(baseChecks)) {
  const txt = readRel(rel) || "";
  if (txt.trimStart().startsWith("---")) {
    fail(`${rel} format`, "Contains YAML frontmatter ---");
  }
  if (/\.days\b/.test(txt)) {
    fail(`${rel} date arithmetic`, "Forbidden .days property");
  }
  if (/<progress\b/i.test(txt)) {
    fail(`${rel} progress bar`, "Forbidden <progress> tag");
  }
  if (/file\.asLink\([^)]*\bfile\.name\b/.test(txt)) {
    fail(`${rel} asLink`, "Use file.basename instead of file.name inside file.asLink(...)");
  }
  if (/sort:\s*(?:\r?\n\s+-\s+property:\s+[^\r\n]+\r?\n\s+direction:\s+[^\r\n]+)*\r?\n\s+-\s+property:\s+formula\.(?:\w+_badge|packed_meta|progress_bar)\b/.test(txt)) {
    fail(`${rel} sort`, "Forbidden sort by HTML formula (*_badge / packed_meta / progress_bar)");
  }
  for (const req of reqs) {
    if (!txt.includes(req)) {
      fail(`${rel} formula/view`, `Missing ${req}`);
    }
  }
}

// Verify all ![[98_Bases/*.base#View]] embeds resolve to real view names
const baseViewsMap = new Map();
for (const rel of listRelFiles("98_Bases", ".base")) {
  const txt = readRel(rel) || "";
  const views = new Set();
  const re = /^\s+name:\s*(.+?)\s*$/gm;
  let vm;
  while ((vm = re.exec(txt)) !== null) {
    views.add(vm[1].replace(/^["']|["']$/g, ""));
  }
  baseViewsMap.set(rel, views);
}
const mdFilesToCheckEmbeds = [
  "00_Home.md",
  ...listRelFiles("01_Areas", ".md"),
  ...listRelFiles("02_Projects", ".md"),
  ...listRelFiles("03_Knowledge", ".md"),
  ...listRelFiles("98_Bases", ".md"),
  ...listRelFiles("99_Meta/Templates", ".md")
];
const embedViewRe = /!\[\[(98_Bases\/[^\]#|]+\.base)#([^\]|]+)/g;
for (const rel of mdFilesToCheckEmbeds) {
  const txt = readRel(rel) || "";
  let em;
  while ((em = embedViewRe.exec(txt)) !== null) {
    const targetBase = em[1];
    const targetView = em[2].trim();
    const knownViews = baseViewsMap.get(targetBase);
    if (!knownViews || !knownViews.has(targetView)) {
      fail(`${rel} base embed`, `View "${targetView}" not found in ${targetBase}`);
    }
  }
}
ok("Projects.base, Area_Hub.base, Resources.base, Knowledge.base, Related.base formulas, sort, asLink & #View embeds verified");

// 12. WebClipper JSON sync
for (const rel of listRelFiles("99_Meta/WebClipper", ".json")) {
  const raw = readRel(rel);
  if (!raw) continue;
  const parsed = JSON.parse(raw);
  const statusProp = (parsed.properties || []).find((p) => p.name === "status");
  if (!statusProp || statusProp.value !== "Inbox") {
    fail(`${rel} status`, "Expected status: Inbox");
  }
  const titleProp = (parsed.properties || []).find((p) => p.name === "title");
  if (!titleProp || !String(titleProp.value || "").includes("{{title}}")) {
    fail(`${rel} title`, "Expected title property with {{title}}");
  }
  if (rel.endsWith("02-Resource-YouTube.json")) {
    const fmt = String(parsed.noteContentFormat || "");
    if (!fmt.includes("|transcript")) {
      fail(`${rel} transcript`, "Missing |transcript callout");
    }
    if (fmt.includes("{{transcript") || fmt.includes("if transcript")) {
      fail(`${rel} transcript variable`, "Forbidden nonexistent {{transcript}} Web Clipper variable");
    }
    if (!fmt.includes("![]({{url}})")) {
      fail(`${rel} YouTube embed`, "Missing ![]({{url}})");
    }
  }
  if (rel.endsWith("03-Resource-GitHub.json")) {
    const areaProp = (parsed.properties || []).find((p) => p.name === "area");
    if (!areaProp || !/^\[\[.*Tech.*\]\]$/.test(String(areaProp.value || ""))) {
      fail(`${rel} area`, "Expected wikilink to Tech");
    }
  }
}
ok("WebClipper JSON templates synced (title, Inbox, wikilink area, YouTube player + |transcript)");

// 13. tpl-daily.md v1.2 tails
const tplDaily = readRel("99_Meta/Templates/tpl-daily.md") || "";
if (/^#\s+/m.test(tplDaily)) {
  fail("tpl-daily.md H1", "Duplicate H1 heading found");
}
for (const req of [
  "window.moment",
  "[[04_Daily/${prev}|← Вчера]]",
  "[[00_Home|Главная]]",
  "[[04_Daily/${next}|Завтра →]]",
  "## Задачи",
  "## Заметки дня"
]) {
  if (!tplDaily.includes(req)) {
    fail("tpl-daily.md content", `Missing ${req}`);
  }
}
ok("tpl-daily.md deterministic date, 0 duplicate H1 & valid 04_Daily links verified");

// 14. Centralized Related.base, 1-word area aliases & disk tails
const projectAndKnowledgeFiles = [
  ...listRelFiles("02_Projects", ".md"),
  ...listRelFiles("03_Knowledge", ".md")
];
const relatedUsers = [
  ...projectAndKnowledgeFiles,
  "99_Meta/Templates/tpl-project.md",
  "99_Meta/Templates/tpl-note.md"
];
for (const rel of relatedUsers) {
  const txt = readRel(rel) || "";
  if (!txt.includes("![[98_Bases/Related.base]]")) {
    fail(`${rel} Related.base`, "Missing ![[98_Bases/Related.base]]");
  }
  if (/```base\b/.test(txt)) {
    fail(`${rel} local base block`, "Contains legacy inline ```base block");
  }
}
for (const rel of projectAndKnowledgeFiles) {
  const txt = readRel(rel) || "";
  if (txt.includes("Технологии и код")) {
    fail(`${rel} legacy alias`, "Contains legacy alias Технологии и код");
  }
}
if (fs.existsSync(path.join(VAULT_ROOT, "Без названия.md")) || fs.existsSync(path.join(VAULT_ROOT, "Без названия 1.md"))) {
  fail("Root untitled note", "Без названия.md or Без названия 1.md still exists");
}
for (const rel of listRelFiles("04_Daily", ".md")) {
  const dailyTxt = readRel(rel) || "";
  const h1Count = (dailyTxt.match(/^#\s+/gm) || []).length;
  if (h1Count > 1 || dailyTxt.includes("## Inbox")) {
    fail(`${rel} format`, "Contains duplicate H1 or legacy ## Inbox");
  }
}
ok("Related.base centralization, 1-word area aliases & disk cleanup verified");

// 15. Obsidian & plugin configs (task-count, daily-notes, templater, workspaces, appearance fonts)
const taskCountRaw = readRel(".obsidian/plugins/task-count/data.json");
if (taskCountRaw) {
  const tc = JSON.parse(taskCountRaw);
  if (tc.autoTasksCount !== false) {
    fail("task-count/data.json", "Expected autoTasksCount: false");
  }
  const doneSt = Array.isArray(tc.completedTasksStatuses) ? tc.completedTasksStatuses : [];
  if (!doneSt.includes("x") || !doneSt.includes("X")) {
    fail("task-count/data.json", 'Expected completedTasksStatuses to include "x" and "X"');
  }
}
const dailyNotesRaw = readRel(".obsidian/daily-notes.json");
const templaterRaw = readRel(".obsidian/plugins/templater-obsidian/data.json");
if (dailyNotesRaw && templaterRaw) {
  const dn = JSON.parse(dailyNotesRaw);
  const tp = JSON.parse(templaterRaw);
  if (dn.folder !== "04_Daily" || dn.template !== "" || dn.format !== "YYYY-MM-DD") {
    fail("daily-notes.json", `Expected folder=04_Daily, template="", format=YYYY-MM-DD`);
  }
  const hasDailyFolderTpl = (tp.folder_templates || []).some(
    (ft) => ft.folder === "04_Daily" && ft.template === "99_Meta/Templates/tpl-daily.md"
  );
  if (!hasDailyFolderTpl) {
    fail("templater-obsidian/data.json", "Missing 04_Daily -> tpl-daily.md folder_template");
  }
  if (!(tp.startup_templates || []).includes("99_Meta/Templates/startup-lifeos.md")) {
    fail("templater-obsidian/data.json", "Missing startup-lifeos.md in startup_templates");
  }
}
const workspacesRaw = readRel(".obsidian/workspaces.json");
if (workspacesRaw) {
  JSON.parse(workspacesRaw);
  if (workspacesRaw.includes("lucide-ghost")) {
    fail("workspaces.json", "Contains ghost tabs (lucide-ghost) for disabled core plugins");
  }
}
if (appearanceRaw) {
  const appearance = JSON.parse(appearanceRaw);
  for (const fk of ["interfaceFontFamily", "textFontFamily", "monospaceFontFamily"]) {
    if (appearance[fk]) {
      fail("appearance.json", `Font override ${fk} should be empty`);
    }
  }
}
ok("Obsidian configs (task-count, daily-notes Single Owner, workspaces, appearance fonts) verified");

console.log(`\nLifeOS Validation: ${checks.length} passed, ${errors.length} failed.`);
for (const line of checks) console.log("  " + line);
if (errors.length > 0) {
  console.error("\nErrors:");
  for (const err of errors) console.error("  " + err);
  process.exit(1);
}
