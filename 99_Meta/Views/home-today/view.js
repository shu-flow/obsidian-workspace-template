const isHoverPopover = Boolean(dv.container.closest(".popover.hover-popover"));
if (!isHoverPopover && window.__lifeosRibbonObserver) {
  try {
    window.__lifeosRibbonObserver.disconnect();
  } catch {}
  window.__lifeosRibbonObserver = null;
}
if (!isHoverPopover && typeof window.__lifeosClosePrioPopover === "function") {
  try {
    window.__lifeosClosePrioPopover();
  } catch {}
}
const UI_STORAGE_KEY = "lifeos_home_ui_v1";
const LIFEOS = window.__lifeos || null;
const SCHEMA = LIFEOS?.schema || window.LIFEOS_SCHEMA || null;
const UTILS = LIFEOS?.utils || null;
const SPHERES = SCHEMA?.spheres || [];
const SPHERE_LABEL_MAP = new Map(SPHERES.map((s) => [s.slug, s.label]));
const PRIORITIES = SCHEMA?.priorities || [];
const PROGRESSION = SCHEMA?.progression || {
  maxLevel: 100,
  curveId: "step-2000",
  resonanceCap: 5,
  dailyP1Cap: 3,
  dailyTargetPts: 1.8,
  dailyMoodThresholds: { flow: 1.0, peak: 3.0 },
  weights: { P1: 1.0, P2: 0.6, P3: 0.25, P4: 0.1, none: 0.0 },
  projectXp: {
    minTasks: 3,
    stepWeight: 0.25,
    baseCap: 3.0,
    multipliers: { critical: 2.0, high: 1.5, medium: 1.0, low: 0.5 }
  },
  tiers: [{ id: "base", minLv: 1, maxLv: 24, label: "I · Base" }]
};
const RESONANCE_CAP = Number(PROGRESSION.resonanceCap) || 5;
const DAILY_TARGET_PTS = Number(PROGRESSION.dailyTargetPts) || 1.8;
const MOOD_FLOW_MIN = Number(PROGRESSION.dailyMoodThresholds?.flow) || 1.0;
const MOOD_PEAK_MIN = Number(PROGRESSION.dailyMoodThresholds?.peak) || 3.0;
const PRIORITY_BY_RANK = new Map(
  PRIORITIES.map((p, idx) => {
    const rankMatch = String(p.label || "").match(/^P([1-4])$/i);
    const rank = rankMatch ? Number(rankMatch[1]) : idx + 1;
    return [
      rank,
      {
        slug: p.slug,
        label: p.label,
        fullLabel: p.fullLabel || p.value || p.label,
        rank
      }
    ];
  })
);
const TASK_PRIO_PREFIX_RE = /^\[P([1-4])\](?=\s+)(?!\()/i;
const SPHERE_ALIAS_MAP = SCHEMA?.sphereAliasMap || new Map();

const readRhythmWindow = () => {
  try {
    const raw = localStorage.getItem(UI_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.rhythmWindow === 28 || parsed?.rhythmWindow === 14) {
        return parsed.rhythmWindow;
      }
    }
  } catch {}
  const mem = window.__lifeosHomeUI?.rhythmWindow;
  return mem === 28 ? 28 : 14;
};

const writeRhythmWindow = (days) => {
  const val = days === 28 ? 28 : 14;
  try {
    let prev = {};
    const raw = localStorage.getItem(UI_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") prev = parsed;
    }
    localStorage.setItem(UI_STORAGE_KEY, JSON.stringify({ ...prev, rhythmWindow: val }));
  } catch {}
  window.__lifeosHomeUI = { ...(window.__lifeosHomeUI || {}), rhythmWindow: val };
  return val;
};

let rhythmWindow = writeRhythmWindow(readRhythmWindow());

const getShiftedIso =
  UTILS?.getShiftedIso ||
  ((offsetDays = 0) => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + offsetDays);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
const parseIsoDate =
  UTILS?.parseIsoDate ||
  ((iso) => {
    const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0) : null;
  });

const todayKey = getShiftedIso(0);
const todayDateObj = parseIsoDate(todayKey);
const minDailyKey = getShiftedIso(-14);

const window28Dates = [];
for (let offset = -27; offset <= 0; offset++) {
  window28Dates.push(getShiftedIso(offset));
}

const diffDaysFromToday = (iso) => {
  const d = parseIsoDate(iso);
  if (!d || !todayDateObj) return 0;
  return Math.round((todayDateObj.getTime() - d.getTime()) / 86400000);
};

const formatAgeLabel = (iso) => {
  const diff = diffDaysFromToday(iso);
  if (diff === 1) return "yesterday";
  if (diff > 1 && diff <= 6) return `${diff}d`;
  const parts = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return parts ? `${parts[3]}.${parts[2]}` : String(iso || "");
};

const extractScheduledDate =
  UTILS?.extractScheduledDate || ((text) => String(text || "").match(/⏳\s*(\d{4}-\d{2}-\d{2})/)?.[1] || "");
const extractDueDate =
  UTILS?.extractDueDate || ((text) => String(text || "").match(/📅\s*(\d{4}-\d{2}-\d{2})/)?.[1] || "");

const stripTaskDates = (text) =>
  String(text || "")
    .replace(/\s*⏳\s*\d{4}-\d{2}-\d{2}/g, "")
    .replace(/\s*✅\s*\d{4}-\d{2}-\d{2}/g, "")
    .replace(/\s*📅\s*\d{4}-\d{2}-\d{2}/g, "")
    .trim();

const extractTaskPriority = (text) => {
  const m = String(text || "").trimStart().match(TASK_PRIO_PREFIX_RE);
  if (!m) return null;
  return PRIORITY_BY_RANK.get(Number(m[1])) || null;
};

const stripTaskPriority = (text) =>
  String(text || "").replace(/^\s*\[P([1-4])\](?=\s+)(?!\()\s+/i, "").trim();

const getTaskWeight = UTILS?.getTaskWeight || (() => 0);
const isP1Task = UTILS?.isP1Task || (() => false);
const roundPts = UTILS?.roundPts || ((val) => Math.max(0, Math.round((Number(val) || 0) * 1e6) / 1e6));
const addPts = UTILS?.addPts || ((cur, delta) => roundPts((Number(cur) || 0) + (Number(delta) || 0)));
const computeLevelInfo =
  UTILS?.computeLevelInfo ||
  window.__lifeosRhythm?.computeLevelInfo ||
  (() => ({
    lv: 1,
    maxLevel: PROGRESSION.maxLevel || 100,
    nextLevelPts: 2.5,
    prevLevelPts: 0,
    lvProgress: 0,
    tier: PROGRESSION.tiers?.[0] || { id: "base", minLv: 1, maxLv: 24, label: "I · Base" }
  }));
const formatRingValue = UTILS?.formatRingValue || window.__lifeosRhythm?.formatRingValue || (() => null);
const formatPts = UTILS?.formatPts || window.__lifeosRhythm?.formatPts || ((v) => String(Number(v) || 0));

const stripSphereTagsInPlainText = (segment) =>
  String(segment || "")
    .replace(
      /(^|\s)#([\p{L}0-9_-]+)(?=$|\s|[.,;:!?)])/giu,
      (full, prefix, tag) => (SPHERE_ALIAS_MAP.has(String(tag || "").toLowerCase()) ? prefix : full)
    )
    .replace(/\s{2,}/g, " ");

const renderTaskTextTo = (container, rawText) => {
  const clean = stripTaskPriority(stripTaskDates(rawText));
  const tokenRe = /(`[^`]+`)|(\[\[([^\]|]+)(?:\|([^\]]+))?\]\])|(https?:\/\/[^\s)]+)/g;
  const tokens = [];
  let lastIdx = 0;
  let match;
  while ((match = tokenRe.exec(clean)) !== null) {
    if (match.index > lastIdx) {
      tokens.push({ type: "text", value: stripSphereTagsInPlainText(clean.slice(lastIdx, match.index)) });
    }
    if (match[1]) {
      tokens.push({ type: "code", value: match[1] });
    } else if (match[2]) {
      const target = match[3].trim();
      const label = (match[4] || target.split("/").pop() || target).trim();
      tokens.push({ type: "wikilink", target, label });
    } else if (match[5]) {
      tokens.push({ type: "url", value: match[5] });
    }
    lastIdx = tokenRe.lastIndex;
  }
  if (lastIdx < clean.length) {
    tokens.push({ type: "text", value: stripSphereTagsInPlainText(clean.slice(lastIdx)) });
  }
  if (tokens.length > 0 && tokens[0].type === "text") {
    tokens[0].value = tokens[0].value.trimStart();
  }
  if (tokens.length > 0 && tokens[tokens.length - 1].type === "text") {
    tokens[tokens.length - 1].value = tokens[tokens.length - 1].value.trimEnd();
  }
  for (const tok of tokens) {
    if (tok.type === "text") {
      if (tok.value) container.appendChild(document.createTextNode(tok.value));
    } else if (tok.type === "code" || tok.type === "url") {
      container.appendChild(document.createTextNode(tok.value));
    } else if (tok.type === "wikilink") {
      const linkEl = container.createEl("a", {
        cls: "internal-link",
        text: tok.label,
        attr: { "data-href": tok.target, href: tok.target }
      });
      linkEl.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        app.workspace.openLinkText(tok.target, "00_Home.md", e.ctrlKey || e.metaKey);
      });
    }
  }
  if (!container.textContent.trim()) {
    container.textContent = "";
    container.appendChild(document.createTextNode("Untitled"));
  }
};

const refreshDataviewSoft = (delayMs = 180) => {
  if (typeof window.__lifeos?.ops?.refreshDataviewSoft === "function") {
    window.__lifeos.ops.refreshDataviewSoft(delayMs);
  } else {
    setTimeout(() => {
      try {
        app.commands.executeCommandById("dataview:dataview-force-refresh-views");
      } catch {}
    }, delayMs);
  }
};

const findTaskLineIndex = (lines, preferredLine, cleanText, expectedStatus = " ") => {
  const checkMatch = (line) => {
    const m = String(line || "").match(/^(\s*[-*+]\s+\[)(.)(\]\s+)(.*)$/);
    if (!m) return false;
    if (m[2] !== expectedStatus) return false;
    return stripTaskDates(m[4]) === cleanText;
  };

  if (Number.isInteger(preferredLine) && preferredLine >= 0 && preferredLine < lines.length) {
    if (checkMatch(lines[preferredLine])) return preferredLine;
  }

  let inFence = false;
  let fenceChar = "";
  let fenceLen = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fm = line.match(/^\s*(`{3,}|~{3,})/);
    if (fm) {
      const marker = fm[1];
      if (!inFence) {
        inFence = true;
        fenceChar = marker[0];
        fenceLen = marker.length;
        continue;
      }
      if (marker[0] === fenceChar && marker.length >= fenceLen && line.trim().length === marker.length) {
        inFence = false;
        fenceChar = "";
        fenceLen = 0;
        continue;
      }
    }
    if (!inFence && checkMatch(line)) return i;
  }
  return -1;
};

const applyPriorityToTaskBody = (body, nextLabel) => {
  const stripped = String(body || "").replace(/^\s*\[P([1-4])\](?=\s+)(?!\()\s+/i, "");
  return nextLabel ? `[${nextLabel}] ${stripped}` : stripped;
};

const setTaskPriority = async (item, nextLabel, lookupCleanText = item.cleanText) => {
  const tfile = app.vault.getAbstractFileByPath(item.filePath);
  if (!tfile || "children" in tfile) {
    throw new Error(`File not found: ${item.filePath}`);
  }
  let changed = false;
  let updatedRawText = "";
  await app.vault.process(tfile, (content) => {
    const eol = content.includes("\r\n") ? "\r\n" : "\n";
    const lines = content.split(/\r?\n/);
    const idx = findTaskLineIndex(lines, item.line, lookupCleanText, " ");
    if (idx === -1) return content;
    const m = lines[idx].match(/^(\s*[-*+]\s+\[)(.)(\]\s+)(.*)$/);
    if (!m) return content;
    const nextBody = applyPriorityToTaskBody(m[4], nextLabel);
    lines[idx] = `${m[1]}${m[2]}${m[3]}${nextBody}`;
    updatedRawText = nextBody.trim();
    changed = true;
    return lines.join(eol);
  });
  if (!changed) {
    throw new Error("Task line not found in file.");
  }
  return updatedRawText;
};

const completeTask = async (item) => {
  const tfile = app.vault.getAbstractFileByPath(item.filePath);
  if (!tfile || "children" in tfile) {
    throw new Error(`File not found: ${item.filePath}`);
  }
  const activeToday = getShiftedIso(0);
  const dailyFileDate = String(item.filePath || "").match(/^04_Daily\/(\d{4}-\d{2}-\d{2})\.md$/)?.[1] || "";
  const isSameDayDaily = item.kind !== "project" && dailyFileDate === activeToday;
  let changed = false;
  await app.vault.process(tfile, (content) => {
    const eol = content.includes("\r\n") ? "\r\n" : "\n";
    const lines = content.split(/\r?\n/);
    const idx = findTaskLineIndex(lines, item.line, item.cleanText, " ");
    if (idx === -1) return content;
    const m = lines[idx].match(/^(\s*[-*+]\s+\[)(.)(\]\s+)(.*)$/);
    if (!m) return content;
    const body = m[4].replace(/\s*✅\s*\d{4}-\d{2}-\d{2}/g, "").trimEnd();
    lines[idx] = isSameDayDaily ? `${m[1]}x${m[3]}${body}` : `${m[1]}x${m[3]}${body} ✅${activeToday}`;
    changed = true;
    return lines.join(eol);
  });
  if (!changed) {
    throw new Error("Task line not found in file.");
  }
  if (item.kind === "project" || item.kind === "daily") {
    await window.__lifeos.ops.syncProjectTaskCount(tfile);
  }
  window.__lifeosRhythmCache = null;
  window.__lifeosRhythm?.invalidate?.();
  refreshDataviewSoft(150);
};

const cancelTask = async (item) => {
  const tfile = app.vault.getAbstractFileByPath(item.filePath);
  if (!tfile || "children" in tfile) {
    throw new Error(`File not found: ${item.filePath}`);
  }
  let changed = false;
  await app.vault.process(tfile, (content) => {
    const eol = content.includes("\r\n") ? "\r\n" : "\n";
    const lines = content.split(/\r?\n/);
    const idx = findTaskLineIndex(lines, item.line, item.cleanText, " ");
    if (idx === -1) return content;
    const m = lines[idx].match(/^(\s*[-*+]\s+\[)(.)(\]\s+)(.*)$/);
    if (!m) return content;
    lines[idx] = `${m[1]}-${m[3]}${m[4]}`;
    changed = true;
    return lines.join(eol);
  });
  if (!changed) {
    throw new Error("Task line not found in file.");
  }
  if (item.kind === "project" || item.kind === "daily") {
    await window.__lifeos.ops.syncProjectTaskCount(tfile);
  }
  window.__lifeosRhythmCache = null;
  window.__lifeosRhythm?.invalidate?.();
  refreshDataviewSoft(150);
};

const ensureDailyNoteForDate = async (isoDate) => {
  const ops = window.__lifeos.ops;
  if (isoDate === getShiftedIso(0)) {
    const { dailyFile } = await ops.ensureTodayDailySingleOwner(isoDate);
    return dailyFile;
  }
  const dailyFolderPath = "04_Daily";
  let folder = app.vault.getAbstractFileByPath(dailyFolderPath);
  if (!folder) {
    await app.vault.createFolder(dailyFolderPath);
  }
  const dailyPath = `${dailyFolderPath}/${isoDate}.md`;
  let dailyFile = app.vault.getAbstractFileByPath(dailyPath);
  if (!dailyFile) {
    dailyFile = await app.vault.create(dailyPath, ops.buildFallbackDailyContent(isoDate));
  }
  if (!dailyFile || "children" in dailyFile) {
    throw new Error(`Failed to open ${dailyPath}`);
  }
  return dailyFile;
};

const moveTaskToDate = async (item, targetIso) => {
  const ops = window.__lifeos.ops;
  const sourceFile = app.vault.getAbstractFileByPath(item.filePath);
  if (!sourceFile || "children" in sourceFile) {
    throw new Error(`File not found: ${item.filePath}`);
  }

  if (item.kind === "project") {
    let changed = false;
    await app.vault.process(sourceFile, (content) => {
      const eol = content.includes("\r\n") ? "\r\n" : "\n";
      const lines = content.split(/\r?\n/);
      const idx = findTaskLineIndex(lines, item.line, item.cleanText, " ");
      if (idx === -1) return content;
      const m = lines[idx].match(/^(\s*[-*+]\s+\[)(.)(\]\s+)(.*)$/);
      if (!m) return content;
      const withoutOldSched = m[4].replace(/\s*⏳\s*\d{4}-\d{2}-\d{2}/g, "").trimEnd();
      lines[idx] = `${m[1]}${m[2]}${m[3]}${withoutOldSched} ⏳${targetIso}`;
      changed = true;
      return lines.join(eol);
    });
    if (!changed) {
      throw new Error("Task line not found in project.");
    }
    window.__lifeosRhythmCache = null;
    window.__lifeosRhythm?.invalidate?.();
    refreshDataviewSoft(150);
    return;
  }

  const detectSection = window.__lifeos?.utils?.detectDailyTaskSection;
  let sourceSection = "Tasks";
  let markedIdx = -1;
  let originalLine = "";
  let movedTaskBody = "";
  await app.vault.process(sourceFile, (content) => {
    const eol = content.includes("\r\n") ? "\r\n" : "\n";
    const lines = content.split(/\r?\n/);
    const idx = findTaskLineIndex(lines, item.line, item.cleanText, " ");
    if (idx === -1) return content;
    const m = lines[idx].match(/^(\s*[-*+]\s+\[)(.)(\]\s+)(.*)$/);
    if (!m) return content;
    sourceSection = typeof detectSection === "function" ? detectSection(content, idx) : "Tasks";
    markedIdx = idx;
    originalLine = lines[idx];
    movedTaskBody = m[4]
      .replace(/\s*⏳\s*\d{4}-\d{2}-\d{2}/g, "")
      .replace(/\s*✅\s*\d{4}-\d{2}-\d{2}/g, "")
      .trim();
    lines[idx] = `${m[1]}>${m[3]}${m[4]}`;
    return lines.join(eol);
  });
  if (markedIdx === -1) {
    throw new Error("Task line not found in source daily note.");
  }

  try {
    const targetFile = await ensureDailyNoteForDate(targetIso);
    await app.vault.process(targetFile, (content) =>
      ops.appendTaskToDailyContent(content, `- [ ] ${movedTaskBody || item.cleanText}`, sourceSection)
    );
    await ops.syncProjectTaskCount(sourceFile);
    await ops.syncProjectTaskCount(targetFile);
  } catch (err) {
    try {
      await app.vault.process(sourceFile, (content) => {
        const eol = content.includes("\r\n") ? "\r\n" : "\n";
        const lines = content.split(/\r?\n/);
        if (markedIdx >= 0 && markedIdx < lines.length && lines[markedIdx].includes("[>]")) {
          lines[markedIdx] = originalLine;
          return lines.join(eol);
        }
        return content;
      });
    } catch {}
    throw err;
  }

  window.__lifeosRhythmCache = null;
  window.__lifeosRhythm?.invalidate?.();
  refreshDataviewSoft(180);
};

const dvPlugin = app.plugins?.plugins?.dataview;
const isIndexReady = dvPlugin?.index ? Boolean(dvPlugin.index.initialized) : true;

if (!isIndexReady && !window.__lifeosRhythmIndexListener) {
  const ref = app.metadataCache.on("dataview:index-ready", () => {
    window.__lifeosRhythmCache = null;
    window.__lifeosRhythm?.invalidate?.();
    try {
      app.metadataCache.offref(ref);
    } catch {}
    window.__lifeosRhythmIndexListener = null;
    refreshDataviewSoft(120);
  });
  window.__lifeosRhythmIndexListener = ref;
}

if (!isHoverPopover && (!window.__lifeosRhythm || !window.__lifeosRhythm.isReady?.())) {
  window.addEventListener(
    "lifeos:rhythm-ready",
    () => {
      if (dv.container.isConnected) {
        window.__lifeosRhythmCache = null;
        refreshDataviewSoft(120);
      }
    },
    { once: true }
  );
}

const allMdFiles = app.vault.getMarkdownFiles();
let dailyCount = 0;
let projectCount = 0;
let resourceCount = 0;
let maxMtime = 0;
let mtimeHash = 17;
const HASH_MOD = 2147483647;
for (const f of allMdFiles) {
  if (
    f.path.startsWith("04_Daily/") ||
    f.path.startsWith("02_Projects/") ||
    f.path.startsWith("03_Resources/")
  ) {
    if (f.path.startsWith("04_Daily/")) dailyCount++;
    else if (f.path.startsWith("02_Projects/")) projectCount++;
    else resourceCount++;
    const mt = Math.floor(f.stat?.mtime || 0);
    if (mt > maxMtime) maxMtime = mt;
    mtimeHash = (mtimeHash * 31 + (mt % HASH_MOD)) % HASH_MOD;
  }
}
const progCurveId = String(PROGRESSION.curveId || "step-2000");
const progWeights = PROGRESSION.weights || {};
const progWeightsSig = [
  Number(progWeights.P1) || 0,
  Number(progWeights.P2) || 0,
  Number(progWeights.P3) || 0,
  Number(progWeights.P4) || 0,
  Number(progWeights.none) || 0
].join(",");
const progProjXp = PROGRESSION.projectXp || {};
const progProjMult = progProjXp.multipliers || {};
const progProjXpSig = [
  Number(progProjXp.minTasks) || 0,
  Number(progProjXp.stepWeight) || 0,
  Number(progProjXp.baseCap) || 0,
  Number(progProjMult.critical) || 0,
  Number(progProjMult.high) || 0,
  Number(progProjMult.medium) || 0,
  Number(progProjMult.low) || 0
].join(",");
const cacheFingerprint = `v5|${progCurveId}|${RESONANCE_CAP}|${progWeightsSig}|${progProjXpSig}|${todayKey}|${dailyCount}|${projectCount}|${resourceCount}|${maxMtime}|${mtimeHash}`;

const todayPage = dv.page(`04_Daily/${todayKey}`);
const allProjectPages = dv
  .pages('"02_Projects"')
  .where((p) => p.type === "project");
const activeProjectPages = allProjectPages.where((p) => p.status === "Active");
const activeProjectsCount = activeProjectPages.length;
const doneProjectsCount = allProjectPages.where((p) => p.status === "Done").length;
const inboxResourcesCount = dv
  .pages('"03_Resources"')
  .where((p) => p.status === "Inbox").length;
const dailyPages = dv.pages('"04_Daily"');

const resolveProjSphereSlug = (proj) =>
  (UTILS?.resolveSphere || SCHEMA?.resolveSphere)?.(proj?.area, proj?.cssclasses) || "";

const projectSphereLookup = new Map();
for (const proj of allProjectPages) {
  const slug = resolveProjSphereSlug(proj);
  if (!slug) continue;
  const pPath = String(proj.file?.path || "").toLowerCase();
  const pName = String(proj.file?.name || "").toLowerCase();
  const pTitle = String(proj.title || "").trim().toLowerCase();
  if (pPath) {
    projectSphereLookup.set(pPath, slug);
    projectSphereLookup.set(pPath.replace(/\.md$/, ""), slug);
  }
  if (pName) projectSphereLookup.set(pName, slug);
  if (pTitle) projectSphereLookup.set(pTitle, slug);
}

const resolveDailyTaskSphere = UTILS?.resolveDailyTaskSphere || (() => "");

const compareTodayTasks = (a, b) =>
  a.priorityRank - b.priorityRank || a.sourceOrder - b.sourceOrder;

const compareCarryoverTasks = (a, b) =>
  a.priorityRank - b.priorityRank || b.date.localeCompare(a.date) || a.sourceOrder - b.sourceOrder;

const todayTasks = [];
let todayOrder = 0;

if (todayPage && todayPage.file?.tasks) {
  for (const t of todayPage.file.tasks) {
    const raw = String(t.text || "").trim();
    if (!raw) continue;
    const status = String(t.status || (t.completed ? "x" : " "));
    if (status === " ") {
      const priority = extractTaskPriority(raw);
      todayTasks.push({
        kind: "daily",
        filePath: todayPage.file.path,
        section: "Tasks",
        sphere: resolveDailyTaskSphere(raw, projectSphereLookup),
        line: t.line,
        rawText: raw,
        cleanText: stripTaskDates(raw),
        date: todayKey,
        priority,
        priorityRank: priority ? priority.rank : 9,
        sourceOrder: todayOrder++
      });
    }
  }
}

const carryoverTasks = [];
let carryoverOrder = 0;

for (const proj of activeProjectPages) {
  const projTitle = String(proj.title || proj.file.name || "").trim();
  const projSphere = resolveProjSphereSlug(proj);
  const projTasks = proj.file?.tasks ? Array.from(proj.file.tasks) : [];
  for (const t of projTasks) {
    const raw = String(t.text || "").trim();
    if (!raw) continue;
    const status = String(t.status || (t.completed ? "x" : " "));
    const sched = extractScheduledDate(raw);
    const due = extractDueDate(raw);
    const planDate = sched || due;
    if (status === " ") {
      if (planDate === todayKey) {
        const priority = extractTaskPriority(raw);
        todayTasks.push({
          kind: "project",
          filePath: proj.file.path,
          projectTitle: projTitle,
          sphere: projSphere,
          line: t.line,
          rawText: raw,
          cleanText: stripTaskDates(raw),
          date: planDate,
          priority,
          priorityRank: priority ? priority.rank : 9,
          sourceOrder: todayOrder++
        });
      } else if (planDate && planDate < todayKey) {
        const priority = extractTaskPriority(raw);
        carryoverTasks.push({
          kind: "project",
          filePath: proj.file.path,
          projectTitle: projTitle,
          sphere: projSphere,
          line: t.line,
          rawText: raw,
          cleanText: stripTaskDates(raw),
          date: planDate,
          priority,
          priorityRank: priority ? priority.rank : 9,
          sourceOrder: carryoverOrder++
        });
      }
    }
  }
}

for (const dp of dailyPages) {
  const m = String(dp.file?.name || "").match(/^(\d{4}-\d{2}-\d{2})$/);
  if (!m) continue;
  const dStr = m[1];
  if (dStr >= todayKey || dStr < minDailyKey) continue;
  const tasks = dp.file?.tasks ? Array.from(dp.file.tasks) : [];
  for (const t of tasks) {
    const raw = String(t.text || "").trim();
    if (!raw) continue;
    const status = String(t.status || (t.completed ? "x" : " "));
    if (status !== " ") continue;
    const priority = extractTaskPriority(raw);
    carryoverTasks.push({
      kind: "daily",
      filePath: dp.file.path,
      section: "Tasks",
      sphere: resolveDailyTaskSphere(raw, projectSphereLookup),
      line: t.line,
      rawText: raw,
      cleanText: stripTaskDates(raw),
      date: dStr,
      priority,
      priorityRank: priority ? priority.rank : 9,
      sourceOrder: carryoverOrder++
    });
  }
}

todayTasks.sort(compareTodayTasks);
carryoverTasks.sort(compareCarryoverTasks);

const DAY_SPHERE_KEYS = ["career", "tech", "health", "hobby", "life", "other"];
const createEmptyDaySpheres28 =
  UTILS?.createEmptyDaySpheres28 ||
  (() =>
    Array.from({ length: 28 }, () => ({
      tech: 0,
      career: 0,
      health: 0,
      hobby: 0,
      life: 0,
      other: 0
    })));

const cloneDaySpheres28 = (arr) => {
  const out = createEmptyDaySpheres28();
  if (!Array.isArray(arr)) return out;
  for (let i = 0; i < 28; i++) {
    const src = arr[i];
    if (!src || typeof src !== "object") continue;
    for (const k of DAY_SPHERE_KEYS) out[i][k] = Number(src[k]) || 0;
  }
  return out;
};

const cloneSphereStats = (stats) => {
  const out = {};
  for (const s of SPHERES) {
    const src = stats?.[s.slug];
    out[s.slug] = {
      recentPts: Number(src?.recentPts) || 0,
      totalPts: Number(src?.totalPts) || 0,
      recentCount: Number(src?.recentCount) || 0,
      totalCount: Number(src?.totalCount) || 0
    };
  }
  return out;
};

const emptyRhythmSkeleton = () => ({
  pts28: Array(28).fill(0),
  allCounts28: Array(28).fill(0),
  daySpherePts28: createEmptyDaySpheres28(),
  allDaySpheres28: createEmptyDaySpheres28(),
  sphereStats: cloneSphereStats(null),
  todayP1Done: 0
});

const isValidRhythmV5 = (obj) =>
  Boolean(
    obj &&
    obj.schemaVersion === 5 &&
    typeof obj.todayP1Done === "number" &&
    Array.isArray(obj.pts28) &&
    obj.pts28.length === 28 &&
    Array.isArray(obj.allCounts28) &&
    obj.allCounts28.length === 28 &&
    Array.isArray(obj.daySpherePts28) &&
    obj.daySpherePts28.length === 28 &&
    Array.isArray(obj.allDaySpheres28) &&
    obj.allDaySpheres28.length === 28 &&
    obj.sphereStats &&
    typeof obj.sphereStats === "object"
  );

const computeAnalytics = () => {
  const cached = window.__lifeosRhythmCache;
  if (isIndexReady && cached && cached.fingerprint === cacheFingerprint && isValidRhythmV5(cached)) {
    return {
      pts28: [...cached.pts28],
      allCounts28: [...cached.allCounts28],
      daySpherePts28: cloneDaySpheres28(cached.daySpherePts28),
      allDaySpheres28: cloneDaySpheres28(cached.allDaySpheres28),
      sphereStats: cloneSphereStats(cached.sphereStats),
      todayP1Done: Number(cached.todayP1Done) || 0
    };
  }

  const sharedRhythm = LIFEOS?.rhythm || window.__lifeosRhythm;
  if (isIndexReady && sharedRhythm && typeof sharedRhythm.getSnapshot === "function" && sharedRhythm.isReady?.()) {
    const snap = sharedRhythm.getSnapshot();
    if (snap && snap.ready && snap.schemaVersion !== 5) {
      if (!window.__lifeosRuntimeStaleNoticed) {
        window.__lifeosRuntimeStaleNoticed = true;
        new Notice("LifeOS runtime updated — press Ctrl+R to reload", 4000);
      }
    }
    if (snap && snap.ready && isValidRhythmV5(snap)) {
      const result = {
        pts28: [...snap.pts28],
        allCounts28: [...snap.allCounts28],
        daySpherePts28: cloneDaySpheres28(snap.daySpherePts28),
        allDaySpheres28: cloneDaySpheres28(snap.allDaySpheres28),
        sphereStats: cloneSphereStats(snap.sphereStats),
        todayP1Done: Number(snap.todayP1Done) || 0
      };
      window.__lifeosRhythmCache = {
        schemaVersion: 5,
        fingerprint: cacheFingerprint,
        todayP1Done: result.todayP1Done,
        pts28: [...result.pts28],
        allCounts28: [...result.allCounts28],
        daySpherePts28: cloneDaySpheres28(result.daySpherePts28),
        allDaySpheres28: cloneDaySpheres28(result.allDaySpheres28),
        sphereStats: cloneSphereStats(result.sphereStats)
      };
      return result;
    }
  }

  return emptyRhythmSkeleton();
};

const deriveMetrics = (pts28, sphereStats) => {
  const todayPts = roundPts(pts28[27] || 0);
  const ptsText = `${formatPts(todayPts)} pts`;
  const moodInfo =
    todayPts + 1e-9 < MOOD_FLOW_MIN
      ? { mood: "rest", label: "Void", ptsText, text: `Void · ${ptsText}` }
      : todayPts + 1e-9 < MOOD_PEAK_MIN
        ? { mood: "flow", label: "In Flow", ptsText, text: `In Flow · ${ptsText}` }
        : { mood: "peak", label: "Peak", ptsText, text: `Peak · ${ptsText}` };

  const sum28 = pts28.reduce((acc, val) => acc + (Number(val) || 0), 0);
  let impulse = 0;
  if (sum28 > 0) {
    let ewma = 0;
    for (const pts of pts28) {
      const score = Math.min(100, ((Number(pts) || 0) / DAILY_TARGET_PTS) * 100);
      const alpha = score >= ewma ? 0.28 : 0.14;
      ewma = ewma + alpha * (score - ewma);
    }
    impulse = Math.max(0, Math.min(100, Math.round(ewma)));
  }

  const rings = SPHERES.map((s) => {
    const st = sphereStats?.[s.slug] || { recentPts: 0, totalPts: 0, recentCount: 0, totalCount: 0 };
    const recentPts = Number(st.recentPts) || 0;
    const totalPts = Number(st.totalPts) || 0;
    const recentCount = Number(st.recentCount) || 0;
    const totalCount = Number(st.totalCount) || 0;
    const lvlInfo = computeLevelInfo(totalPts);
    const fillRatio = Math.min(1, recentPts / RESONANCE_CAP);
    const ringText = formatRingValue(recentPts);
    const isZero = recentPts < 0.005;
    const isNeverActive = totalPts <= 0 && recentPts < 0.005;
    const isDormant = totalPts > 0 && recentPts < 0.005;
    const tierShort = String(lvlInfo.tier?.label || "I Base").replace(/\s*·\s*/g, " ");
    const taskWord = recentCount === 1 ? "task" : "tasks";
    const tooltip =
      lvlInfo.nextLevelPts !== null
        ? `${s.label} · Lv.${lvlInfo.lv} (${tierShort}) · ${formatPts(totalPts)}/${formatPts(lvlInfo.nextLevelPts)} pts\n14d: ${formatPts(recentPts)}/${RESONANCE_CAP} (${recentCount} ${taskWord})`
        : `${s.label} · Lv.100 (${tierShort}, MAX) · ${formatPts(totalPts)} pts\n14d: ${formatPts(recentPts)}/${RESONANCE_CAP} (${recentCount} ${taskWord})`;
    return {
      slug: s.slug,
      label: s.label,
      target: s.target,
      recent: recentPts,
      total: totalPts,
      recentPts,
      totalPts,
      recentCount,
      totalCount,
      lv: lvlInfo.lv,
      tier: lvlInfo.tier,
      nextLevelPts: lvlInfo.nextLevelPts,
      lvProgress: lvlInfo.lvProgress,
      fillRatio,
      ringText,
      isZero,
      isNeverActive,
      isDormant,
      tooltip
    };
  });

  return { todayPts, moodInfo, impulse, rings };
};

const analytics = computeAnalytics();
let livePts28 = [...analytics.pts28];
let liveAllCounts28 = [...analytics.allCounts28];
let liveDaySpherePts28 = cloneDaySpheres28(analytics.daySpherePts28);
let liveAllDaySpheres28 = cloneDaySpheres28(analytics.allDaySpheres28);
let liveSphereStats = cloneSphereStats(analytics.sphereStats);
let liveTodayP1Count = Number(analytics.todayP1Done) || 0;
let liveOpenCount = todayTasks.length;
let liveDoneCount = liveAllCounts28[27] || 0;

dv.container.textContent = "";
const rootEl = dv.container.createDiv({ cls: "bento-today-root" });
const tasksPaneEl = rootEl.createDiv({ cls: "bento-today-tasks-pane" });
const rhythmEl = rootEl.createDiv({ cls: "bento-rhythm" });

let todayOpenValRef = null;
let todayDoneValRef = null;
const updateTodayHeaderCounts = () => {
  if (todayOpenValRef) todayOpenValRef.textContent = String(liveOpenCount);
  if (todayDoneValRef) todayDoneValRef.textContent = String(liveDoneCount);
};
let renderRhythmModule = () => {};

let activePrioPopoverAnchor = null;

const closeActivePriorityPopover = () => {
  if (typeof window.__lifeosClosePrioPopover === "function") {
    try {
      window.__lifeosClosePrioPopover();
    } catch {}
  }
};

const openPriorityPopover = (anchorBtn, item, { isCarryover = false } = {}) => {
  const wasSameAnchor = activePrioPopoverAnchor === anchorBtn;
  closeActivePriorityPopover();
  if (wasSameAnchor) return;

  const currentLabel = item.priority ? item.priority.label : "";
  const popoverEl = document.createElement("div");
  popoverEl.className = "lifeos-prio-popover";
  popoverEl.setAttribute("role", "menu");
  popoverEl.setAttribute("aria-label", "Select priority");

  let closed = false;
  let leafChangeRef = null;
  const closePopover = () => {
    if (closed) return;
    closed = true;
    window.removeEventListener("keydown", onKeyDown, true);
    document.removeEventListener("pointerdown", onOutsidePointerDown, true);
    tasksPaneEl.removeEventListener("scroll", closePopover);
    window.removeEventListener("resize", closePopover);
    if (leafChangeRef) {
      try {
        app.workspace.offref(leafChangeRef);
      } catch {}
      leafChangeRef = null;
    }
    popoverEl.remove();
    anchorBtn.classList.remove("is-open");
    anchorBtn.setAttribute("aria-expanded", "false");
    if (activePrioPopoverAnchor === anchorBtn) {
      activePrioPopoverAnchor = null;
    }
    if (window.__lifeosClosePrioPopover === closePopover) {
      window.__lifeosClosePrioPopover = null;
    }
  };

  const onKeyDown = (e) => {
    if (e.key !== "Escape" || e.isComposing) return;
    e.preventDefault();
    e.stopPropagation();
    if (typeof e.stopImmediatePropagation === "function") {
      e.stopImmediatePropagation();
    }
    closePopover();
    if (anchorBtn.isConnected) anchorBtn.focus();
  };

  const onOutsidePointerDown = (e) => {
    const path = typeof e.composedPath === "function" ? e.composedPath() : [];
    if (path.includes(popoverEl) || path.includes(anchorBtn)) return;
    closePopover();
  };

  const handleSelect = async (nextLabel) => {
    if (!window.__lifeos?.ops) {
      new Notice("LifeOS is initializing, try again in a second.");
      return;
    }
    if (item.__saving) return;
    if (nextLabel === currentLabel) {
      closePopover();
      return;
    }
    closePopover();
    anchorBtn.disabled = true;
    const prevRawText = item.rawText;
    const prevCleanText = item.cleanText;
    const prevPriority = item.priority;
    const prevPriorityRank = item.priorityRank;
    const optimisticRawText = applyPriorityToTaskBody(prevRawText, nextLabel).trim();
    item.rawText = optimisticRawText;
    item.cleanText = stripTaskDates(optimisticRawText);
    item.priority = extractTaskPriority(optimisticRawText);
    item.priorityRank = item.priority ? item.priority.rank : 9;
    item.__saving = true;
    const sourceArr = isCarryover ? carryoverTasks : todayTasks;
    sourceArr.sort(isCarryover ? compareCarryoverTasks : compareTodayTasks);
    renderTasksPane();
    window.__lifeosRhythmCache = null;
    window.__lifeosRhythm?.invalidate?.();
    try {
      const updatedRawText = await setTaskPriority(item, nextLabel, prevCleanText);
      item.rawText = updatedRawText;
      item.cleanText = stripTaskDates(updatedRawText);
      item.priority = extractTaskPriority(updatedRawText);
      item.priorityRank = item.priority ? item.priority.rank : 9;
      window.__lifeosRhythmCache = null;
      window.__lifeosRhythm?.invalidate?.();
      refreshDataviewSoft(160);
    } catch (err) {
      item.rawText = prevRawText;
      item.cleanText = prevCleanText;
      item.priority = prevPriority;
      item.priorityRank = prevPriorityRank;
      sourceArr.sort(isCarryover ? compareCarryoverTasks : compareTodayTasks);
      window.__lifeosRhythmCache = null;
      window.__lifeosRhythm?.invalidate?.();
      if (anchorBtn.isConnected) anchorBtn.disabled = false;
      console.error("LifeOS setTaskPriority error:", err);
      new Notice(`Failed to change priority: ${err?.message || err}`, 3500);
    } finally {
      item.__saving = false;
      renderTasksPane();
    }
  };

  const dailyP1Cap = PROGRESSION.dailyP1Cap || 3;
  const openTodayP1 = todayTasks.filter(
    (t) => t !== item && isP1Task(t.rawText)
  ).length;
  const totalTodayP1 = liveTodayP1Count + openTodayP1;

  for (const p of PRIORITIES) {
    const optBtn = document.createElement("button");
    optBtn.type = "button";
    optBtn.className = currentLabel === p.label ? "lifeos-prio-option is-current" : "lifeos-prio-option";
    optBtn.setAttribute("role", "menuitem");
    optBtn.dataset.prio = p.slug;

    const codeSpan = document.createElement("span");
    codeSpan.className = "lifeos-prio-option-code";
    codeSpan.textContent = p.label;

    const nameSpan = document.createElement("span");
    nameSpan.className = "lifeos-prio-option-name";
    const baseName = p.fullLabel || p.value || p.label;
    nameSpan.textContent =
      p.label === "P1" && totalTodayP1 >= dailyP1Cap
        ? `${baseName} · ${totalTodayP1}/${dailyP1Cap}`
        : baseName;

    optBtn.appendChild(codeSpan);
    optBtn.appendChild(nameSpan);
    optBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      handleSelect(p.label);
    });
    popoverEl.appendChild(optBtn);
  }

  const divider = document.createElement("div");
  divider.className = "lifeos-prio-divider";
  divider.setAttribute("role", "separator");
  popoverEl.appendChild(divider);

  const clearBtn = document.createElement("button");
  clearBtn.type = "button";
  clearBtn.className = !currentLabel
    ? "lifeos-prio-option lifeos-prio-option--clear is-current"
    : "lifeos-prio-option lifeos-prio-option--clear";
  clearBtn.setAttribute("role", "menuitem");
  clearBtn.disabled = !currentLabel;
  clearBtn.textContent = "No priority";
  clearBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    handleSelect("");
  });
  popoverEl.appendChild(clearBtn);

  document.body.appendChild(popoverEl);
  const rect = anchorBtn.getBoundingClientRect();
  const popW = popoverEl.offsetWidth || 176;
  const popH = popoverEl.offsetHeight || 168;
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - popW - 8));
  let top = rect.bottom + 6;
  if (top + popH > window.innerHeight - 8 && rect.top - popH - 6 >= 8) {
    top = rect.top - popH - 6;
  } else {
    top = Math.max(8, Math.min(top, window.innerHeight - popH - 8));
  }
  popoverEl.style.left = `${Math.round(left)}px`;
  popoverEl.style.top = `${Math.round(top)}px`;

  activePrioPopoverAnchor = anchorBtn;
  window.__lifeosClosePrioPopover = closePopover;
  anchorBtn.classList.add("is-open");
  anchorBtn.setAttribute("aria-expanded", "true");

  window.addEventListener("keydown", onKeyDown, true);
  document.addEventListener("pointerdown", onOutsidePointerDown, true);
  tasksPaneEl.addEventListener("scroll", closePopover, { passive: true });
  window.addEventListener("resize", closePopover, { passive: true });
  if (typeof app?.workspace?.on === "function") {
    leafChangeRef = app.workspace.on("active-leaf-change", () => {
      window.__lifeosClosePrioPopover?.();
    });
  }
};

const renderTaskList = (parentEl, items, { isCarryover = false } = {}) => {
  const listEl = parentEl.createEl("ul", { cls: "bento-task-list" });
  for (const item of items) {
    const isSaving = Boolean(item.__saving);
    const rowAttr = item.sphere ? { "data-sphere": item.sphere } : undefined;
    const row = listEl.createEl("li", { cls: "bento-task-row", attr: rowAttr });
    const cb = row.createEl("input", {
      cls: "task-list-item-checkbox bento-task-checkbox",
      attr: { type: "checkbox" }
    });
    if (isSaving) cb.disabled = true;
    cb.addEventListener("change", async () => {
      if (!window.__lifeos?.ops) {
        cb.checked = false;
        new Notice("LifeOS is initializing, try again in a second.");
        return;
      }
      if (item.__saving) return;
      item.__saving = true;
      cb.disabled = true;
      if (prioBtn) prioBtn.disabled = true;
      row.classList.add("is-completing");
      const sourceArr = isCarryover ? carryoverTasks : todayTasks;
      const removedIdx = sourceArr.indexOf(item);
      if (removedIdx !== -1) {
        sourceArr.splice(removedIdx, 1);
      }

      const bucket = item.sphere && liveSphereStats[item.sphere] ? item.sphere : "other";
      const countedSphere = Boolean(item.sphere && liveSphereStats[item.sphere]);
      const isP1 = isP1Task(item.rawText);
      const dailyP1Cap = PROGRESSION.dailyP1Cap || 3;
      const appliedWeight =
        typeof UTILS?.getEffectiveTaskWeight === "function"
          ? UTILS.getEffectiveTaskWeight(item.rawText, liveTodayP1Count)
          : isP1
            ? liveTodayP1Count < dailyP1Cap
              ? Number(PROGRESSION.weights?.P1) || 1.0
              : Number(PROGRESSION.weights?.P2) || 0.6
            : getTaskWeight(item.rawText);
      const decrementedOpen = !isCarryover && liveOpenCount > 0;

      liveAllCounts28[27] = (liveAllCounts28[27] || 0) + 1;
      liveAllDaySpheres28[27][bucket] = (liveAllDaySpheres28[27][bucket] || 0) + 1;
      if (appliedWeight > 0) {
        livePts28[27] = addPts(livePts28[27], appliedWeight);
        liveDaySpherePts28[27][bucket] = addPts(liveDaySpherePts28[27][bucket], appliedWeight);
      }
      if (isP1) {
        liveTodayP1Count += 1;
      }
      if (countedSphere) {
        liveSphereStats[item.sphere].recentPts = addPts(liveSphereStats[item.sphere].recentPts, appliedWeight);
        liveSphereStats[item.sphere].totalPts = addPts(liveSphereStats[item.sphere].totalPts, appliedWeight);
        liveSphereStats[item.sphere].recentCount += 1;
        liveSphereStats[item.sphere].totalCount += 1;
      }
      if (decrementedOpen) {
        liveOpenCount = Math.max(0, liveOpenCount - 1);
      }
      liveDoneCount += 1;
      updateTodayHeaderCounts();
      renderRhythmModule();

      try {
        await completeTask(item);
      } catch (err) {
        if (removedIdx !== -1 && !sourceArr.includes(item)) {
          sourceArr.push(item);
          sourceArr.sort(isCarryover ? compareCarryoverTasks : compareTodayTasks);
        }
        liveAllCounts28[27] = Math.max(0, (liveAllCounts28[27] || 0) - 1);
        liveAllDaySpheres28[27][bucket] = Math.max(0, (liveAllDaySpheres28[27][bucket] || 0) - 1);
        if (appliedWeight > 0) {
          livePts28[27] = addPts(livePts28[27], -appliedWeight);
          liveDaySpherePts28[27][bucket] = addPts(liveDaySpherePts28[27][bucket], -appliedWeight);
        }
        if (isP1) {
          liveTodayP1Count = Math.max(0, liveTodayP1Count - 1);
        }
        if (countedSphere) {
          liveSphereStats[item.sphere].recentPts = addPts(liveSphereStats[item.sphere].recentPts, -appliedWeight);
          liveSphereStats[item.sphere].totalPts = addPts(liveSphereStats[item.sphere].totalPts, -appliedWeight);
          liveSphereStats[item.sphere].recentCount = Math.max(0, liveSphereStats[item.sphere].recentCount - 1);
          liveSphereStats[item.sphere].totalCount = Math.max(0, liveSphereStats[item.sphere].totalCount - 1);
        }
        if (decrementedOpen) {
          liveOpenCount += 1;
        }
        liveDoneCount = Math.max(0, liveDoneCount - 1);
        updateTodayHeaderCounts();
        renderRhythmModule();
        cb.checked = false;
        cb.disabled = false;
        if (prioBtn) prioBtn.disabled = false;
        row.classList.remove("is-completing");
        if (!row.isConnected) renderTasksPane();
        console.error("LifeOS completeTask error:", err);
        new Notice(`Failed to complete task: ${err?.message || err}`, 3500);
      } finally {
        item.__saving = false;
      }
    });

    const prioBtn = item.priority
      ? row.createEl("button", {
          cls: "lo-badge bento-task-badge--prio bento-task-prio-btn",
          text: item.priority.label,
          attr: {
            type: "button",
            "data-prio": item.priority.slug,
            "aria-label": `${item.priority.fullLabel} · Click to change`,
            "data-tooltip-position": "top",
            "aria-haspopup": "menu",
            "aria-expanded": "false"
          }
        })
      : row.createEl("button", {
          cls: "bento-task-prio-btn is-empty",
          text: "·",
          attr: {
            type: "button",
            "aria-label": "Set priority",
            "data-tooltip-position": "top",
            "aria-haspopup": "menu",
            "aria-expanded": "false"
          }
        });
    if (isSaving) prioBtn.disabled = true;
    prioBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openPriorityPopover(prioBtn, item, { isCarryover });
    });

    const main = row.createDiv({ cls: "bento-task-main" });
    const textSpan = main.createSpan({ cls: "bento-task-text" });
    renderTaskTextTo(textSpan, item.rawText);
    const fullCleanText = textSpan.textContent.trim();
    textSpan.addEventListener("mouseenter", () => {
      if (textSpan.scrollHeight > textSpan.clientHeight + 1 && fullCleanText) {
        textSpan.setAttribute("aria-label", fullCleanText);
        textSpan.setAttribute("data-tooltip-position", "top");
      } else {
        textSpan.removeAttribute("aria-label");
      }
    });

    if (item.kind === "project" && item.projectTitle) {
      const projAttr = { "data-href": item.filePath, href: item.filePath };
      if (item.sphere) projAttr["data-sphere"] = item.sphere;
      const projBadge = main.createEl("a", {
        cls: "internal-link bento-task-badge bento-task-badge--project",
        text: item.projectTitle,
        attr: projAttr
      });
      projBadge.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        app.workspace.openLinkText(item.filePath, "00_Home.md", e.ctrlKey || e.metaKey);
      });
    }

    if (isCarryover) {
      main.createSpan({
        cls: "bento-task-badge bento-task-badge--age",
        text: formatAgeLabel(item.date)
      });

      const rowActions = row.createDiv({ cls: "bento-task-actions" });
      const moveBtn = rowActions.createEl("button", {
        cls: "bento-task-action bento-task-action--move",
        text: "→",
        attr: {
          type: "button",
          "aria-label": "Move to today",
          "data-tooltip-position": "top"
        }
      });
      const cancelBtn = rowActions.createEl("button", {
        cls: "bento-task-action bento-task-action--cancel",
        text: "×",
        attr: {
          type: "button",
          "aria-label": "Cancel task",
          "data-tooltip-position": "top"
        }
      });

      if (isSaving) {
        moveBtn.disabled = true;
        cancelBtn.disabled = true;
      }

      moveBtn.addEventListener("click", async (e) => {
        e.preventDefault();
        if (item.__saving) return;
        if (!window.__lifeos?.ops) {
          new Notice("LifeOS is initializing, try again in a second.");
          return;
        }
        item.__saving = true;
        moveBtn.disabled = true;
        cancelBtn.disabled = true;
        cb.disabled = true;
        prioBtn.disabled = true;
        try {
          await moveTaskToDate(item, getShiftedIso(0));
        } catch (err) {
          moveBtn.disabled = false;
          cancelBtn.disabled = false;
          cb.disabled = false;
          prioBtn.disabled = false;
          console.error("LifeOS moveTaskToDate error:", err);
          new Notice(`Failed to move task: ${err?.message || err}`, 3500);
        } finally {
          item.__saving = false;
        }
      });

      cancelBtn.addEventListener("click", async (e) => {
        e.preventDefault();
        if (item.__saving) return;
        if (!window.__lifeos?.ops) {
          new Notice("LifeOS is initializing, try again in a second.");
          return;
        }
        item.__saving = true;
        moveBtn.disabled = true;
        cancelBtn.disabled = true;
        cb.disabled = true;
        prioBtn.disabled = true;
        try {
          await cancelTask(item);
        } catch (err) {
          moveBtn.disabled = false;
          cancelBtn.disabled = false;
          cb.disabled = false;
          prioBtn.disabled = false;
          console.error("LifeOS cancelTask error:", err);
          new Notice(`Failed to cancel task: ${err?.message || err}`, 3500);
        } finally {
          item.__saving = false;
        }
      });
    } else {
      const fileBaseName = String(item.filePath || "").split("/").pop().replace(/\.md$/i, "");
      const rowActions = row.createDiv({ cls: "bento-task-actions bento-task-actions--hover" });
      const postponeBtn = rowActions.createEl("button", {
        cls: "bento-task-action bento-task-action--postpone",
        text: "+1d",
        attr: {
          type: "button",
          "aria-label": "Postpone to tomorrow",
          "data-tooltip-position": "top"
        }
      });
      const openBtn = rowActions.createEl("button", {
        cls: "bento-task-action bento-task-action--open",
        text: "↗",
        attr: {
          type: "button",
          "aria-label": `Open ${fileBaseName} in split`,
          "data-tooltip-position": "top"
        }
      });
      const cancelBtn = rowActions.createEl("button", {
        cls: "bento-task-action bento-task-action--cancel",
        text: "×",
        attr: {
          type: "button",
          "aria-label": "Cancel task",
          "data-tooltip-position": "top"
        }
      });

      if (isSaving) {
        postponeBtn.disabled = true;
        openBtn.disabled = true;
        cancelBtn.disabled = true;
      }

      postponeBtn.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (item.__saving) return;
        if (!window.__lifeos?.ops) {
          new Notice("LifeOS is initializing, try again in a second.");
          return;
        }
        item.__saving = true;
        postponeBtn.disabled = true;
        openBtn.disabled = true;
        cancelBtn.disabled = true;
        cb.disabled = true;
        prioBtn.disabled = true;

        const prevOpen = liveOpenCount;
        const removedIdx = todayTasks.indexOf(item);
        if (removedIdx !== -1) {
          todayTasks.splice(removedIdx, 1);
        }
        liveOpenCount = Math.max(0, liveOpenCount - 1);
        updateTodayHeaderCounts();
        renderTasksPane();

        try {
          await moveTaskToDate(item, getShiftedIso(1));
          new Notice("Task postponed to tomorrow", 2200);
        } catch (err) {
          item.__saving = false;
          if (removedIdx !== -1 && !todayTasks.includes(item)) {
            todayTasks.push(item);
            todayTasks.sort(compareTodayTasks);
          }
          liveOpenCount = prevOpen;
          updateTodayHeaderCounts();
          renderTasksPane();
          console.error("LifeOS moveTaskToDate error:", err);
          new Notice(`Failed to postpone to tomorrow: ${err?.message || err}`, 3500);
        } finally {
          item.__saving = false;
        }
      });

      openBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        app.workspace.openLinkText(item.filePath, "", "split");
      });

      cancelBtn.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (item.__saving) return;
        if (!window.__lifeos?.ops) {
          new Notice("LifeOS is initializing, try again in a second.");
          return;
        }
        item.__saving = true;
        postponeBtn.disabled = true;
        openBtn.disabled = true;
        cancelBtn.disabled = true;
        cb.disabled = true;
        prioBtn.disabled = true;

        const prevOpen = liveOpenCount;
        const removedIdx = todayTasks.indexOf(item);
        if (removedIdx !== -1) {
          todayTasks.splice(removedIdx, 1);
        }
        liveOpenCount = Math.max(0, liveOpenCount - 1);
        updateTodayHeaderCounts();
        renderTasksPane();

        try {
          await cancelTask(item);
          new Notice("Task canceled", 2200);
        } catch (err) {
          item.__saving = false;
          if (removedIdx !== -1 && !todayTasks.includes(item)) {
            todayTasks.push(item);
            todayTasks.sort(compareTodayTasks);
          }
          liveOpenCount = prevOpen;
          updateTodayHeaderCounts();
          renderTasksPane();
          console.error("LifeOS cancelTask error:", err);
          new Notice(`Failed to cancel task: ${err?.message || err}`, 3500);
        } finally {
          item.__saving = false;
        }
      });
    }
  }
};

const renderTasksPane = () => {
  const prevScroll = tasksPaneEl.scrollTop;
  tasksPaneEl.textContent = "";

  if (todayTasks.length > 0) {
    renderTaskList(tasksPaneEl, todayTasks, { isCarryover: false });
  } else if (!todayPage && liveDoneCount === 0) {
    tasksPaneEl.createDiv({
      cls: "lo-empty",
      text: 'Today\'s daily note is not created yet — click "+ Task" or press Alt+D.'
    });
  } else if (liveDoneCount === 0) {
    tasksPaneEl.createDiv({
      cls: "lo-empty",
      text: "No tasks for today"
    });
  } else {
    tasksPaneEl.createDiv({
      cls: "lo-empty lo-empty--done",
      text: "All tasks for today are done"
    });
  }

  if (carryoverTasks.length > 0) {
    const details = tasksPaneEl.createEl("details", { cls: "bento-carryover" });
    if (carryoverTasks.length <= 5) {
      details.setAttribute("open", "");
    }
    const summary = details.createEl("summary", { cls: "bento-carryover-summary" });
    summary.createSpan({ text: "Carryover from previous days" });
    summary.createSpan({ cls: "bento-carryover-count", text: String(carryoverTasks.length) });
    renderTaskList(details, carryoverTasks, { isCarryover: true });
  }

  tasksPaneEl.scrollTop = prevScroll;
};

const computeStackedSegments = (buckets, totalCount, totalH, baseLineY, gapPx = 0) => {
  const entries = [];
  if (totalCount <= 0 || totalH <= 0) return entries;
  for (const slug of DAY_SPHERE_KEYS) {
    const cnt = Number(buckets?.[slug]) || 0;
    if (cnt > 0) entries.push({ slug, cnt });
  }
  if (entries.length === 0) return [];

  if (gapPx > 0 && entries.length > 1) {
    const totalGap = (entries.length - 1) * gapPx;
    const availH = totalH - totalGap;
    if (availH >= entries.length * 2) {
      const gapped = [];
      let cum = 0;
      let prevEdge = 0;
      let cursorBottom = baseLineY;
      let allSafe = true;
      for (let idx = 0; idx < entries.length; idx++) {
        cum += entries[idx].cnt;
        const nextEdge = idx === entries.length - 1
          ? availH
          : Math.round((cum / totalCount) * availH * 2) / 2;
        const segH = nextEdge - prevEdge;
        if (segH < 2) {
          allSafe = false;
          break;
        }
        const yTop = cursorBottom - segH;
        gapped.push({ slug: entries[idx].slug, y: yTop, h: segH });
        cursorBottom = yTop - gapPx;
        prevEdge = nextEdge;
      }
      if (allSafe && gapped.length === entries.length) {
        return gapped;
      }
    }
  }

  const segs = [];
  let cum = 0;
  let prevY = baseLineY;
  for (const entry of entries) {
    cum += entry.cnt;
    const yBottom = prevY;
    const yTop = baseLineY - Math.round((cum / totalCount) * totalH);
    const segH = yBottom - yTop;
    if (segH > 0) {
      segs.push({ slug: entry.slug, y: yTop, h: segH });
      prevY = yTop;
    }
  }
  return segs;
};

const formatDayTooltip = (dateIso, dayPts, allCount, daySpherePts, allBuckets) => {
  const safePts = roundPts(dayPts || 0);
  if (allCount <= 0) return `${dateIso}: 0 pts`;
  if (safePts < 0.005) {
    const countParts = DAY_SPHERE_KEYS
      .map((slug, orderIdx) => ({
        slug,
        val: Number(allBuckets?.[slug]) || 0,
        orderIdx
      }))
      .filter((entry) => entry.val > 0)
      .sort((a, b) => b.val - a.val || a.orderIdx - b.orderIdx)
      .map((entry) => `${entry.slug === "other" ? "Other" : SPHERE_LABEL_MAP.get(entry.slug) || entry.slug} ${entry.val}`);
    const breakdown = countParts.length > 0 ? ` (${countParts.join(", ")})` : "";
    return `${dateIso}: 0 pts · ${allCount} unprioritized${breakdown}`;
  }
  const ptsParts = DAY_SPHERE_KEYS
    .map((slug, orderIdx) => ({
      slug,
      val: roundPts(daySpherePts?.[slug] || 0),
      orderIdx
    }))
    .filter((entry) => entry.val >= 0.005)
    .sort((a, b) => b.val - a.val || a.orderIdx - b.orderIdx)
    .map((entry) => `${entry.slug === "other" ? "Other" : SPHERE_LABEL_MAP.get(entry.slug) || entry.slug} ${formatPts(entry.val)}`);
  const breakdown = ptsParts.length > 0 ? ` (${ptsParts.join(", ")})` : "";
  const taskWord = Math.abs(Number(allCount) || 0) === 1 ? "task" : "tasks";
  return `${dateIso}: ${formatPts(safePts)} pts · ${allCount} ${taskWord}${breakdown}`;
};

renderRhythmModule = () => {
  rhythmEl.textContent = "";
  delete rhythmEl.dataset.hoverSphere;
  const metrics = deriveMetrics(livePts28, liveSphereStats);
  const svgNs = "http://www.w3.org/2000/svg";

  const ribbonWrap = rhythmEl.createDiv({ cls: "bento-ribbon-wrap" });

  const headEl = ribbonWrap.createDiv({ cls: "bento-rhythm-head" });
  const summaryEl = headEl.createDiv({ cls: "bento-rhythm-summary" });

  const metricsGroup = summaryEl.createDiv({ cls: "bento-metrics-group" });
  const tempoItem = metricsGroup.createDiv({
    cls: "bento-metric-item",
    attr: {
      "aria-label": `28d XP Rhythm (0–100) · target ${formatPts(DAILY_TARGET_PTS)} pts/day · soft decay`,
      "data-tooltip-position": "top"
    }
  });
  tempoItem.createSpan({ cls: "bento-metric-label", text: "Rhythm" });
  const metricVal = tempoItem.createSpan({ cls: "bento-metric-val" });
  metricVal.createSpan({ cls: "bento-metric-score", text: String(metrics.impulse) });
  metricVal.createSpan({ cls: "bento-metric-max", text: "/100" });

  summaryEl.createSpan({
    cls: "bento-rhythm-sep",
    attr: { "aria-hidden": "true" }
  });

  const moodPill = summaryEl.createDiv({
    cls: "bento-mood-pill",
    attr: {
      "data-mood": metrics.moodInfo.mood,
      "aria-label": "Today's XP: <1 Void · 1–2.99 In Flow · 3+ Peak",
      "data-tooltip-position": "top"
    }
  });
  moodPill.createSpan({ cls: "bento-mood-dot" });
  moodPill.createSpan({ cls: "bento-mood-label", text: metrics.moodInfo.label });
  moodPill.createSpan({ cls: "bento-mood-pts", text: `· ${metrics.moodInfo.ptsText}` });

  const winSwitch = headEl.createDiv({
    cls: "bento-win-switch",
    attr: { role: "group", "aria-label": "Activity ribbon window" }
  });
  for (const winDays of [14, 28]) {
    const isActive = rhythmWindow === winDays;
    const winBtn = winSwitch.createEl("button", {
      cls: isActive ? "bento-win-btn is-active" : "bento-win-btn",
      text: `${winDays}d`,
      attr: {
        type: "button",
        "data-win": String(winDays),
        "aria-pressed": isActive ? "true" : "false"
      }
    });
    winBtn.addEventListener("click", (e) => {
      if (rhythmWindow === winDays) return;
      const isKeyboardActivation = e.detail === 0;
      rhythmWindow = writeRhythmWindow(winDays);
      renderRhythmModule();
      if (isKeyboardActivation) {
        const nextBtn = rhythmEl.querySelector(`.bento-win-btn[data-win="${winDays}"]`);
        if (nextBtn instanceof HTMLElement) nextBtn.focus({ preventScroll: true });
      }
    });
  }

  const shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const formatShortDate = (iso) => {
    const parts = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!parts) return String(iso || "");
    const mon = shortMonths[Number(parts[2]) - 1] || parts[2];
    return `${parts[3]} ${mon}`;
  };

  if (!isHoverPopover && window.__lifeosRibbonObserver) {
    try {
      window.__lifeosRibbonObserver.disconnect();
    } catch {}
    window.__lifeosRibbonObserver = null;
  }
  if (rhythmEl.__ribbonObserver) {
    try {
      rhythmEl.__ribbonObserver.disconnect();
    } catch {}
    rhythmEl.__ribbonObserver = null;
  }

  const ribbonGradUid = Math.random().toString(36).slice(2, 8);
  const slotGradId = `bento-ribbon-slot-grad-${ribbonGradUid}`;
  const todayGradId = `bento-ribbon-today-grad-${ribbonGradUid}`;

  const ribbonStage = ribbonWrap.createDiv({ cls: "bento-ribbon-stage" });
  const ribbonSvg = document.createElementNS(svgNs, "svg");
  ribbonSvg.setAttribute("class", "bento-ribbon-svg");
  ribbonSvg.setAttribute("aria-hidden", "true");
  ribbonStage.appendChild(ribbonSvg);

  const ribbonTooltip = ribbonStage.createDiv({ cls: "rhythm-tooltip" });
  ribbonTooltip.hidden = true;

  const hideRibbonTooltip = () => {
    ribbonTooltip.hidden = true;
  };
  ribbonStage.addEventListener("mouseleave", hideRibbonTooltip);

  const startOffset = 28 - rhythmWindow;
  const slicePts = livePts28.slice(startOffset);
  const sliceAllCounts = liveAllCounts28.slice(startOffset);
  const sliceSpherePts = liveDaySpherePts28.slice(startOffset);
  const sliceAllSpheres = liveAllDaySpheres28.slice(startOffset);
  const sliceDates = window28Dates.slice(startOffset);
  const nBars = slicePts.length;
  const maxPts = Math.max(DAILY_TARGET_PTS * 1.5, ...slicePts);

  const drawRibbonSvg = (wPx, hPx) => {
    const W = Math.max(160, Math.round(wPx || 420));
    const H = Math.max(46, Math.round(hPx || 84));
    ribbonSvg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    while (ribbonSvg.firstChild) {
      ribbonSvg.removeChild(ribbonSvg.firstChild);
    }

    const defs = document.createElementNS(svgNs, "defs");
    const makeGrad = (id, stops) => {
      const grad = document.createElementNS(svgNs, "linearGradient");
      grad.setAttribute("id", id);
      grad.setAttribute("x1", "0");
      grad.setAttribute("y1", "0");
      grad.setAttribute("x2", "0");
      grad.setAttribute("y2", "1");
      for (const s of stops) {
        const stop = document.createElementNS(svgNs, "stop");
        stop.setAttribute("offset", s.offset);
        stop.setAttribute("stop-color", s.color);
        stop.setAttribute("stop-opacity", s.opacity);
        grad.appendChild(stop);
      }
      return grad;
    };
    defs.appendChild(
      makeGrad(slotGradId, [
        { offset: "0%", color: "var(--text-faint)", opacity: "0.032" },
        { offset: "100%", color: "var(--text-faint)", opacity: "0.008" }
      ])
    );
    defs.appendChild(
      makeGrad(todayGradId, [
        { offset: "0%", color: "var(--sphere-tech)", opacity: "0.08" },
        { offset: "100%", color: "var(--sphere-tech)", opacity: "0.015" }
      ])
    );
    for (const slug of DAY_SPHERE_KEYS) {
      const segGradId = `bento-seg-grad-${ribbonGradUid}-${slug}`;
      if (slug === "other") {
        defs.appendChild(
          makeGrad(segGradId, [
            { offset: "0%", color: "var(--lifeos-quote)", opacity: "0.76" },
            { offset: "100%", color: "var(--lifeos-quote)", opacity: "0.40" }
          ])
        );
      } else {
        defs.appendChild(
          makeGrad(segGradId, [
            { offset: "0%", color: `var(--sphere-${slug}-hi)`, opacity: "0.94" },
            { offset: "100%", color: `var(--sphere-${slug})`, opacity: "0.58" }
          ])
        );
      }
    }
    ribbonSvg.appendChild(defs);

    const targetLabelText = formatPts(DAILY_TARGET_PTS);
    const axisW = targetLabelText.length <= 2 ? 16 : targetLabelText.length === 3 ? 22 : 27;
    ribbonWrap.style.setProperty("--ribbon-axis-w", `${axisW}px`);
    const padRight = 0.5;
    const plotX = axisW;
    const plotW = Math.max(80, W - plotX - padRight);
    const slotTop = 1;
    const slotH = Math.max(20, H - 2);
    const baseLineY = slotTop + slotH;
    const maxBarH = Math.max(12, slotH - 4);
    const gap = nBars === 28 ? 4 : 9;
    const barW = Math.max(3, (plotW - gap * (nBars - 1)) / nBars);

    const targetY = Math.round(baseLineY - (DAILY_TARGET_PTS / maxPts) * maxBarH) + 0.5;
    const targetLine = document.createElementNS(svgNs, "line");
    targetLine.setAttribute("class", "bento-ribbon-target-line");
    targetLine.setAttribute("x1", String(plotX));
    targetLine.setAttribute("x2", String(W - padRight));
    targetLine.setAttribute("y1", String(targetY));
    targetLine.setAttribute("y2", String(targetY));
    ribbonSvg.appendChild(targetLine);

    const targetLabel = document.createElementNS(svgNs, "text");
    targetLabel.setAttribute("class", "bento-ribbon-target-label");
    targetLabel.setAttribute("x", String(axisW - 5));
    targetLabel.setAttribute("y", String(targetY));
    targetLabel.setAttribute("text-anchor", "end");
    targetLabel.setAttribute("dominant-baseline", "central");
    targetLabel.setAttribute("aria-hidden", "true");
    targetLabel.textContent = targetLabelText;
    ribbonSvg.appendChild(targetLabel);

    const baseLine = document.createElementNS(svgNs, "line");
    baseLine.setAttribute("class", "bento-ribbon-baseline");
    baseLine.setAttribute("x1", String(plotX));
    baseLine.setAttribute("x2", String(W - padRight));
    baseLine.setAttribute("y1", String(baseLineY + 0.5));
    baseLine.setAttribute("y2", String(baseLineY + 0.5));
    ribbonSvg.appendChild(baseLine);

    for (let i = 0; i < nBars; i++) {
      const dayPts = roundPts(slicePts[i] || 0);
      const allCount = sliceAllCounts[i] || 0;
      const dateIso = sliceDates[i];
      const isToday = i === nBars - 1;
      const x = plotX + i * (barW + gap);

      const colGroup = document.createElementNS(svgNs, "g");
      colGroup.setAttribute("class", "bento-ribbon-col");

      const slot = document.createElementNS(svgNs, "rect");
      slot.setAttribute("class", isToday ? "bento-ribbon-slot is-today-slot" : "bento-ribbon-slot");
      slot.setAttribute("x", x.toFixed(2));
      slot.setAttribute("y", String(slotTop));
      slot.setAttribute("width", barW.toFixed(2));
      slot.setAttribute("height", String(slotH));
      slot.setAttribute("rx", "4");
      slot.setAttribute("fill", isToday ? `url(#${todayGradId})` : `url(#${slotGradId})`);
      colGroup.appendChild(slot);

      let y = baseLineY - 2.5;
      if (dayPts >= 0.25) {
        const totalH = Math.max(6, Math.round((dayPts / maxPts) * maxBarH));
        y = baseLineY - totalH;
        const clipRx = Math.min(nBars === 28 ? 2.5 : 4, barW / 2, totalH / 2);
        const clipId = `bento-bar-clip-${ribbonGradUid}-${i}`;
        const clipPath = document.createElementNS(svgNs, "clipPath");
        clipPath.setAttribute("id", clipId);
        const clipRect = document.createElementNS(svgNs, "rect");
        clipRect.setAttribute("x", x.toFixed(2));
        clipRect.setAttribute("y", String(y));
        clipRect.setAttribute("width", barW.toFixed(2));
        clipRect.setAttribute("height", String(totalH));
        clipRect.setAttribute("rx", clipRx.toFixed(2));
        clipPath.appendChild(clipRect);
        defs.appendChild(clipPath);

        const stackGroup = document.createElementNS(svgNs, "g");
        stackGroup.setAttribute("clip-path", `url(#${clipId})`);
        const segs = computeStackedSegments(sliceSpherePts[i], dayPts, totalH, baseLineY, 1.5);
        for (const seg of segs) {
          const segEl = document.createElementNS(svgNs, "rect");
          segEl.setAttribute("class", "bento-ribbon-seg");
          if (seg.slug !== "other") {
            segEl.setAttribute("data-sphere", seg.slug);
          }
          segEl.setAttribute("x", x.toFixed(2));
          segEl.setAttribute("y", String(seg.y));
          segEl.setAttribute("width", barW.toFixed(2));
          segEl.setAttribute("height", String(seg.h));
          segEl.setAttribute("fill", `url(#bento-seg-grad-${ribbonGradUid}-${seg.slug})`);
          stackGroup.appendChild(segEl);

          if (seg.h >= 3) {
            const specEl = document.createElementNS(svgNs, "rect");
            specEl.setAttribute("class", "bento-ribbon-spec");
            if (seg.slug !== "other") {
              specEl.setAttribute("data-sphere", seg.slug);
            }
            specEl.setAttribute("x", x.toFixed(2));
            specEl.setAttribute("y", String(seg.y));
            specEl.setAttribute("width", barW.toFixed(2));
            specEl.setAttribute("height", "1");
            stackGroup.appendChild(specEl);
          }
        }
        colGroup.appendChild(stackGroup);
      } else if (allCount > 0) {
        const capH = 4;
        y = baseLineY - capH;
        const clipRx = Math.min(2, barW / 2);
        const clipId = `bento-bar-clip-${ribbonGradUid}-${i}`;
        const clipPath = document.createElementNS(svgNs, "clipPath");
        clipPath.setAttribute("id", clipId);
        const clipRect = document.createElementNS(svgNs, "rect");
        clipRect.setAttribute("x", x.toFixed(2));
        clipRect.setAttribute("y", String(y));
        clipRect.setAttribute("width", barW.toFixed(2));
        clipRect.setAttribute("height", String(capH));
        clipRect.setAttribute("rx", clipRx.toFixed(2));
        clipPath.appendChild(clipRect);
        defs.appendChild(clipPath);

        const stackGroup = document.createElementNS(svgNs, "g");
        stackGroup.setAttribute("clip-path", `url(#${clipId})`);
        const segs = computeStackedSegments(
          dayPts > 0 ? sliceSpherePts[i] : sliceAllSpheres[i],
          dayPts > 0 ? dayPts : allCount,
          capH,
          baseLineY
        );
        for (const seg of segs) {
          const segEl = document.createElementNS(svgNs, "rect");
          segEl.setAttribute("class", "bento-ribbon-seg is-routine-only");
          if (seg.slug !== "other") {
            segEl.setAttribute("data-sphere", seg.slug);
          }
          segEl.setAttribute("x", x.toFixed(2));
          segEl.setAttribute("y", String(seg.y));
          segEl.setAttribute("width", barW.toFixed(2));
          segEl.setAttribute("height", String(seg.h));
          segEl.setAttribute("fill", `url(#bento-seg-grad-${ribbonGradUid}-${seg.slug})`);
          stackGroup.appendChild(segEl);
        }
        colGroup.appendChild(stackGroup);
      } else {
        const bar = document.createElementNS(svgNs, "rect");
        bar.setAttribute("class", `bento-ribbon-bar is-zero${isToday ? " is-today" : ""}`);
        bar.setAttribute("x", x.toFixed(2));
        bar.setAttribute("y", String(y));
        bar.setAttribute("width", barW.toFixed(2));
        bar.setAttribute("height", "2.5");
        bar.setAttribute("rx", "1.25");
        colGroup.appendChild(bar);
      }

      if (isToday) {
        const tick = document.createElementNS(svgNs, "rect");
        tick.setAttribute("class", "bento-ribbon-today-tick");
        tick.setAttribute("x", x.toFixed(2));
        tick.setAttribute("y", String(baseLineY - 0.5));
        tick.setAttribute("width", barW.toFixed(2));
        tick.setAttribute("height", "2");
        tick.setAttribute("rx", "1");
        colGroup.appendChild(tick);
      }

      const tipLabel = formatDayTooltip(dateIso, dayPts, allCount, sliceSpherePts[i], sliceAllSpheres[i]);
      const tipTop = Math.round(y - 6);
      const tipCenterX = x + barW / 2;
      colGroup.addEventListener("mouseenter", () => {
        ribbonTooltip.textContent = tipLabel;
        ribbonTooltip.classList.remove("is-below");
        ribbonTooltip.style.left = "0px";
        ribbonTooltip.style.top = "0px";
        ribbonTooltip.hidden = false;
        const stageW = ribbonStage.clientWidth || W;
        const stageH = ribbonStage.clientHeight || H;
        const tipW = ribbonTooltip.offsetWidth || 120;
        const tipH = ribbonTooltip.offsetHeight || 24;
        const halfW = tipW / 2;
        const clampedX =
          tipW >= stageW - 4
            ? stageW / 2
            : Math.max(halfW + 2, Math.min(stageW - halfW - 2, tipCenterX));
        ribbonTooltip.style.left = `${Math.round(clampedX)}px`;
        if (tipTop < tipH + 4) {
          ribbonTooltip.classList.add("is-below");
          const belowTop = Math.min(Math.max(4, Math.round(y + 6)), Math.max(4, stageH - tipH - 2));
          ribbonTooltip.style.top = `${belowTop}px`;
        } else {
          ribbonTooltip.style.top = `${tipTop}px`;
        }
      });
      colGroup.addEventListener("mouseleave", hideRibbonTooltip);

      ribbonSvg.appendChild(colGroup);
    }
  };

  drawRibbonSvg(ribbonStage.clientWidth, ribbonStage.clientHeight);
  if (typeof ResizeObserver === "function") {
    let lastW = 0;
    let lastH = 0;
    const ro = new ResizeObserver((entries) => {
      if (!ribbonStage.isConnected) {
        ro.disconnect();
        if (!isHoverPopover && window.__lifeosRibbonObserver === ro) {
          window.__lifeosRibbonObserver = null;
        }
        return;
      }
      for (const entry of entries) {
        const w = Math.round(entry.contentRect.width);
        const h = Math.round(entry.contentRect.height);
        if (w > 0 && h > 0 && (w !== lastW || h !== lastH)) {
          lastW = w;
          lastH = h;
          drawRibbonSvg(w, h);
        }
      }
    });
    ro.observe(ribbonStage);
    rhythmEl.__ribbonObserver = ro;
    if (!isHoverPopover) {
      window.__lifeosRibbonObserver = ro;
    }
  }

  const datesRow = ribbonWrap.createDiv({ cls: "bento-ribbon-dates" });
  datesRow.createSpan({ text: formatShortDate(sliceDates[0]) });
  datesRow.createSpan({ text: formatShortDate(sliceDates[Math.floor((nBars - 1) / 2)]) });
  datesRow.createSpan({ cls: "is-today-label", text: "Today" });

  const ringsGrid = rhythmEl.createDiv({ cls: "bento-rings-grid" });
  const ringGradUid = Math.random().toString(36).slice(2, 8);
  const circumference = 2 * Math.PI * 17.5;

  for (const ring of metrics.rings) {
    const btn = ringsGrid.createEl("button", {
      cls: "bento-ring-btn",
      attr: {
        type: "button",
        "data-sphere": ring.slug,
        "aria-label": ring.tooltip,
        "data-tooltip-position": "top"
      }
    });

    const ringSvg = document.createElementNS(svgNs, "svg");
    ringSvg.setAttribute("class", "bento-ring-svg");
    ringSvg.setAttribute("viewBox", "0 0 46 46");
    ringSvg.setAttribute("width", "46");
    ringSvg.setAttribute("height", "46");
    ringSvg.setAttribute("aria-hidden", "true");

    const ringDefs = document.createElementNS(svgNs, "defs");
    const glowGradId = `bento-ring-glow-${ringGradUid}-${ring.slug}`;
    const arcGradId = `bento-ring-arc-${ringGradUid}-${ring.slug}`;

    const glowGrad = document.createElementNS(svgNs, "radialGradient");
    glowGrad.setAttribute("id", glowGradId);
    glowGrad.setAttribute("cx", "50%");
    glowGrad.setAttribute("cy", "50%");
    glowGrad.setAttribute("r", "50%");
    const glowStop0 = document.createElementNS(svgNs, "stop");
    glowStop0.setAttribute("offset", "0%");
    glowStop0.setAttribute("stop-color", `var(--sphere-${ring.slug})`);
    glowStop0.setAttribute("stop-opacity", ring.isZero || ring.isDormant ? "0.04" : "0.14");
    const glowStop1 = document.createElementNS(svgNs, "stop");
    glowStop1.setAttribute("offset", "100%");
    glowStop1.setAttribute("stop-color", `var(--sphere-${ring.slug})`);
    glowStop1.setAttribute("stop-opacity", "0");
    glowGrad.appendChild(glowStop0);
    glowGrad.appendChild(glowStop1);
    ringDefs.appendChild(glowGrad);

    const arcGrad = document.createElementNS(svgNs, "linearGradient");
    arcGrad.setAttribute("id", arcGradId);
    arcGrad.setAttribute("x1", "0%");
    arcGrad.setAttribute("y1", "0%");
    arcGrad.setAttribute("x2", "100%");
    arcGrad.setAttribute("y2", "100%");
    const arcStop0 = document.createElementNS(svgNs, "stop");
    arcStop0.setAttribute("offset", "0%");
    arcStop0.setAttribute("stop-color", `var(--sphere-${ring.slug}-hi)`);
    arcStop0.setAttribute("stop-opacity", "1");
    const arcStop1 = document.createElementNS(svgNs, "stop");
    arcStop1.setAttribute("offset", "100%");
    arcStop1.setAttribute("stop-color", `var(--sphere-${ring.slug})`);
    arcStop1.setAttribute("stop-opacity", "1");
    arcGrad.appendChild(arcStop0);
    arcGrad.appendChild(arcStop1);
    ringDefs.appendChild(arcGrad);
    ringSvg.appendChild(ringDefs);

    const glowDisc = document.createElementNS(svgNs, "circle");
    glowDisc.setAttribute("class", "bento-ring-glow");
    glowDisc.setAttribute("cx", "23");
    glowDisc.setAttribute("cy", "23");
    glowDisc.setAttribute("r", "15.5");
    glowDisc.setAttribute("fill", `url(#${glowGradId})`);
    ringSvg.appendChild(glowDisc);

    const halo = document.createElementNS(svgNs, "circle");
    halo.setAttribute("class", "bento-ring-halo");
    halo.setAttribute("cx", "23");
    halo.setAttribute("cy", "23");
    halo.setAttribute("r", "20.2");
    ringSvg.appendChild(halo);

    const track = document.createElementNS(svgNs, "circle");
    track.setAttribute("class", "bento-ring-track");
    track.setAttribute("cx", "23");
    track.setAttribute("cy", "23");
    track.setAttribute("r", "17.5");
    ringSvg.appendChild(track);

    const arc = document.createElementNS(svgNs, "circle");
    arc.setAttribute("class", ring.isZero ? "bento-ring-arc is-zero" : "bento-ring-arc");
    arc.setAttribute("cx", "23");
    arc.setAttribute("cy", "23");
    arc.setAttribute("r", "17.5");
    arc.setAttribute("transform", "rotate(-90 23 23)");
    arc.setAttribute("stroke", `url(#${arcGradId})`);
    arc.setAttribute("stroke-dasharray", circumference.toFixed(2));
    arc.setAttribute("stroke-dashoffset", (circumference * (1 - ring.fillRatio)).toFixed(2));
    ringSvg.appendChild(arc);

    if (ring.isNeverActive) {
      const dot = document.createElementNS(svgNs, "circle");
      dot.setAttribute("class", "bento-ring-dot");
      dot.setAttribute("cx", "23");
      dot.setAttribute("cy", "23");
      dot.setAttribute("r", "2.6");
      ringSvg.appendChild(dot);
    } else {
      const num = document.createElementNS(svgNs, "text");
      num.setAttribute("class", ring.isDormant ? "bento-ring-num is-muted" : "bento-ring-num");
      num.setAttribute("x", "23");
      num.setAttribute("y", "23.5");
      num.setAttribute("text-anchor", "middle");
      num.setAttribute("dominant-baseline", "central");
      num.textContent = ring.isDormant ? "0" : (ring.ringText || formatRingValue(ring.recentPts) || "<0.1");
      ringSvg.appendChild(num);
    }

    btn.appendChild(ringSvg);
    btn.createSpan({ cls: "bento-ring-label", text: ring.label });
    btn.createSpan({ cls: "bento-ring-lv", text: `Lv.${ring.lv}` });

    const setHoverSphere = () => {
      rhythmEl.dataset.hoverSphere = ring.slug;
    };
    const clearHoverSphere = () => {
      if (rhythmEl.dataset.hoverSphere === ring.slug) {
        delete rhythmEl.dataset.hoverSphere;
      }
    };
    btn.addEventListener("pointerenter", setHoverSphere);
    btn.addEventListener("focusin", setHoverSphere);
    btn.addEventListener("pointerleave", clearHoverSphere);
    btn.addEventListener("focusout", clearHoverSphere);

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      app.workspace.openLinkText(ring.target, "00_Home.md", e.ctrlKey || e.metaKey);
    });
  }
};

const syncCardHeaderMeta = () => {
  const homeRoot = dv.container.closest(".markdown-preview-view.home-bento");
  if (!homeRoot) return false;

  const ensureTitleCapsule = (calloutName, stats, { action = null } = {}) => {
    const titleEl = homeRoot.querySelector(`.callout[data-callout="${calloutName}"] > .callout-title`);
    if (!titleEl) return null;
    const legacyMeta = titleEl.querySelector(".bento-title-meta");
    if (legacyMeta) legacyMeta.remove();
    const legacyAction = titleEl.querySelector(":scope > .bento-title-action");
    if (legacyAction) legacyAction.remove();

    let rightWrap = titleEl.querySelector(".bento-title-right");
    if (!rightWrap) {
      rightWrap = document.createElement("div");
      rightWrap.className = "bento-title-right";
      titleEl.appendChild(rightWrap);
    }
    rightWrap.textContent = "";

    const capsule = document.createElement("div");
    capsule.className = "bento-title-capsule";
    const valRefs = [];
    for (const st of stats) {
      const statEl = document.createElement("span");
      statEl.className = "bento-title-stat";
      const lblEl = document.createElement("span");
      lblEl.className = "bento-title-stat-label";
      lblEl.textContent = st.label;
      const valEl = document.createElement("span");
      valEl.className = "bento-title-stat-val";
      valEl.textContent = String(st.value);
      statEl.appendChild(lblEl);
      statEl.appendChild(valEl);
      capsule.appendChild(statEl);
      valRefs.push(valEl);
    }
    rightWrap.appendChild(capsule);

    if (action) {
      const actionEl = document.createElement("button");
      actionEl.type = "button";
      actionEl.className = "bento-title-action";
      if (action.href) {
        actionEl.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          app.workspace.openLinkText(action.href, "00_Home.md", e.ctrlKey || e.metaKey);
        });
      } else {
        actionEl.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          action.onClick();
        });
      }
      const svgNs = "http://www.w3.org/2000/svg";
      const arrowSvg = document.createElementNS(svgNs, "svg");
      arrowSvg.setAttribute("width", "13");
      arrowSvg.setAttribute("height", "13");
      arrowSvg.setAttribute("viewBox", "0 0 24 24");
      arrowSvg.setAttribute("fill", "none");
      arrowSvg.setAttribute("stroke", "currentColor");
      arrowSvg.setAttribute("stroke-width", "2");
      arrowSvg.setAttribute("stroke-linecap", "round");
      arrowSvg.setAttribute("stroke-linejoin", "round");
      arrowSvg.setAttribute("aria-hidden", "true");
      const arrowHead = document.createElementNS(svgNs, "path");
      arrowHead.setAttribute("d", "M7 7h10v10");
      const arrowShaft = document.createElementNS(svgNs, "path");
      arrowShaft.setAttribute("d", "M7 17 17 7");
      arrowSvg.appendChild(arrowHead);
      arrowSvg.appendChild(arrowShaft);
      actionEl.appendChild(arrowSvg);
      actionEl.setAttribute("aria-label", action.label);
      actionEl.setAttribute("data-tooltip-position", "top");
      rightWrap.appendChild(actionEl);
    }
    return valRefs;
  };

  const todayVals = ensureTitleCapsule(
    "bento-today",
    [
      { label: "Open", value: liveOpenCount },
      { label: "Done", value: liveDoneCount }
    ],
    {
      action: {
        label: "Open today's daily note (Alt+D)",
        onClick: () => app.commands.executeCommandById("daily-notes")
      }
    }
  );
  if (todayVals) {
    todayOpenValRef = todayVals[0] || null;
    todayDoneValRef = todayVals[1] || null;
  }

  const projectsVals = ensureTitleCapsule(
    "bento-projects",
    [
      { label: "Active", value: activeProjectsCount },
      { label: "Done", value: doneProjectsCount }
    ],
    {
      action: {
        label: "Open Projects Kanban",
        href: "98_Bases/Projects.base#Kanban"
      }
    }
  );
  const resourcesVals = ensureTitleCapsule(
    "bento-resources",
    [{ label: "Total", value: inboxResourcesCount }],
    {
      action: {
        label: "Open all resources",
        href: "98_Bases/Resources.base#Board"
      }
    }
  );

  return Boolean(todayVals && projectsVals && resourcesVals);
};

if (!syncCardHeaderMeta()) {
  requestAnimationFrame(() => {
    if (syncCardHeaderMeta()) return;
    for (const delay of [80, 220, 480]) {
      setTimeout(() => {
        if (rootEl.isConnected) syncCardHeaderMeta();
      }, delay);
    }
  });
}

renderTasksPane();
renderRhythmModule();
