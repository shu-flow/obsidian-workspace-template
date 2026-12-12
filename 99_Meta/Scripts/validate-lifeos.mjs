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

const walkRelFiles = (relDir) => {
  const full = path.join(VAULT_ROOT, relDir);
  if (!fs.existsSync(full)) return [];
  const out = [];
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    const childRel = path.posix.join(relDir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkRelFiles(childRel));
    } else {
      out.push(childRel);
    }
  }
  return out;
};

const stripCssComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

const extractCssRules = (css) => {
  const rules = [];
  let i = 0;
  const len = css.length;
  const walk = (endLimit) => {
    while (i < endLimit) {
      while (i < endLimit && /\s/.test(css[i])) i++;
      if (i >= endLimit) break;
      const start = i;
      while (i < endLimit && css[i] !== "{" && css[i] !== ";" && css[i] !== "}") i++;
      if (i >= endLimit) break;
      if (css[i] === "}") {
        i++;
        return;
      }
      if (css[i] === ";") {
        i++;
        continue;
      }
      const prelude = css.slice(start, i).trim();
      i++;
      let depth = 1;
      const bodyStart = i;
      while (i < endLimit && depth > 0) {
        if (css[i] === "{") depth++;
        else if (css[i] === "}") depth--;
        if (depth > 0) i++;
      }
      const bodyEnd = i;
      if (i < endLimit && css[i] === "}") i++;
      if (/^@(?:media|container|supports|layer)\b/i.test(prelude)) {
        const savedI = i;
        i = bodyStart;
        walk(bodyEnd);
        i = savedI;
      } else if (!prelude.startsWith("@")) {
        rules.push({ selector: prelude, body: css.slice(bodyStart, bodyEnd) });
      }
    }
  };
  walk(len);
  return rules;
};

const parseBaseViews = (txt) => {
  const viewsMatch = txt.match(/(?:^|\r?\n)views:\r?\n([\s\S]*)$/);
  if (!viewsMatch) return [];
  const section = viewsMatch[1];
  const chunks = section.split(/(?=^  - type:\s*)/m).filter((c) => /^\s*-\s+type:/.test(c));
  return chunks.map((raw) => {
    const typeM = raw.match(/^\s*-\s+type:\s*(\S+)/m);
    const nameM = raw.match(/^\s+name:\s*(.+?)\s*$/m);
    const type = typeM ? typeM[1].trim() : "";
    const name = nameM ? nameM[1].trim().replace(/^["']|["']$/g, "") : "";
    const extractList = (key) => {
      const m = raw.match(new RegExp(`^    ${key}:\\r?\\n((?:      -[^\\r\\n]*\\r?\\n?)*)`, "m"));
      if (!m) return [];
      return m[1]
        .split(/\r?\n/)
        .filter((line) => /^\s*-\s*/.test(line))
        .map((line) => {
          const val = line.replace(/^\s*-\s*/, "").trim().replace(/^["']|["']$/g, "");
          return val === "" ? "null" : val;
        });
    };
    return {
      type,
      name,
      raw,
      hasGroupBy: /^    groupBy:/m.test(raw),
      groupOrder: extractList("groupOrder"),
      order: extractList("order")
    };
  });
};

const parseBaseProperties = (txt) => {
  const propsMatch = txt.match(/(?:^|\r?\n)properties:\r?\n([\s\S]*?)(?:\r?\nviews:|\s*$)/);
  if (!propsMatch) return [];
  const entries = [];
  const re = /^  ([a-zA-Z0-9_.-]+):\r?\n    displayName:\s*(.+?)\s*$/gm;
  let m;
  while ((m = re.exec(propsMatch[1])) !== null) {
    entries.push({ key: m[1].trim(), displayName: m[2].trim().replace(/^["']|["']$/g, "") });
  }
  return entries;
};

const extractFrontmatter = (md) => {
  const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return m ? m[1] : "";
};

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
  { name: "-webkit-font-smoothing", re: /-webkit-font-smoothing\s*:/i },
  { name: "scrollbar-width: thin", re: /\bscrollbar-width\s*:\s*thin\b/i }
];

const cssContents = {};
let scrollbarThinFailed = false;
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
      if (pat.name === "scrollbar-width: thin") scrollbarThinFailed = true;
      fail(`${file} forbidden ${pat.name}`, `Matched ${pat.re}`);
    }
  }
}
if (!scrollbarThinFailed) {
  ok("css.noScrollbarWidthThin: 0 scrollbar-width: thin across all 6 CSS snippets");
}

// Regression check: container-query grid overrides on .markdown-preview-sizer must match base specificity
{
  const bentoClean = stripCssComments(cssContents["20-bento-home.css"] || "");
  const sizerRe = /([^{}]*\.markdown-preview-view\.home-bento\s*>\s*\.markdown-preview-sizer)\s*\{([^}]*)\}/g;
  let badSizer = null;
  let m;
  while ((m = sizerRe.exec(bentoClean)) !== null) {
    const sel = m[1].split(",").pop().trim();
    const body = m[2];
    if (/grid-template/.test(body) && !sel.startsWith("body.theme-dark ")) {
      badSizer = sel;
      break;
    }
  }
  if (badSizer) {
    fail("bento.sizerSpecificity", `Grid override selector lacks body.theme-dark prefix: ${badSizer}`);
  } else {
    ok("bento.sizerSpecificity: container-query grid overrides match base specificity");
  }
}

// Check nested backdrop-filter in 20-bento-home.css / 30- / 40- (unwrapping @media / @container / @supports)
const nestedBlurSelectors = [
  ".callout-content",
  ".bases-embed",
  ".bases-view",
  ".bases-cards-item",
  ".bases-table-container",
  ".lo-badge",
  ".bento-task-badge",
  ".bento-task-row",
  ".lifeos-prio-popover",
  ".cb-row",
  ".cb-chip"
];
for (const file of ["20-bento-home.css", "30-bases-clean.css", "40-lifeos-notes.css"]) {
  const clean = stripCssComments(cssContents[file] || "");
  for (const { selector, body } of extractCssRules(clean)) {
    if (!/backdrop-filter\s*:\s*(?!none)/i.test(body)) continue;
    if (nestedBlurSelectors.some((ns) => selector.includes(ns))) {
      fail(`${file} nested backdrop-filter`, `Selector ${selector.trim()} uses backdrop-filter`);
    }
  }
}
ok("0 nested backdrop-filter rules on inner cards/badges/chips (including @media/@container)");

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
  "minmax(0, 25fr) minmax(0, 35fr)",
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
  ".note-project",
  'content: "No entries yet"'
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
for (const { selector, body } of extractCssRules(stripCssComments(basesCss))) {
  if (
    selector.includes(".bases-table-active-cell") &&
    /display\s*:\s*none\b/i.test(body) &&
    !selector.includes(".home-bento")
  ) {
    fail("30-bases-clean.css active cell guard", `Unscoped display: none on .bases-table-active-cell: ${selector}`);
  }
}
ok("30-bases-clean.css auto-grid, full-width geometry, em-dash, 140ms empty state & editable active-cell guard verified");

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
  ".popover.hover-popover:has(.markdown-preview-view.area-hub)",
  ".ah-action-btn",
  ".note-campaign",
  "container-name: campaign-note",
  ".popover.hover-popover:has(.markdown-preview-view.note-campaign)",
  "prefers-reduced-transparency: reduce"
]) {
  if (!notesCss.includes(req)) {
    fail("40-lifeos-notes.css requirement", `Missing ${req}`);
  }
}
let propGuardFailed = false;
for (const { selector, body } of extractCssRules(notesCssClean)) {
  if (
    selector.includes(".note-project") &&
    selector.includes(".metadata-add-button") &&
    /display\s*:\s*none\b/i.test(body)
  ) {
    propGuardFailed = true;
    fail("css.propertiesEditingGuard", `.note-project hides .metadata-add-button: ${selector}`);
  }
  if (
    selector.includes(".area-hub") &&
    selector.includes(".markdown-source-view") &&
    (
      (selector.includes(".metadata-container") && /display\s*:\s*none\b/i.test(body)) ||
      /--metadata-display-editing\s*:\s*none\b/i.test(body)
    )
  ) {
    propGuardFailed = true;
    fail("css.propertiesEditingGuard", `.area-hub Live Preview hides Properties: ${selector}`);
  }
  if (
    selector.includes(".note-campaign") &&
    selector.includes(".markdown-source-view") &&
    (
      (selector.includes(".metadata-container") && /display\s*:\s*none\b/i.test(body)) ||
      /--metadata-display-editing\s*:\s*none\b/i.test(body)
    )
  ) {
    propGuardFailed = true;
    fail("css.propertiesEditingGuard", `.note-campaign Live Preview hides Properties: ${selector}`);
  }
}
if (!propGuardFailed) {
  ok("css.propertiesEditingGuard: .note-project add button, .area-hub & .note-campaign Live Preview Properties unblocked");
}
const rtFiles = ["20-bento-home.css", "30-bases-clean.css", "40-lifeos-notes.css"];
let rtFailed = false;
for (const rf of rtFiles) {
  if (!stripCssComments(cssContents[rf] || "").includes("prefers-reduced-transparency: reduce")) {
    rtFailed = true;
    fail("css.reducedTransparencyCoverage", `${rf} missing prefers-reduced-transparency: reduce`);
  }
}
if (!rtFailed) {
  ok("css.reducedTransparencyCoverage: 20-, 30-, 40- all include prefers-reduced-transparency: reduce");
}
if (!coreCss.includes(".popover.hover-popover:has(.bases-view):not(:has(.markdown-preview-view))")) {
  fail("10-lifeos-core.css Hover Preview", "Missing narrowed :not(:has(.markdown-preview-view)) selector");
}
const typoCss = cssContents["15-lifeos-typography.css"] || "";
if (!typoCss.includes('[data-property-key="tasks_uncompleted"]')) {
  fail("15-lifeos-typography.css", 'Missing [data-property-key="tasks_uncompleted"]');
}
ok("40-lifeos-notes.css Reading View .note-project Properties grid, Area Hub showcase, 0 backdrop-filter & Hover Preview isolation verified");

// 7. No legacy sphere hex outside 10-lifeos-core.css, binary WebP covers & zero stale area-*.svg refs
const legacyHexRe = /#(?:38bdf8|a855f7|f59e0b|22c55e|ec4899|94a3b8)\b/i;
const filesToScanHex = [
  "00_Home.md",
  ...listRelFiles("01_Areas", ".md"),
  ...listRelFiles("99_Meta/Templates", ".md"),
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
const expectedWebpCovers = [
  "99_Meta/Covers/area-tech.webp",
  "99_Meta/Covers/area-career.webp",
  "99_Meta/Covers/area-health.webp",
  "99_Meta/Covers/area-hobby.webp",
  "99_Meta/Covers/area-life.webp"
];
const MAX_COVER_BYTES = 100 * 1024;
let coversFailed = false;
for (const rel of expectedWebpCovers) {
  const full = path.join(VAULT_ROOT, rel);
  if (!fs.existsSync(full)) {
    coversFailed = true;
    fail("covers.webpBinary", `Missing ${rel}`);
    continue;
  }
  const buf = fs.readFileSync(full);
  const isRiffWebp =
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP";
  if (!isRiffWebp) {
    coversFailed = true;
    fail("covers.webpBinary", `${rel} has invalid RIFF....WEBP header`);
  }
  if (buf.length > MAX_COVER_BYTES) {
    coversFailed = true;
    fail("covers.webpBinary", `${rel} exceeds 100 KB (${buf.length} bytes)`);
  }
}
if (!coversFailed) {
  ok("covers.webpBinary: all 5 area-*.webp covers exist, pass RIFF....WEBP magic bytes & <= 100 KB");
}

const staleAreaSvgRe = /area-(?:tech|career|health|hobby|life|<slug>)\.svg/i;
const filesToScanStaleSvg = [
  "AGENTS.md",
  "00_Home.md",
  ...listRelFiles("01_Areas", ".md"),
  ...listRelFiles("02_Projects", ".md"),
  ...walkRelFiles("98_Bases"),
  ...walkRelFiles("99_Meta/Templates"),
  ...walkRelFiles("99_Meta/Views"),
  ...listRelFiles("99_Meta/WebClipper", ".json"),
  "99_Meta/Audit_Attachments.md",
  ...listRelFiles(".obsidian/snippets", ".css")
];
let staleSvgFailed = false;
for (const rel of filesToScanStaleSvg) {
  const txt = readRel(rel);
  if (txt && staleAreaSvgRe.test(txt)) {
    staleSvgFailed = true;
    fail("covers.noStaleAreaSvg", `Stale area-*.svg reference found in ${rel}`);
  }
}
if (!staleSvgFailed) {
  ok("covers.noStaleAreaSvg: 0 stale area-*.svg references & 0 legacy sphere hex colors across system files");
}

// 8. JS checks: 0 forbidden DOM contains calls, 0 inline style.color/backgroundColor, syntax check
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const forbiddenContainsRe = new RegExp("\\.con" + "tains\\(");
const forbiddenSvgAriaLabelRe = /svg\.setAttribute\(\s*["']aria-label["']|<svg\b[^>]*\baria-label\s*=/i;
const homeMd = readRel("00_Home.md") || "";
const homeHeaderJs = readRel("99_Meta/Views/home-header/view.js") || "";
const homeTodayJs = readRel("99_Meta/Views/home-today/view.js") || "";
const homeBlocks = extractDataviewJsBlocks(homeMd);
if (homeBlocks.length !== 2) {
  fail("00_Home.md dataviewjs blocks", `Expected 2 blocks, found ${homeBlocks.length}`);
} else {
  const homeJsTargets = [
    ...homeBlocks.map((code, idx) => ({ label: `00_Home.md dataviewjs[${idx}]`, code })),
    { label: "99_Meta/Views/home-header/view.js", code: homeHeaderJs },
    { label: "99_Meta/Views/home-today/view.js", code: homeTodayJs }
  ];
  for (const { label, code } of homeJsTargets) {
    try {
      new AsyncFunction(code);
    } catch (err) {
      fail(`${label} syntax`, err.message);
    }
    if (forbiddenContainsRe.test(code)) {
      fail(label, "Forbidden DOM contains() call");
    }
    if (/\.style\.(?:color|backgroundColor)\s*=/.test(code)) {
      fail(label, "Forbidden inline style.color / style.backgroundColor");
    }
    if (forbiddenSvgAriaLabelRe.test(code)) {
      fail(label, "Forbidden aria-label on SVG");
    }
  }
  ok("00_Home.md + home-{header,today}/view.js syntax, 0 contains(), 0 inline sphere colors, 0 aria-label on SVG");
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
    "window.__lifeos",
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
    "schemaVersion: 5",
    "dailyTargetPts",
    "pts28",
    "daySpherePts28",
    "todayP1Done",
    'curveId: "step-2000"',
    "resonanceCap: 5",
    "lifeos:rhythm-invalidated",
    "computeLevelInfo,",
    "formatRingValue,",
    "formatPts"
  ]) {
    if (!startupMd.includes(req)) {
      fail("startup-lifeos.md content", `Missing ${req}`);
    }
  }
  if (startupMd.includes("Math.max(safeFmDone")) {
    fail("startup-lifeos.md task-count", "Forbidden Math.max(safeFmDone, ...) fallback");
  }
  if (forbiddenSvgAriaLabelRe.test(startupMd)) {
    fail("startup-lifeos.md SVG", "Forbidden aria-label on SVG");
  }
  if (/extractDateByIcon\(raw,\s*["']⏳["']\)/.test(startupMd)) {
    fail("startup-lifeos.md project XP", "Forbidden ⏳ fallback on completed project task date");
  }
  if (/extractDateByIcon\(raw,\s*["']📅["']\)/.test(startupMd)) {
    fail("startup-lifeos.md project XP", "Forbidden 📅 fallback on completed project task date");
  }
  if (/["'`][^"'`]*иде[яи][^"'`]*["'`]/i.test(startupMd)) {
    fail("startup-lifeos.md copy", 'Forbidden legacy string literal "Идея"/"идеи"');
  }
  const rhythmPubIdx = startupMd.indexOf("window.__lifeosRhythm = {");
  const coldStartBranchRe = /if\s*\(\s*!isDvIndexReady\(\)\s*\)\s*\{[\s\S]*?\}\s*else\s*\{\s*dispatchReadyOnce\(\);\s*\}/;
  const coldStartMatch = coldStartBranchRe.exec(startupMd);
  if (!coldStartMatch) {
    fail("startup.coldStartReadyDispatch", "startup-lifeos.md must call dispatchReadyOnce() in else branch when index is already ready");
  } else if (rhythmPubIdx === -1 || rhythmPubIdx > coldStartMatch.index) {
    fail("startup.coldStartReadyDispatch", "window.__lifeosRhythm must be published before cold-start dispatchReadyOnce()");
  } else {
    ok("startup.coldStartReadyDispatch: window.__lifeosRhythm published before cold-start lifeos:rhythm-ready dispatch");
  }

  // Progression curve, weights, resonanceCap & cacheFingerprint invariants
  {
    let progFailed = false;
    const progBlockMatch = startupMd.match(/progression:\s*\{[\s\S]*?\n\s*\}\s*\n\};/);
    const progBlock = progBlockMatch ? progBlockMatch[0] : "";
    if (!progBlock) {
      progFailed = true;
      fail("progression.config", "Could not locate LIFEOS_SCHEMA.progression block in startup-lifeos.md");
    } else {
      if (!/curveId:\s*"step-2000"/.test(progBlock)) {
        progFailed = true;
        fail("progression.config", 'Expected curveId: "step-2000" in startup-lifeos.md');
      }
      if (!/resonanceCap:\s*5\b/.test(progBlock)) {
        progFailed = true;
        fail("progression.config", "Expected resonanceCap: 5 in startup-lifeos.md");
      }
      const weightsMatch = progBlock.match(/weights:\s*\{([^}]+)\}/);
      const weightsSrc = weightsMatch ? weightsMatch[1] : "";
      const wP1 = weightsSrc.match(/\bP1:\s*([0-9.]+)/);
      const wP2 = weightsSrc.match(/\bP2:\s*([0-9.]+)/);
      const wP3 = weightsSrc.match(/\bP3:\s*([0-9.]+)/);
      const wP4 = weightsSrc.match(/\bP4:\s*([0-9.]+)/);
      const wNone = weightsSrc.match(/\bnone:\s*([0-9.]+)/);
      if (
        Number(wP1?.[1]) !== 1 ||
        Number(wP2?.[1]) !== 0.6 ||
        Number(wP3?.[1]) !== 0.25 ||
        Number(wP4?.[1]) !== 0.1 ||
        Number(wNone?.[1]) !== 0
      ) {
        progFailed = true;
        fail(
          "progression.weights",
          `Expected weights { P1: 1.0, P2: 0.6, P3: 0.25, P4: 0.1, none: 0.0 }, got {${weightsSrc.trim()}}`
        );
      }
    }
    if (/\b0\.65\b/.test(startupMd)) {
      progFailed = true;
      fail("progression.weights", "Stale 0.65 weight literal found in startup-lifeos.md");
    }
    const curveSliceMatch = startupMd.match(/const deltaForLevel[\s\S]*?const computeLevelInfo[\s\S]*?\n\};/);
    if (!curveSliceMatch) {
      progFailed = true;
      fail("progression.curve", "Expected deltaForLevel + LEVEL_PTS + computeLevelInfo in startup-lifeos.md");
    } else if (/\b3000\b/.test(curveSliceMatch[0])) {
      progFailed = true;
      fail("progression.curve", "Stale 3000 curve literal found in startup-lifeos.md progression math");
    }
    if (/\b3000\b/.test(homeTodayJs.replace(/new Notice\([^)]*\)/g, ""))) {
      progFailed = true;
      fail("progression.curve", "Stale 3000 curve literal found in home-today/view.js");
    }
    if (/\b0\.65\b/.test(homeTodayJs)) {
      progFailed = true;
      fail("progression.weights", "Stale 0.65 weight literal found in home-today/view.js");
    }
    if (!homeTodayJs.includes("resonanceCap: 5")) {
      progFailed = true;
      fail("progression.config", "home-today/view.js fallback PROGRESSION missing resonanceCap: 5");
    }
    if (!progBlock.includes("projectXp:")) {
      progFailed = true;
      fail("progression.projectXp", "Missing projectXp config in LIFEOS_SCHEMA.progression");
    }
    const fpMatch = homeTodayJs.match(/const progCurveId[\s\S]*?const cacheFingerprint\s*=\s*`[^`]+`/);
    if (!fpMatch || !fpMatch[0].includes("curveId") || !fpMatch[0].includes("RESONANCE_CAP") || !fpMatch[0].includes("progProjXpSig")) {
      progFailed = true;
      fail("progression.cacheFingerprint", "home-today/view.js cacheFingerprint must include curveId, resonanceCap, and progProjXpSig");
    }
    if (!progFailed) {
      ok('progression.step2000: curveId="step-2000", resonanceCap=5, weights(1/0.6/0.25/0.1/0), cacheFingerprint & 0 stale 3000/0.65 verified');
    }
  }
}

const projAppendMatch = startupMd.match(/const appendTaskToProjectContent\s*=\s*\([\s\S]*?\n\};/);
if (!projAppendMatch) {
  fail("dispatcher.projectHeadingBoundary", "appendTaskToProjectContent not found in startup-lifeos.md");
} else if (!projAppendMatch[0].includes("/^#{1,2}\\s/") || projAppendMatch[0].includes("/^#{1,6}\\s/")) {
  fail("dispatcher.projectHeadingBoundary", "appendTaskToProjectContent must stop at /^#{1,2}\\s/ (not #{1,6})");
} else {
  ok("dispatcher.projectHeadingBoundary: appendTaskToProjectContent in startup-lifeos.md stops at /^#{1,2}\\s/ (keeps ### safe)");
}

const dispatcherMd = readRel("99_Meta/Templates/dispatcher-new-task.md") || "";
if (!dispatcherMd.includes("window.__lifeos")) {
  fail("dispatcher.runtimeDelegation", "dispatcher-new-task.md must delegate to window.__lifeos");
} else {
  ok("dispatcher.runtimeDelegation: dispatcher-new-task.md delegates to window.__lifeos");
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
  if (forbiddenSvgAriaLabelRe.test(areaHeaderJs)) {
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
    "lifeos:rhythm-invalidated",
    "recentPts",
    "totalPts"
  ]) {
    if (!areaHeaderJs.includes(req)) {
      fail("99_Meta/Views/area-header/view.js", `Missing ${req}`);
    }
  }
}

const campaignBoardJs = readRel("99_Meta/Views/campaign-board/view.js") || "";
if (campaignBoardJs) {
  let cbFailed = false;
  try {
    new AsyncFunction(campaignBoardJs);
  } catch (err) {
    cbFailed = true;
    fail("99_Meta/Views/campaign-board/view.js syntax", err.message);
  }
  if (forbiddenContainsRe.test(campaignBoardJs)) {
    cbFailed = true;
    fail("99_Meta/Views/campaign-board/view.js", "Forbidden DOM call");
  }
  if (/\.style\.(?:color|backgroundColor)\s*=/.test(campaignBoardJs)) {
    cbFailed = true;
    fail("99_Meta/Views/campaign-board/view.js", "Forbidden inline style.color / style.backgroundColor");
  }
  if (forbiddenSvgAriaLabelRe.test(campaignBoardJs)) {
    cbFailed = true;
    fail("99_Meta/Views/campaign-board/view.js", "Forbidden aria-label on SVG");
  }
  if (/\b(?:fetch|requestUrl)\s*\(/.test(campaignBoardJs)) {
    cbFailed = true;
    fail("99_Meta/Views/campaign-board/view.js", "Forbidden external fetch()/requestUrl() call");
  }
  if (campaignBoardJs.includes("✅")) {
    cbFailed = true;
    fail("campaign.rhythmIsolation", "Forbidden ✅ token in campaign-board/view.js");
  }
  for (const req of [".popover.hover-popover", "localStorage"]) {
    if (!campaignBoardJs.includes(req)) {
      cbFailed = true;
      fail("99_Meta/Views/campaign-board/view.js", `Missing ${req}`);
    }
  }
  const openProjectMatch = startupMd.match(/const openProject\s*=\s*\([\s\S]*?\n\s*\};/);
  if (!openProjectMatch || !openProjectMatch[0].includes("note-campaign") || !openProjectMatch[0].includes("99_Meta/Views/campaign-board")) {
    cbFailed = true;
    fail("campaign.openProject", "startup-lifeos.md openProject() must emit note-campaign and 99_Meta/Views/campaign-board");
  } else if (openProjectMatch[0].includes("selectedMode") || openProjectMatch[0].includes('label: "Mode"')) {
    cbFailed = true;
    fail("campaign.openProject", "startup-lifeos.md openProject() must not expose Standard/Campaign Mode toggle");
  }
  for (const projRel of listRelFiles("02_Projects", ".md")) {
    const projTxt = readRel(projRel) || "";
    const fm = extractFrontmatter(projTxt);
    if (!/note-campaign/.test(fm)) {
      cbFailed = true;
      fail("campaign.projectView", `${projRel} is missing note-campaign in cssclasses`);
    }
    if (!projTxt.includes('dv.view("99_Meta/Views/campaign-board")')) {
      cbFailed = true;
      fail("campaign.projectView", `${projRel} is missing dv.view("99_Meta/Views/campaign-board")`);
    }
  }
  if (!cbFailed) {
    ok("campaign.mode: campaign-board/view.js syntax, Rhythm isolation, openProject() & 02_Projects/*.md campaign contract verified");
  }
}

{
  const viewResetTargets = [
    { rel: "99_Meta/Views/home-header/view.js", src: homeHeaderJs, mountToken: "dv.container.createDiv" },
    { rel: "99_Meta/Views/home-today/view.js", src: homeTodayJs, mountToken: "dv.container.createDiv" },
    { rel: "99_Meta/Views/area-header/view.js", src: areaHeaderJs, mountToken: "dv.container.appendChild" },
    { rel: "99_Meta/Views/campaign-board/view.js", src: campaignBoardJs, mountToken: "dv.container.appendChild" }
  ];
  let resetFailed = false;
  for (const { rel, src, mountToken } of viewResetTargets) {
    const resetIdx = src.indexOf('dv.container.textContent = ""');
    const mountIdx = src.indexOf(mountToken);
    if (resetIdx === -1 || (mountIdx !== -1 && resetIdx > mountIdx)) {
      resetFailed = true;
      fail("views.containerReset", `${rel} must clear dv.container.textContent = "" before mounting`);
    }
  }
  if (!resetFailed) {
    ok('views.containerReset: home-header, home-today, area-header & campaign-board clear dv.container.textContent = "" before mounting');
  }
}
ok("Templates, Scripts, startup-lifeos & area-header/view.js syntax and invariants verified");

// 9. 00_Home.md + home-{header,today}/view.js required blocks, schema, empty states & headings
const homeSurface = `${homeMd}\n${homeHeaderJs}\n${homeTodayJs}`;
for (const req of [
  "> [!bento-header]",
  "> [!bento-today] Today",
  "> [!bento-projects] Projects",
  "> [!bento-resources] Inbox Resources",
  'dv.view("99_Meta/Views/home-header")',
  'dv.view("99_Meta/Views/home-today")'
]) {
  if (!homeMd.includes(req)) {
    fail("00_Home.md layout", `Missing ${req}`);
  }
}
for (const req of [
  "LIFEOS_SCHEMA",
  "window.__lifeosModals",
  "No tasks for today",
  "All tasks for today are done",
  "lo-empty--done",
  "bento-task-badge--prio",
  "Rhythm",
  "schemaVersion: 5",
  "dailyTargetPts",
  "pts28",
  "daySpherePts28",
  "todayP1Done",
  'curveId: "step-2000"'
]) {
  if (!homeSurface.includes(req)) {
    fail("Home surface content", `Missing ${req}`);
  }
}
for (const forbidden of ["Ритм", "Темп", "Pace", "active14", "rhythmPct", "03_Knowledge", "Knowledge.base", "bento-ideas", "sao-piecewise"]) {
  if (homeSurface.includes(forbidden)) {
    fail("Home surface cleanup", `Forbidden leftover "${forbidden}" in Home surface`);
  }
}
const homeCallouts = Array.from(homeMd.matchAll(/^>\s*\[!([^\]]+)\]/gm), (m) => m[1].trim());
const expectedHomeCallouts = ["bento-header", "bento-today", "bento-projects", "bento-resources"];
if (JSON.stringify(homeCallouts) !== JSON.stringify(expectedHomeCallouts)) {
  fail("00_Home.md callouts", `Expected strictly ${expectedHomeCallouts.join(", ")}, got ${homeCallouts.join(", ")}`);
}
if (/\b(?:fetch|requestUrl)\s*\(/.test(homeSurface)) {
  fail("Home surface network", "Forbidden external fetch()/requestUrl() call in Home surface");
}
if (homeSurface.includes("openLifeosModal")) {
  fail("Home surface dedup", "Forbidden duplicated openLifeosModal in Home surface");
}
if (homeSurface.includes("const ptsForLevel") || homeSurface.includes("const getEffectiveTaskWeight")) {
  fail("Home surface single-source-of-truth", "Forbidden duplicated progression math in Home surface");
}
ok("00_Home.md 4 flat callouts + dv.view(home-{header,today}), 0 network calls, window.__lifeosModals delegation, 4 Today states & Inbox Resources verified");

// 10. Area hubs: flat showcase structure, 1-word titles & 2 base embeds
const areaExpectations = {
  "01_Areas/Tech.md": { title: "Tech", slug: "tech", projView: "Projects" },
  "01_Areas/Career.md": { title: "Career", slug: "career", projView: "Projects" },
  "01_Areas/Health.md": { title: "Health", slug: "health", projView: "Projects · Light" },
  "01_Areas/Hobby.md": { title: "Hobby", slug: "hobby", projView: "Projects · Light" },
  "01_Areas/Life.md": { title: "Life", slug: "life", projView: "Projects" }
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
  const embeds = txt.match(/!\[\[98_Bases\/Area_Hub\.base#[^\]]+\]\]/g) || [];
  if (embeds.length !== 2) {
    fail(`${rel} embeds count`, `Expected 2 Area_Hub.base embeds, found ${embeds.length}`);
  }
  for (const emb of [
    `![[98_Bases/Area_Hub.base#${exp.projView}|hub-projects]]`,
    "![[98_Bases/Area_Hub.base#Resources|hub-res]]"
  ]) {
    if (!txt.includes(emb)) {
      fail(`${rel} embed`, `Missing ${emb}`);
    }
  }
}
ok("All 5 Area hubs have flat showcase structure, 1-word titles & 2 Area_Hub.base embeds");

// 11. Bases 1.15.1 checks
const baseChecks = {
  "98_Bases/Projects.base": [
    "prio_rank:",
    "status_rank:",
    "sphere_badge:",
    "packed_meta:",
    "area.asFile().basename",
    "/ 86400000).round(0)",
    "bh-prog",
    'priority == "Critical"',
    'priority == "High"'
  ],
  "98_Bases/Area_Hub.base": [
    'note.area.isType("string")',
    'note.area.isType("list")',
    "updated_short:",
    "prio_rank:",
    "status_rank:",
    "prio_badge:",
    "status_badge:",
    "due_badge:",
    "area.asFile().basename",
    "bh-prog",
    'priority == "Critical"',
    'priority == "High"',
    "displayName: Name",
    "name: Projects",
    "name: Projects · Light",
    "name: Projects Kanban",
    "name: Resources",
    "name: All Notes"
  ],
  "98_Bases/Resources.base": [
    "status_rank:",
    "sphere_badge:",
    "area.asFile().basename",
    "Reading",
    "Processed"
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
ok("Projects.base, Area_Hub.base, Resources.base formulas, sort, asLink & #View embeds verified");

// 11b. Bases checks: kanbanGroupOrderNoNull, editableProjectProperties, displayName disambiguation & schema.priorityConsistency
let kanbanFailed = false;
let editableFailed = false;
let displayNameFailed = false;
for (const rel of listRelFiles("98_Bases", ".base")) {
  const txt = readRel(rel) || "";
  const views = parseBaseViews(txt);
  for (const v of views) {
    if (v.type === "kanban") {
      if (v.groupOrder.length === 0) {
        kanbanFailed = true;
        fail("bases.kanbanGroupOrderNoNull", `${rel}#${v.name} has empty groupOrder`);
      }
      if (v.groupOrder.includes("null")) {
        kanbanFailed = true;
        fail("bases.kanbanGroupOrderNoNull", `${rel}#${v.name} must not include null in groupOrder`);
      }
      const filtersMatch = v.raw.match(/^    filters:\r?\n((?:      [^\r\n]*(?:\r?\n|$))*)/m);
      const filtersBlock = filtersMatch ? filtersMatch[1] : "";
      if (!/^\s+-\s+(['"])!(?:note\.)?status\.isEmpty\(\)\1\s*$/m.test(filtersBlock)) {
        kanbanFailed = true;
        fail(
          "bases.kanbanGroupOrderNoNull",
          `${rel}#${v.name} missing quoted '!status.isEmpty()' / "!status.isEmpty()" or '!note.status.isEmpty()' view filter`
        );
      }
      if (rel === "98_Bases/Resources.base" && v.name === "Board" && v.groupOrder.includes("Active")) {
        kanbanFailed = true;
        fail("bases.kanbanGroupOrderNoNull", `${rel}#${v.name} must not include project status Active in groupOrder`);
      }
    }
  }
  const props = parseBaseProperties(txt);
  const nativeLabels = new Map();
  for (const p of props) {
    if (p.key.startsWith("note.") || p.key.startsWith("file.")) {
      nativeLabels.set(p.displayName, p.key);
    }
  }
  for (const p of props) {
    if (p.key.startsWith("formula.") && nativeLabels.has(p.displayName)) {
      displayNameFailed = true;
      fail(
        "bases.displayNameCollision",
        `${rel}: ${p.key} collides with ${nativeLabels.get(p.displayName)} on "${p.displayName}"`
      );
    }
  }
}
if (!kanbanFailed) {
  ok("bases.kanbanGroupOrderNoNull: all kanban views have non-empty groupOrder, 0 null, non-empty status filter & no Active in Resources.base#Board");
}
if (!displayNameFailed) {
  ok("bases.displayNameCollision: 0 formula.* vs note.*/file.* displayName collisions");
}

const hasOrderProp = (orderList, reqProp) => {
  const bare = reqProp.startsWith("note.") ? reqProp.slice(5) : reqProp;
  return orderList.includes(reqProp) || orderList.includes(bare);
};

const areaHubViews = parseBaseViews(readRel("98_Bases/Area_Hub.base") || "");
const areaProjView = areaHubViews.find((v) => v.name === "Projects");
if (!areaProjView) {
  editableFailed = true;
  fail("bases.editableProjectProperties", "Area_Hub.base#Projects view not found");
} else {
  if (areaProjView.hasGroupBy) {
    editableFailed = true;
    fail("bases.editableProjectProperties", "Area_Hub.base#Projects must not have groupBy");
  }
  for (const reqProp of ["note.status", "note.priority", "note.due", "formula.progress_bar"]) {
    if (!hasOrderProp(areaProjView.order, reqProp)) {
      editableFailed = true;
      fail("bases.editableProjectProperties", `Area_Hub.base#Projects order missing ${reqProp}`);
    }
  }
}

const projectsViews = parseBaseViews(readRel("98_Bases/Projects.base") || "");
const allProjView = projectsViews.find((v) => v.name === "All Projects");
if (!allProjView) {
  editableFailed = true;
  fail("bases.editableProjectProperties", "Projects.base#All Projects view not found");
} else {
  for (const reqProp of [
    "note.status",
    "note.area",
    "note.priority",
    "note.due",
    "formula.progress_bar",
    "note.tasks_done",
    "note.tasks_total"
  ]) {
    if (!hasOrderProp(allProjView.order, reqProp)) {
      editableFailed = true;
      fail("bases.editableProjectProperties", `Projects.base#All Projects order missing ${reqProp}`);
    }
  }
}
if (!editableFailed) {
  ok("bases.editableProjectProperties: Area_Hub.base#Projects & Projects.base#All Projects expose native editable columns");
}

const CANONICAL_PROJECT_PRIORITIES = ["Critical", "High", "Medium"];
const CANONICAL_TASK_PRIORITIES = ["Critical", "High", "Medium", "Low"];
let prioFailed = false;
const agentsMd = readRel("AGENTS.md") || "";
const tplProjectMd = readRel("99_Meta/Templates/tpl-project.md") || "";
for (const p of CANONICAL_PROJECT_PRIORITIES) {
  if (!agentsMd.includes(p)) {
    prioFailed = true;
    fail("schema.priorityConsistency", `AGENTS.md missing canonical project priority "${p}"`);
  }
  if (!tplProjectMd.includes(`"${p}"`)) {
    prioFailed = true;
    fail("schema.priorityConsistency", `tpl-project.md missing canonical project priority "${p}"`);
  }
}
if (/\bconst priorities\s*=\s*\[[^\]]*"Low"/.test(tplProjectMd)) {
  prioFailed = true;
  fail("schema.priorityConsistency", 'tpl-project.md must restrict project priorities to Critical/High/Medium (no "Low")');
}
for (const p of CANONICAL_TASK_PRIORITIES) {
  if (!startupMd.includes(`value: "${p}"`)) {
    prioFailed = true;
    fail("schema.priorityConsistency", `startup-lifeos.md missing canonical task priority value "${p}"`);
  }
}
const projPrioBlockMatch = startupMd.match(/projectPriorities:\s*\[([\s\S]*?)\]/);
if (!projPrioBlockMatch) {
  prioFailed = true;
  fail("schema.priorityConsistency", "startup-lifeos.md missing LIFEOS_SCHEMA.projectPriorities");
} else {
  for (const p of CANONICAL_PROJECT_PRIORITIES) {
    if (!projPrioBlockMatch[1].includes(`value: "${p}"`)) {
      prioFailed = true;
      fail("schema.priorityConsistency", `startup-lifeos.md projectPriorities missing "${p}"`);
    }
  }
  if (projPrioBlockMatch[1].includes('value: "Low"')) {
    prioFailed = true;
    fail("schema.priorityConsistency", 'startup-lifeos.md projectPriorities must not include "Low"');
  }
}
if (agentsMd.includes("`priority` (`P1`–`P4`)") || agentsMd.includes("`Critical`|`High`|`Medium`|`Low`")) {
  prioFailed = true;
  fail("schema.priorityConsistency", "AGENTS.md still documents legacy 4-level project priority enum");
}
if (!/^due:/m.test(tplProjectMd) || /if\s*\(\s*dueValue\s*\)\s*\{[^}]*due:/s.test(tplProjectMd)) {
  prioFailed = true;
  fail("schema.priorityConsistency", "tpl-project.md must always emit due: field");
}
if (!startupMd.includes('dueValue ? `due: ${dueValue}` : "due:"')) {
  prioFailed = true;
  fail("schema.priorityConsistency", "startup-lifeos.md openProject must always emit due: field");
}
for (const baseRel of ["98_Bases/Area_Hub.base", "98_Bases/Projects.base"]) {
  const bTxt = readRel(baseRel) || "";
  for (const p of CANONICAL_TASK_PRIORITIES) {
    if (!bTxt.includes(`priority == "${p}"`)) {
      prioFailed = true;
      fail("schema.priorityConsistency", `${baseRel} missing priority "${p}"`);
    }
  }
  for (const pCode of ["P1", "P2", "P3", "P4"]) {
    if (!bTxt.includes(`priority == "${pCode}"`)) {
      prioFailed = true;
      fail("schema.priorityConsistency", `${baseRel} missing fallback priority "${pCode}"`);
    }
  }
}
for (const projRel of listRelFiles("02_Projects", ".md")) {
  const fm = extractFrontmatter(readRel(projRel) || "");
  const pm = fm.match(/^priority:\s*(.+?)\s*$/m);
  const val = pm ? pm[1].trim().replace(/^["']|["']$/g, "") : "";
  if (!CANONICAL_PROJECT_PRIORITIES.includes(val)) {
    prioFailed = true;
    fail("schema.priorityConsistency", `${projRel} has non-canonical project priority "${val}" (expected Critical/High/Medium)`);
  }
}
if (!prioFailed) {
  ok("schema.priorityConsistency: AGENTS.md, tpl-project.md, startup-lifeos.md (P1-P3 projects), .base & 02_Projects/*.md aligned");
}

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

// 13. tpl-daily.md & non-editable daily navigation bar
const tplDaily = readRel("99_Meta/Templates/tpl-daily.md") || "";
if (/^#\s+/m.test(tplDaily)) {
  fail("tpl-daily.md H1", "Duplicate H1 heading found");
}
for (const req of [
  "window.moment",
  "## Tasks",
  "## Notes"
]) {
  if (!tplDaily.includes(req)) {
    fail("tpl-daily.md content", `Missing ${req}`);
  }
}
if (/^#{2,3}\s+Extra\b/im.test(tplDaily)) {
  fail("tpl-daily.md forbidden", "Forbidden Extra subsection heading in tpl-daily.md");
}
for (const forbidden of ["[[00_Home|Главная]]", "## Фокус дня", "## Заметки дня", "## Итог вечера"]) {
  if (tplDaily.includes(forbidden)) {
    fail("tpl-daily.md forbidden", `Forbidden token "${forbidden}" in tpl-daily.md`);
  }
}
const startupDailyNavSrc = readRel("99_Meta/Templates/startup-lifeos.md") || "";
if (!startupDailyNavSrc.includes("lifeos-daily-nav")) {
  fail("startup-lifeos.md daily nav", "Missing lifeos-daily-nav injector in startup-lifeos.md");
}
const notesCssDailyNavSrc = readRel(".obsidian/snippets/40-lifeos-notes.css") || "";
if (!notesCssDailyNavSrc.includes("lifeos-daily-nav")) {
  fail("40-lifeos-notes.css daily nav", "Missing lifeos-daily-nav styles in 40-lifeos-notes.css");
}
ok("tpl-daily.md unified format & non-editable lifeos-daily-nav verified");

// 14. Project notes hygiene (no Related.base / ## Related Notes), 1-word area aliases & disk tails
const projectFiles = listRelFiles("02_Projects", ".md");
if (fs.existsSync(path.join(VAULT_ROOT, "98_Bases/Related.base"))) {
  fail("98_Bases/Related.base", "Removed base file 98_Bases/Related.base still exists");
}
const projectTemplateAndNotes = [
  ...projectFiles,
  "99_Meta/Templates/tpl-project.md"
];
for (const rel of projectTemplateAndNotes) {
  const txt = readRel(rel) || "";
  if (txt.includes("Related.base") || /^##\s+Related Notes\s*$/im.test(txt)) {
    fail(`${rel} Related Notes`, "Contains removed Related.base or ## Related Notes section");
  }
  if (/```base\b/.test(txt)) {
    fail(`${rel} local base block`, "Contains legacy inline ```base block");
  }
}
for (const rel of projectFiles) {
  const txt = readRel(rel) || "";
  if (txt.includes("Технологии и код")) {
    fail(`${rel} legacy alias`, "Contains legacy alias Технологии и код");
  }
}
if (
  fs.existsSync(path.join(VAULT_ROOT, "Untitled.md")) ||
  fs.existsSync(path.join(VAULT_ROOT, "Untitled 1.md")) ||
  fs.existsSync(path.join(VAULT_ROOT, "Без названия.md")) ||
  fs.existsSync(path.join(VAULT_ROOT, "Без названия 1.md"))
) {
  fail("Root untitled note", "Untitled.md or legacy untitled note still exists");
}
for (const rel of listRelFiles("04_Daily", ".md")) {
  const dailyTxt = readRel(rel) || "";
  const h1Count = (dailyTxt.match(/^#\s+/gm) || []).length;
  if (h1Count > 1 || dailyTxt.includes("## Inbox")) {
    fail(`${rel} format`, "Contains duplicate H1 or legacy ## Inbox");
  }
}
ok("Project notes hygiene (no Related.base), 1-word area aliases & disk cleanup verified");

// 15. Obsidian & plugin configs (task-count, daily-notes, templater, workspaces, appearance fonts)
const taskCountRaw = readRel(".obsidian/plugins/task-count/data.json");
if (taskCountRaw) {
  const tc = JSON.parse(taskCountRaw);
  if (tc.autoTasksCount !== true) {
    fail("task-count/data.json", "Expected autoTasksCount: true");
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
const workspacesFull = path.join(VAULT_ROOT, ".obsidian/workspaces.json");
if (fs.existsSync(workspacesFull)) {
  const workspacesRaw = fs.readFileSync(workspacesFull, "utf8");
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

// 16. Patch 7: 03_Knowledge surgical removal guard
{
  let kbRemovedFailed = false;
  const removedPaths = [
    "03_Knowledge",
    "98_Bases/Knowledge.base",
    "99_Meta/Templates/tpl-note.md",
    "99_Meta/Templates/dispatcher-new-note.md"
  ];
  for (const rel of removedPaths) {
    if (fs.existsSync(path.join(VAULT_ROOT, rel))) {
      kbRemovedFailed = true;
      fail("knowledge.removed", `Removed path still exists: ${rel}`);
    }
  }
  const forbiddenKbTokens = ["03_Knowledge", "openNote", "knowledgeCount", "hub-kb", "hub-half"];
  const kbCleanFiles = [
    "99_Meta/Templates/startup-lifeos.md",
    "99_Meta/Views/area-header/view.js",
    "98_Bases/Area_Hub.base",
    ...listRelFiles("01_Areas", ".md"),
    ".obsidian/plugins/templater-obsidian/data.json",
    "AGENTS.md"
  ];
  for (const rel of kbCleanFiles) {
    const txt = readRel(rel) || "";
    for (const tok of forbiddenKbTokens) {
      if (txt.includes(tok)) {
        kbRemovedFailed = true;
        fail("knowledge.removed", `Forbidden token "${tok}" found in ${rel}`);
      }
    }
  }
  if (!kbRemovedFailed) {
    ok("knowledge.removed: 4 Knowledge paths deleted & 0 leftover tokens in JS/Bases/Areas/Templater/AGENTS");
  }
}

// 16b. Study sphere removal guard (5-sphere architecture)
{
  let studyRemovedFailed = false;
  const removedStudyPaths = [
    "01_Areas/Study.md",
    "99_Meta/Covers/area-study.webp"
  ];
  for (const rel of removedStudyPaths) {
    if (fs.existsSync(path.join(VAULT_ROOT, rel))) {
      studyRemovedFailed = true;
      fail("study.removed", `Removed path still exists: ${rel}`);
    }
  }
  const studyTokenRe = /\bstudy\b/i;
  const studyCleanFiles = [
    "AGENTS.md",
    ...(fs.existsSync(path.join(VAULT_ROOT, "README.md")) ? ["README.md"] : []),
    ...listRelFiles("01_Areas", ".md"),
    ...walkRelFiles("98_Bases"),
    ...walkRelFiles("99_Meta/Templates"),
    ...walkRelFiles("99_Meta/Views"),
    ...listRelFiles(".obsidian/snippets", ".css")
  ];
  for (const rel of studyCleanFiles) {
    const txt = readRel(rel) || "";
    if (studyTokenRe.test(txt)) {
      studyRemovedFailed = true;
      fail("study.removed", `Forbidden Study sphere token found in ${rel}`);
    }
  }
  if (!studyRemovedFailed) {
    ok("study.removed: Study area & cover deleted & 0 leftover tokens in CSS/JS/Bases/Areas/Templates/AGENTS");
  }
}

// 17. L1: strict i18n.zeroCyrillic gate across all system files (zero allowlist)
{
  const cyrillicRe = /[А-Яа-яЁё]/;
  const systemFiles = [
    "AGENTS.md",
    ...(fs.existsSync(path.join(VAULT_ROOT, "README.md")) ? ["README.md"] : []),
    "00_Home.md",
    ".gitattributes",
    ...(fs.existsSync(path.join(VAULT_ROOT, ".stignore-shared")) ? [".stignore-shared"] : []),
    ...listRelFiles("01_Areas", ".md"),
    ...walkRelFiles("98_Bases"),
    ...walkRelFiles("99_Meta/Templates"),
    ...walkRelFiles("99_Meta/Views"),
    ...listRelFiles("99_Meta/WebClipper", ".json"),
    "99_Meta/Audit_Attachments.md",
    ...listRelFiles(".obsidian/snippets", ".css")
  ];

  const violations = [];
  for (const rel of systemFiles) {
    const txt = readRel(rel);
    if (txt == null) continue;
    const lines = txt.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (cyrillicRe.test(lines[i])) {
        violations.push(`${rel}:${i + 1} -> ${lines[i].trim().slice(0, 80)}`);
      }
    }
  }

  if (violations.length > 0) {
    for (const v of violations) {
      fail("i18n.zeroCyrillic", v);
    }
  } else {
    ok(`i18n.zeroCyrillic: strictly 0 Cyrillic characters across ${systemFiles.length} system files (zero allowlist)`);
  }
}

console.log(`\nLifeOS Validation: ${checks.length} passed, ${errors.length} failed.`);
for (const line of checks) console.log("  " + line);
if (errors.length > 0) {
  console.error("\nErrors:");
  for (const err of errors) console.error("  " + err);
  process.exit(1);
}
