<%*
const COMMAND_ID = "lifeos:new-task";

if (typeof window.__lifeosModals?.destroy === "function") {
  try {
    window.__lifeosModals.destroy();
  } catch {}
}

const LIFEOS_SCHEMA = {
  spheres: [
    {
      key: "Tech",
      slug: "tech",
      label: "Tech",
      target: "01_Areas/Tech",
      link: "[[01_Areas/Tech|Tech]]",
      cover: "[[99_Meta/Covers/area-tech.webp]]"
    },
    {
      key: "Career",
      slug: "career",
      label: "Career",
      target: "01_Areas/Career",
      link: "[[01_Areas/Career|Career]]",
      cover: "[[99_Meta/Covers/area-career.webp]]"
    },
    {
      key: "Health",
      slug: "health",
      label: "Health",
      target: "01_Areas/Health",
      link: "[[01_Areas/Health|Health]]",
      cover: "[[99_Meta/Covers/area-health.webp]]"
    },
    {
      key: "Hobby",
      slug: "hobby",
      label: "Hobby",
      target: "01_Areas/Hobby",
      link: "[[01_Areas/Hobby|Hobby]]",
      cover: "[[99_Meta/Covers/area-hobby.webp]]"
    },
    {
      key: "Life",
      slug: "life",
      label: "Life",
      target: "01_Areas/Life",
      link: "[[01_Areas/Life|Life]]",
      cover: "[[99_Meta/Covers/area-life.webp]]"
    }
  ],
  projectStatuses: [
    { value: "Active", slug: "active", label: "Active" },
    { value: "Backlog", slug: "backlog", label: "Backlog" },
    { value: "Paused", slug: "paused", label: "Paused" },
    { value: "Done", slug: "done", label: "Done" },
    { value: "Archived", slug: "archived", label: "Archived" }
  ],
  projectStarterStatuses: [
    { value: "Active", slug: "active", label: "Active" },
    { value: "Backlog", slug: "backlog", label: "Backlog" },
    { value: "Paused", slug: "paused", label: "Paused" }
  ],
  priorities: [
    { value: "Critical", slug: "critical", label: "P1", fullLabel: "Critical" },
    { value: "High", slug: "high", label: "P2", fullLabel: "High" },
    { value: "Medium", slug: "medium", label: "P3", fullLabel: "Medium" },
    { value: "Low", slug: "low", label: "P4", fullLabel: "Low" }
  ],
  projectPriorities: [
    { value: "Critical", slug: "critical", label: "P1", fullLabel: "Critical" },
    { value: "High", slug: "high", label: "P2", fullLabel: "High" },
    { value: "Medium", slug: "medium", label: "P3", fullLabel: "Medium" }
  ],
  resourceStatuses: [
    { value: "Inbox", slug: "inbox", label: "Inbox" },
    { value: "Reading", slug: "reading", label: "Reading" },
    { value: "Processed", slug: "processed", label: "Processed" }
  ],
  progression: {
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
    tiers: [
      { id: "base", minLv: 1, maxLv: 24, label: "I · Base" },
      { id: "ascent", minLv: 25, maxLv: 49, label: "II · Ascent" },
      { id: "vanguard", minLv: 50, maxLv: 74, label: "III · Vanguard" },
      { id: "citadel", minLv: 75, maxLv: 99, label: "IV · Citadel" },
      { id: "apex", minLv: 100, maxLv: 100, label: "V · Apex" }
    ]
  }
};
window.LIFEOS_SCHEMA = LIFEOS_SCHEMA;

const LIFEOS_SPHERE_ALIAS_MAP = new Map([
  ["tech", "tech"],
  ["career", "career"],
  ["health", "health"],
  ["hobby", "hobby"],
  ["life", "life"]
]);

const extractAreaCandidates = (item) => {
  if (item == null) return [];
  if (typeof item === "object") {
    const out = [];
    if (typeof item.path === "string" && item.path.trim()) out.push(item.path.trim());
    if (typeof item.display === "string" && item.display.trim()) out.push(item.display.trim());
    if (out.length === 0) {
      const str = String(item);
      if (str && str !== "[object Object]" && str.trim()) out.push(str.trim());
    }
    return out;
  }
  const str = String(item).trim();
  return str ? [str] : [];
};

const matchSphereAliasStrict = (raw) => {
  const text = String(raw || "").trim().toLowerCase();
  if (!text) return "";
  const direct = LIFEOS_SPHERE_ALIAS_MAP.get(text);
  if (direct) return direct;

  const parts = [];
  const linkRe = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
  let lm;
  while ((lm = linkRe.exec(text)) !== null) {
    if (lm[1]) parts.push(lm[1]);
    if (lm[2]) parts.push(lm[2]);
  }
  if (parts.length === 0) {
    parts.push(text.replace(/^["'\[\]]+|["'\[\]]+$/g, ""));
  }

  for (const part of parts) {
    const norm = String(part || "")
      .trim()
      .replace(/#.*$/, "")
      .replace(/\.md$/i, "")
      .trim();
    if (!norm) continue;
    const exact = LIFEOS_SPHERE_ALIAS_MAP.get(norm);
    if (exact) return exact;
    const tail = norm.split("/").pop()?.trim() || "";
    if (tail) {
      const tailMatch = LIFEOS_SPHERE_ALIAS_MAP.get(tail);
      if (tailMatch) return tailMatch;
    }
    const words = norm.split(/[^\p{L}0-9]+/u).filter(Boolean);
    for (const w of words) {
      const wordMatch = LIFEOS_SPHERE_ALIAS_MAP.get(w);
      if (wordMatch) return wordMatch;
    }
  }
  return "";
};

const resolveSphereFromAreaAndClasses = (areaVal, cssclasses) => {
  const areaItems = Array.isArray(areaVal) ? areaVal : areaVal != null ? [areaVal] : [];
  for (const item of areaItems) {
    for (const cand of extractAreaCandidates(item)) {
      const matched = matchSphereAliasStrict(cand);
      if (matched) return matched;
    }
  }
  const classes = Array.isArray(cssclasses)
    ? cssclasses
    : typeof cssclasses === "string"
      ? [cssclasses]
      : [];
  for (const c of classes) {
    const m = String(c || "").match(/^(?:sphere|area)-(tech|career|health|hobby|life)$/i);
    if (m) return m[1].toLowerCase();
  }
  return "";
};

LIFEOS_SCHEMA.sphereAliasMap = LIFEOS_SPHERE_ALIAS_MAP;
LIFEOS_SCHEMA.resolveSphere = resolveSphereFromAreaAndClasses;

const isDailyNoteBodyReady = (body) => {
  const text = String(body || "");
  return Boolean(text.trim()) && /^##\s+Tasks\s*$/m.test(text) && !text.includes("<%");
};

const formatLocalIsoDate = (d) => {
  const yyyy = String(d.getFullYear());
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

const getShiftedIsoDate = (offsetDays = 0) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return formatLocalIsoDate(d);
};

const parseIsoDate = (iso) => {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
};

const extractDateByIcon = (text, icon) => {
  const re = new RegExp(`${icon}\\s*(\\d{4}-\\d{2}-\\d{2})`);
  const m = String(text || "").match(re);
  return m ? m[1] : "";
};

const extractScheduledDate = (text) => extractDateByIcon(text, "⏳");
const extractDueDate = (text) => extractDateByIcon(text, "📅");

const getPriorityRank = (prio) => {
  const p = String(prio || "").trim().toLowerCase();
  if (p === "critical" || p === "p1" || p === "1-critical") return 1;
  if (p === "high" || p === "p2" || p === "2-high") return 2;
  if (p === "medium" || p === "p3" || p === "3-medium") return 3;
  if (p === "low" || p === "p4" || p === "4-low") return 4;
  return 9;
};

const TASK_PRIO_PREFIX_RE = /^\[P([1-4])\](?=\s+)(?!\()/i;

const isFlowTask = (rawText) => {
  const m = String(rawText || "").trimStart().match(TASK_PRIO_PREFIX_RE);
  if (!m) return false;
  const rank = Number(m[1]);
  return rank === 1 || rank === 2;
};

const getTaskWeight = (rawText) => {
  const m = String(rawText || "").trimStart().match(TASK_PRIO_PREFIX_RE);
  const weights = LIFEOS_SCHEMA.progression.weights || {};
  if (!m) return Number(weights.none) || 0;
  const key = `P${m[1]}`;
  return Number(weights[key]) || 0;
};

const isP1Task = (rawText) => {
  const m = String(rawText || "").trimStart().match(TASK_PRIO_PREFIX_RE);
  return Boolean(m && Number(m[1]) === 1);
};

const getEffectiveTaskWeight = (rawText, p1DoneCount = 0) => {
  const weights = LIFEOS_SCHEMA.progression.weights || {};
  const dailyP1Cap = LIFEOS_SCHEMA.progression.dailyP1Cap || 3;
  if (isP1Task(rawText)) {
    return p1DoneCount < dailyP1Cap
      ? Number(weights.P1) || 1.0
      : Number(weights.P2) || 0.6;
  }
  return getTaskWeight(rawText);
};

const roundPts = (val) => Math.max(0, Math.round((Number(val) || 0) * 1e6) / 1e6);
const addPts = (cur, delta) => roundPts((Number(cur) || 0) + (Number(delta) || 0));
const floorPts2 = (val) => Math.max(0, Math.floor((Number(val) || 0) * 100 + 1e-9) / 100);
const formatPts = (val) => String(floorPts2(val));
const formatRingValue = (val) => {
  const n = Number(val) || 0;
  if (n < 0.005) return null;
  if (n < 0.1) return "<0.1";
  if (n >= 10) return String(Math.floor(n + 1e-9));
  const floored = Math.floor(n * 10 + 1e-9) / 10;
  return Number.isInteger(floored) ? String(floored) : floored.toFixed(1);
};

const MAX_PROGRESSION_LEVEL = LIFEOS_SCHEMA.progression.maxLevel || 100;

const deltaForLevel = (lv) => {
  if (lv <= 1) return 0;
  if (lv <= 3) return 2.5;
  if (lv <= 8) return 5;
  if (lv <= 25) return 10;
  if (lv <= 45) return 15;
  if (lv <= 55) return 20;
  if (lv <= 75) return 25;
  if (lv <= 90) return 30;
  return 35;
};

const LEVEL_PTS = (() => {
  const arr = [0, 0];
  for (let lv = 2; lv <= MAX_PROGRESSION_LEVEL; lv++) {
    arr[lv] = arr[lv - 1] + deltaForLevel(lv);
  }
  return arr;
})();

const ptsForLevel = (lv) => {
  if (!Number.isFinite(lv) || lv <= 1) return 0;
  return LEVEL_PTS[Math.min(Math.floor(lv), MAX_PROGRESSION_LEVEL)];
};

const computeLevelInfo = (totalPts) => {
  const prog = LIFEOS_SCHEMA.progression;
  const maxLv = prog.maxLevel || 100;
  const safePts = floorPts2(totalPts);
  let lv = 1;
  if (safePts + 1e-9 >= LEVEL_PTS[maxLv]) {
    lv = maxLv;
  } else {
    let lo = 1;
    let hi = maxLv;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (safePts + 1e-9 >= LEVEL_PTS[mid]) lo = mid;
      else hi = mid - 1;
    }
    lv = lo;
  }
  const prevLevelPts = Math.round(LEVEL_PTS[lv] * 100) / 100;
  const nextLevelPts = lv >= maxLv ? null : Math.round(LEVEL_PTS[lv + 1] * 100) / 100;
  const lvProgress =
    lv >= maxLv
      ? 1
      : Math.min(1, Math.max(0, (safePts - prevLevelPts) / Math.max(0.01, nextLevelPts - prevLevelPts)));
  const tiers = Array.isArray(prog.tiers) ? prog.tiers : [];
  const tier =
    tiers.find((t) => lv >= t.minLv && lv <= t.maxLv) ||
    tiers[0] || { id: "base", minLv: 1, maxLv: 24, label: "I · Base" };
  return { lv, maxLevel: maxLv, nextLevelPts, prevLevelPts, lvProgress, tier };
};

const createEmptyDaySpheres28 = () =>
  Array.from({ length: 28 }, () => ({
    tech: 0,
    career: 0,
    health: 0,
    hobby: 0,
    life: 0,
    other: 0
  }));

/* Two-stage daily task sphere resolution: Stage 1 #tag -> Stage 2 [[01_Areas/...]] / project link */
const resolveDailyTaskSphere = (rawText, projLookup) => {
  const src = String(rawText || "");
  const tagRe = /(?:^|\s)#([\p{L}0-9_-]+)(?=$|\s|[.,;:!?)])/giu;
  let tm;
  while ((tm = tagRe.exec(src)) !== null) {
    const tagSlug = LIFEOS_SPHERE_ALIAS_MAP.get(String(tm[1] || "").toLowerCase());
    if (tagSlug) return tagSlug;
  }
  const linkRe = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
  let lm;
  while ((lm = linkRe.exec(src)) !== null) {
    const rawTarget = String(lm[1] || "").trim().toLowerCase().replace(/\.md$/, "");
    const tail = rawTarget.split("/").pop() || rawTarget;
    if (rawTarget.startsWith("01_areas/")) {
      const areaSlug = LIFEOS_SPHERE_ALIAS_MAP.get(tail);
      if (areaSlug) return areaSlug;
    }
    if (LIFEOS_SPHERE_ALIAS_MAP.has(rawTarget)) return LIFEOS_SPHERE_ALIAS_MAP.get(rawTarget);
    if (LIFEOS_SPHERE_ALIAS_MAP.has(tail)) return LIFEOS_SPHERE_ALIAS_MAP.get(tail);
    if (projLookup && projLookup.has(rawTarget)) return projLookup.get(rawTarget);
    if (projLookup && projLookup.has(tail)) return projLookup.get(tail);
  }
  return "";
};

const sanitizeNoteTitle = (raw) =>
  String(raw || "")
    .trim()
    .replace(/[\\/:*?"<>|#^\[\]]/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/\s+/g, " ")
    .replace(/^\.+|\.+$/g, "")
    .trim();

const createFenceTracker = () => {
  let inFence = false;
  let fenceChar = "";
  let fenceLen = 0;
  return {
    reset: () => {
      inFence = false;
      fenceChar = "";
      fenceLen = 0;
    },
    isInFence: () => inFence,
    check: (line) => {
      const m = String(line || "").match(/^\s*(`{3,}|~{3,})/);
      if (!m) return false;
      const marker = m[1];
      if (!inFence) {
        inFence = true;
        fenceChar = marker[0];
        fenceLen = marker.length;
        return true;
      }
      if (marker[0] === fenceChar && marker.length >= fenceLen && line.trim().length === marker.length) {
        inFence = false;
        fenceChar = "";
        fenceLen = 0;
        return true;
      }
      return false;
    }
  };
};

let refreshDataviewTimer = null;
const refreshDataviewSoft = (delayMs = 180) => {
  if (refreshDataviewTimer !== null) {
    clearTimeout(refreshDataviewTimer);
  }
  refreshDataviewTimer = setTimeout(() => {
    refreshDataviewTimer = null;
    try {
      app.commands.executeCommandById("dataview:dataview-force-refresh-views");
    } catch {}
  }, delayMs);
};

const ensureFolder = async (folderPath) => {
  let folder = app.vault.getAbstractFileByPath(folderPath);
  if (!folder) {
    await app.vault.createFolder(folderPath);
    folder = app.vault.getAbstractFileByPath(folderPath);
  }
  if (!folder || !("children" in folder)) {
    throw new Error(`Failed to open folder ${folderPath}.`);
  }
  return folder;
};

const findDuplicateInFolder = (folder, folderPath, safeTitle) => {
  const targetPath = `${folderPath}/${safeTitle}.md`;
  const targetLower = `${safeTitle}.md`.toLowerCase();
  return (
    app.vault.getAbstractFileByPath(targetPath) ||
    folder.children.find((f) => String(f.name || "").toLowerCase() === targetLower) ||
    null
  );
};

const buildFallbackDailyContent = (isoDate) => {
  return [
    "---",
    "type: daily",
    `date: ${isoDate}`,
    "cssclasses: [note-daily]",
    "---",
    "## Tasks",
    "",
    "### Extra",
    "",
    "## Notes",
    ""
  ].join("\n");
};

const ensureTodayDailySingleOwner = async (todayIso) => {
  const dailyFolderPath = "04_Daily";
  await ensureFolder(dailyFolderPath);
  const dailyPath = `${dailyFolderPath}/${todayIso}.md`;
  let dailyFile = app.vault.getAbstractFileByPath(dailyPath);
  let createdDaily = false;

  if (!dailyFile) {
    const prevLeaf =
      typeof app.workspace.getMostRecentLeaf === "function"
        ? app.workspace.getMostRecentLeaf()
        : app.workspace.activeLeaf;
    const tempLeaf = app.workspace.getLeaf("tab");
    try {
      app.workspace.setActiveLeaf(tempLeaf, { focus: false });
      app.commands.executeCommandById("daily-notes");
      const deadline = Date.now() + 2200;
      while (Date.now() < deadline) {
        const candidate = app.vault.getAbstractFileByPath(dailyPath);
        if (candidate && !("children" in candidate)) {
          const body =
            typeof app.vault.read === "function"
              ? await app.vault.read(candidate)
              : await app.vault.cachedRead(candidate);
          if (isDailyNoteBodyReady(body)) {
            dailyFile = candidate;
            createdDaily = true;
            break;
          }
        }
        await new Promise((r) => setTimeout(r, 80));
      }
      if (!dailyFile) {
        const candidate = app.vault.getAbstractFileByPath(dailyPath);
        if (candidate && !("children" in candidate)) {
          dailyFile = candidate;
          createdDaily = true;
        }
      }
    } catch (err) {
      console.warn("LifeOS Daily Notes trigger warning:", err);
    } finally {
      try {
        tempLeaf.detach();
      } catch {}
      if (prevLeaf && prevLeaf.view) {
        try {
          app.workspace.setActiveLeaf(prevLeaf, { focus: false });
        } catch {}
      }
    }
  }

  if (!dailyFile) {
    dailyFile = await app.vault.create(dailyPath, buildFallbackDailyContent(todayIso));
    createdDaily = true;
  } else if (!("children" in dailyFile)) {
    const currentBody =
      typeof app.vault.read === "function"
        ? await app.vault.read(dailyFile)
        : await app.vault.cachedRead(dailyFile);
    const isUnreadyBody = (body) => {
      const text = String(body || "");
      return !text.trim() || text.includes("<%");
    };
    if (isUnreadyBody(currentBody)) {
      await app.vault.process(dailyFile, (content) =>
        isUnreadyBody(content) ? buildFallbackDailyContent(todayIso) : content
      );
    }
  }

  if (!dailyFile || "children" in dailyFile) {
    throw new Error(`Failed to open daily note ${dailyPath}.`);
  }
  return { dailyFile, createdDaily };
};

const appendTaskToDailyContent = (content, taskLine, preferredSection = "Tasks") => {
  const eol = content.includes("\r\n") ? "\r\n" : "\n";
  const lines = content.split(/\r?\n/);
  const fence = createFenceTracker();

  const findHeading = (name) => {
    fence.reset();
    const re = new RegExp(`^#{2,3}\\s+${name}\\s*$`, "i");
    for (let i = 0; i < lines.length; i++) {
      if (fence.check(lines[i])) continue;
      if (!fence.isInFence() && re.test(lines[i])) return i;
    }
    return -1;
  };

  let targetIdx = findHeading(preferredSection);
  if (targetIdx === -1 && preferredSection !== "Tasks") {
    targetIdx = findHeading("Tasks");
  }
  if (targetIdx === -1 && preferredSection !== "Inbox") {
    targetIdx = findHeading("Inbox");
  }

  if (targetIdx === -1) {
    if (!content.trim()) {
      return `## ${preferredSection}${eol}${taskLine}${eol}`;
    }
    const base = content.replace(/(?:\r?\n)+$/, "");
    return `${base}${eol}${eol}## ${preferredSection}${eol}${taskLine}${eol}`;
  }

  fence.reset();
  let nextHeadingIdx = lines.length;
  for (let i = targetIdx + 1; i < lines.length; i++) {
    if (fence.check(lines[i])) continue;
    if (!fence.isInFence() && /^#{1,6}\s/.test(lines[i])) {
      nextHeadingIdx = i;
      break;
    }
  }

  let insertIdx = nextHeadingIdx;
  while (insertIdx > targetIdx + 1 && lines[insertIdx - 1].trim() === "") {
    insertIdx--;
  }

  lines.splice(insertIdx, 0, taskLine);
  return lines.join(eol);
};

const detectDailyTaskSection = (content, lineIdx) => {
  const lines = String(content || "").split(/\r?\n/);
  const limit = Number.isInteger(lineIdx)
    ? Math.max(0, Math.min(lineIdx, lines.length - 1))
    : lines.length - 1;
  const fence = createFenceTracker();
  let currentSection = "Tasks";
  for (let i = 0; i <= limit; i++) {
    if (fence.check(lines[i])) continue;
    if (fence.isInFence()) continue;
    const m = lines[i].match(/^#{1,6}\s+(.+?)\s*$/);
    if (m) {
      currentSection = /^extra$/i.test(m[1]) ? "Extra" : "Tasks";
    }
  }
  return currentSection;
};

const moveTaskBetweenDailySections = async (tfile, lineIdx, targetSection, expectedCleanText = "") => {
  const file = typeof tfile === "string" ? app.vault.getAbstractFileByPath(tfile) : tfile;
  if (!file || "children" in file) {
    throw new Error("Daily note file not found.");
  }
  const normalizedTarget = /^extra$/i.test(String(targetSection || "")) ? "Extra" : "Tasks";
  const stripDates = (text) =>
    String(text || "")
      .replace(/\s*⏳\s*\d{4}-\d{2}-\d{2}/g, "")
      .replace(/\s*✅\s*\d{4}-\d{2}-\d{2}/g, "")
      .replace(/\s*📅\s*\d{4}-\d{2}-\d{2}/g, "")
      .trim();
  const hasExpected = typeof expectedCleanText === "string" && expectedCleanText.length > 0;
  const matchesTaskLine = (line) => {
    const m = String(line || "").match(/^\s*[-*+]\s+\[(.)\]\s+(.*)$/);
    if (!m) return false;
    if (!hasExpected) return true;
    return m[1] === " " && stripDates(m[2]) === expectedCleanText;
  };
  let moved = false;
  await app.vault.process(file, (content) => {
    const eol = content.includes("\r\n") ? "\r\n" : "\n";
    const lines = content.split(/\r?\n/);
    let resolvedIdx = -1;
    if (Number.isInteger(lineIdx) && lineIdx >= 0 && lineIdx < lines.length && matchesTaskLine(lines[lineIdx])) {
      resolvedIdx = lineIdx;
    } else if (hasExpected) {
      const scanFence = createFenceTracker();
      for (let i = 0; i < lines.length; i++) {
        if (scanFence.check(lines[i])) continue;
        if (!scanFence.isInFence() && matchesTaskLine(lines[i])) {
          resolvedIdx = i;
          break;
        }
      }
    }
    if (resolvedIdx === -1) return content;
    const taskLine = lines[resolvedIdx];
    if (detectDailyTaskSection(content, resolvedIdx) === normalizedTarget) return content;

    lines.splice(resolvedIdx, 1);
    const bodyWithoutLine = lines.join(eol);
    if (normalizedTarget === "Extra") {
      const fence = createFenceTracker();
      let hasExtra = false;
      let tasksIdx = -1;
      for (let i = 0; i < lines.length; i++) {
        if (fence.check(lines[i])) continue;
        if (fence.isInFence()) continue;
        if (/^#{2,3}\s+Extra\s*$/i.test(lines[i])) {
          hasExtra = true;
          break;
        }
        if (tasksIdx === -1 && /^##\s+Tasks\s*$/i.test(lines[i])) {
          tasksIdx = i;
        }
      }
      if (!hasExtra && tasksIdx !== -1) {
        fence.reset();
        let nextH2Idx = lines.length;
        for (let i = tasksIdx + 1; i < lines.length; i++) {
          if (fence.check(lines[i])) continue;
          if (!fence.isInFence() && /^#{1,2}\s/.test(lines[i])) {
            nextH2Idx = i;
            break;
          }
        }
        let insertIdx = nextH2Idx;
        while (insertIdx > tasksIdx + 1 && lines[insertIdx - 1].trim() === "") {
          insertIdx--;
        }
        lines.splice(insertIdx, 0, "", "### Extra", taskLine);
        moved = true;
        return lines.join(eol);
      }
    }
    moved = true;
    return appendTaskToDailyContent(bodyWithoutLine, taskLine, normalizedTarget);
  });
  return moved;
};

const appendTaskToProjectContent = (content, taskLine) => {
  const eol = content.includes("\r\n") ? "\r\n" : "\n";
  const lines = content.split(/\r?\n/);

  let fmEndIdx = -1;
  if (lines[0] === "---") {
    for (let i = 1; i < lines.length; i++) {
      if (lines[i] === "---" || lines[i] === "...") {
        fmEndIdx = i;
        break;
      }
    }
  }

  const fence = createFenceTracker();
  let tasksHeadingIdx = -1;
  let relatedHeadingIdx = -1;
  let lastTaskIdx = -1;

  for (let i = fmEndIdx + 1; i < lines.length; i++) {
    if (fence.check(lines[i])) continue;
    if (fence.isInFence()) continue;
    if (tasksHeadingIdx === -1 && /^##\s+Tasks\s*$/i.test(lines[i])) {
      tasksHeadingIdx = i;
    }
    if (relatedHeadingIdx === -1 && /^##\s+Related Notes\s*$/i.test(lines[i])) {
      relatedHeadingIdx = i;
    }
    if (/^\s*[-*+]\s+\[.\]\s+/.test(lines[i])) {
      lastTaskIdx = i;
    }
  }

  if (tasksHeadingIdx !== -1) {
    fence.reset();
    let nextHeadingIdx = lines.length;
    for (let i = tasksHeadingIdx + 1; i < lines.length; i++) {
      if (fence.check(lines[i])) continue;
      if (!fence.isInFence() && /^#{1,2}\s/.test(lines[i])) {
        nextHeadingIdx = i;
        break;
      }
    }
    let insertIdx = nextHeadingIdx;
    while (insertIdx > tasksHeadingIdx + 1 && lines[insertIdx - 1].trim() === "") {
      insertIdx--;
    }
    lines.splice(insertIdx, 0, taskLine);
    return lines.join(eol);
  }

  if (lastTaskIdx !== -1) {
    lines.splice(lastTaskIdx + 1, 0, taskLine);
    return lines.join(eol);
  }

  if (relatedHeadingIdx !== -1) {
    lines.splice(relatedHeadingIdx, 0, "## Tasks", "", taskLine, "");
    return lines.join(eol);
  }

  const base = content.replace(/(?:\r?\n)+$/, "");
  return `${base}${eol}${eol}## Tasks${eol}${eol}${taskLine}${eol}`;
};

const syncProjectTaskCount = async (tfile) => {
  const tcSettings = app.plugins?.getPlugin("task-count")?.settings || {};
  const totalKey = tcSettings.allTasksCount || "tasks_total";
  const doneKey = tcSettings.completedTasksCount || "tasks_done";
  const uncompletedKey = tcSettings.uncompletedTasksCount || "tasks_uncompleted";
  const doneStatuses = Array.isArray(tcSettings.completedTasksStatuses)
    ? tcSettings.completedTasksStatuses
    : ["x", "X"];
  const openStatuses = Array.isArray(tcSettings.uncompletedTasksStatuses)
    ? tcSettings.uncompletedTasksStatuses
    : [" "];

  const raw = await app.vault.read(tfile);
  const lines = raw.split(/\r?\n/);
  let startIdx = 0;
  if (lines[0] === "---") {
    for (let i = 1; i < lines.length; i++) {
      if (lines[i] === "---" || lines[i] === "...") {
        startIdx = i + 1;
        break;
      }
    }
  }

  const cachedFm = app.metadataCache.getFileCache(tfile)?.frontmatter;
  const fmClasses = Array.isArray(cachedFm?.cssclasses)
    ? cachedFm.cssclasses
    : typeof cachedFm?.cssclasses === "string"
      ? [cachedFm.cssclasses]
      : [];
  const isCampaignNote =
    fmClasses.some((c) => String(c || "").trim() === "note-campaign") ||
    (startIdx > 0 && lines.slice(0, startIdx).some((l) => /\bnote-campaign\b/.test(l)));

  const fence = createFenceTracker();
  let scanStart = startIdx;
  let scanEnd = lines.length;
  if (isCampaignNote) {
    let tasksStart = -1;
    let tasksEnd = lines.length;
    for (let i = startIdx; i < lines.length; i++) {
      if (fence.check(lines[i]) || fence.isInFence()) continue;
      if (tasksStart === -1) {
        if (/^##\s+Tasks\s*$/i.test(lines[i])) {
          tasksStart = i;
        }
      } else if (/^#{1,2}\s/.test(lines[i])) {
        tasksEnd = i;
        break;
      }
    }
    if (tasksStart === -1) {
      scanStart = lines.length;
      scanEnd = lines.length;
    } else {
      scanStart = tasksStart + 1;
      scanEnd = tasksEnd;
    }
    fence.reset();
  }

  let done = 0;
  let open = 0;

  for (let i = scanStart; i < scanEnd; i++) {
    const line = lines[i];
    if (fence.check(line) || fence.isInFence()) continue;
    const tm = line.match(/^\s*[-*+]\s+\[(.)\]\s+/);
    if (!tm) continue;
    const st = tm[1];
    if (doneStatuses.includes(st)) done++;
    else if (openStatuses.includes(st)) open++;
  }

  const total = done + open;
  if (
    cachedFm &&
    cachedFm[doneKey] === done &&
    cachedFm[totalKey] === total &&
    cachedFm[uncompletedKey] === open
  ) {
    return;
  }

  await app.fileManager.processFrontMatter(tfile, (fm) => {
    fm[doneKey] = done;
    fm[totalKey] = total;
    fm[uncompletedKey] = open;
  });
};

const LIFEOS_UTILS = {
  formatLocalIso: formatLocalIsoDate,
  getShiftedIso: getShiftedIsoDate,
  parseIsoDate,
  extractScheduledDate,
  extractDueDate,
  getPriorityRank,
  isFlowTask,
  getTaskWeight,
  getEffectiveTaskWeight,
  isP1Task,
  roundPts,
  addPts,
  computeLevelInfo,
  formatRingValue,
  formatPts,
  resolveSphere: resolveSphereFromAreaAndClasses,
  resolveDailyTaskSphere,
  createEmptyDaySpheres28,
  detectDailyTaskSection,
  safeTitle: sanitizeNoteTitle
};

const LIFEOS_OPS = {
  refreshDataviewSoft,
  buildFallbackDailyContent,
  isDailyNoteBodyReady,
  ensureTodayDailySingleOwner,
  appendTaskToDailyContent,
  moveTaskBetweenDailySections,
  appendTaskToProjectContent,
  syncProjectTaskCount,
  findDuplicateInFolder
};

window.__lifeos = {
  schema: LIFEOS_SCHEMA,
  utils: LIFEOS_UTILS,
  ops: LIFEOS_OPS,
  modals: null,
  rhythm: null
};

/* ==========================================================================
   LifeOS Unified Modal Service (window.__lifeosModals)
   ========================================================================== */
(() => {
  const CAL_MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const CAL_WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

  const ObsidianScope = (() => {
    try {
      return typeof require === "function" ? require("obsidian")?.Scope || null : null;
    } catch {
      return null;
    }
  })();

  let activeModalClose = null;
  let activeDialogEl = null;
  let activePopoverClose = null;
  let popoverClosedAt = 0;

  const parseIsoDateParts = (iso) => {
    const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const year = Number(m[1]);
    const month = Number(m[2]) - 1;
    const day = Number(m[3]);
    if (month < 0 || month > 11 || day < 1 || day > 31) return null;
    return { year, month, day };
  };

  const formatDisplayDate = (iso) => {
    const parts = parseIsoDateParts(iso);
    if (!parts) return "";
    const dd = String(parts.day).padStart(2, "0");
    const mm = String(parts.month + 1).padStart(2, "0");
    return `${dd}.${mm}.${parts.year}`;
  };

  const createCalendarIconSvg = () => {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("width", "14");
    svg.setAttribute("height", "14");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.4");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    const rect = document.createElementNS(ns, "rect");
    rect.setAttribute("x", "2");
    rect.setAttribute("y", "3");
    rect.setAttribute("width", "12");
    rect.setAttribute("height", "11");
    rect.setAttribute("rx", "2");
    svg.appendChild(rect);

    const line1 = document.createElementNS(ns, "line");
    line1.setAttribute("x1", "5");
    line1.setAttribute("y1", "1.5");
    line1.setAttribute("x2", "5");
    line1.setAttribute("y2", "4");
    svg.appendChild(line1);

    const line2 = document.createElementNS(ns, "line");
    line2.setAttribute("x1", "11");
    line2.setAttribute("y1", "1.5");
    line2.setAttribute("x2", "11");
    line2.setAttribute("y2", "4");
    svg.appendChild(line2);

    const line3 = document.createElementNS(ns, "line");
    line3.setAttribute("x1", "2");
    line3.setAttribute("y1", "6.5");
    line3.setAttribute("x2", "14");
    line3.setAttribute("y2", "6.5");
    svg.appendChild(line3);

    return svg;
  };

  const escapeYamlString = (str) =>
    String(str || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"');

  const resolveSphereOption = (rawArea) => {
    const norm = String(rawArea || "").trim().toLowerCase();
    if (!norm) return null;
    return (
      LIFEOS_SCHEMA.spheres.find(
        (s) => s.slug === norm || s.key.toLowerCase() === norm || s.label.toLowerCase() === norm
      ) || null
    );
  };

  const invalidateRhythmAndRefresh = (delayMs = 160) => {
    window.__lifeosRhythmCache = null;
    window.__lifeosRhythm?.invalidate?.();
    refreshDataviewSoft(delayMs);
  };

  const resolveFrontmatterSphereSlug = (fm) =>
    resolveSphereFromAreaAndClasses(fm?.area, fm?.cssclasses);

  const getActiveProjectFiles = () => {
    const files = app.vault.getMarkdownFiles().filter((f) => f.path.startsWith("02_Projects/"));
    const projects = [];
    for (const file of files) {
      const cache = app.metadataCache.getFileCache(file);
      const fm = cache?.frontmatter;
      if (!fm || fm.type !== "project" || fm.status !== "Active") continue;
      projects.push({
        file,
        path: file.path,
        label: String(fm.title || file.basename).trim() || file.basename,
        priorityRank: getPriorityRank(fm.priority),
        slug: resolveFrontmatterSphereSlug(fm)
      });
    }
    projects.sort((a, b) => a.priorityRank - b.priorityRank || a.label.localeCompare(b.label, "en"));
    return projects;
  };

  const getModalFocusables = (container) =>
    Array.from(
      container.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => el.offsetParent !== null);

  const createChipGroup = ({
    label,
    options,
    initialValue = "",
    attrName = "",
    showDot = false,
    allowDeselect = false,
    onChange
  }) => {
    const field = document.createElement("div");
    field.className = "lifeos-modal-field";

    const labelEl = document.createElement("div");
    labelEl.className = "lifeos-modal-label";
    labelEl.textContent = label;
    field.appendChild(labelEl);

    const list = document.createElement("div");
    list.className = "lifeos-modal-chips";
    list.setAttribute("role", "group");
    list.setAttribute("aria-label", label);
    field.appendChild(list);

    let current = initialValue;
    const buttons = [];

    const syncState = () => {
      for (const entry of buttons) {
        const isActive = Boolean(current) && entry.value === current;
        entry.btn.classList.toggle("is-selected", isActive);
        entry.btn.setAttribute("aria-pressed", isActive ? "true" : "false");
      }
    };

    for (const opt of options) {
      const optValue = opt.value !== undefined ? opt.value : opt.slug || opt.key;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lifeos-modal-chip";
      if (attrName && opt.slug) {
        btn.dataset[attrName] = opt.slug;
      }
      if (opt.tooltip) {
        btn.setAttribute("aria-label", opt.tooltip);
        btn.setAttribute("data-tooltip-position", "bottom");
      }

      if (showDot && opt.slug) {
        const dot = document.createElement("span");
        dot.className = "lifeos-modal-chip-dot";
        dot.setAttribute("aria-hidden", "true");
        btn.appendChild(dot);
      }

      const textSpan = document.createElement("span");
      textSpan.textContent = opt.label;
      btn.appendChild(textSpan);

      btn.addEventListener("click", () => {
        if (allowDeselect && current === optValue) {
          current = "";
          syncState();
          onChange(null);
          return;
        }
        current = optValue;
        syncState();
        onChange(opt);
      });

      buttons.push({ value: optValue, btn });
      list.appendChild(btn);
    }

    syncState();
    return field;
  };

  const createDatePickerField = ({ label, initialValue = "", onChange }) => {
    const field = document.createElement("div");
    field.className = "lifeos-modal-field";

    const labelEl = document.createElement("div");
    labelEl.className = "lifeos-modal-label";
    labelEl.textContent = label;
    field.appendChild(labelEl);

    const control = document.createElement("div");
    control.className = "lifeos-date-control";

    const triggerBtn = document.createElement("button");
    triggerBtn.type = "button";
    triggerBtn.className = "lifeos-date-trigger";
    triggerBtn.setAttribute("aria-haspopup", "dialog");
    triggerBtn.setAttribute("aria-expanded", "false");

    const valueSpan = document.createElement("span");
    valueSpan.className = "lifeos-date-value";

    const iconSpan = document.createElement("span");
    iconSpan.className = "lifeos-date-icon";
    iconSpan.appendChild(createCalendarIconSvg());

    triggerBtn.appendChild(valueSpan);
    triggerBtn.appendChild(iconSpan);

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "lifeos-date-clear";
    clearBtn.textContent = "×";
    clearBtn.setAttribute("aria-label", "Clear date");

    control.appendChild(triggerBtn);
    control.appendChild(clearBtn);
    field.appendChild(control);

    const currentYear = new Date().getFullYear();
    const minYear = currentYear - 9;
    const maxYear = currentYear + 10;

    let selectedIso = /^\d{4}-\d{2}-\d{2}$/.test(initialValue) ? initialValue : "";
    let localClose = null;

    const syncControl = () => {
      if (selectedIso) {
        valueSpan.textContent = formatDisplayDate(selectedIso);
        valueSpan.classList.remove("is-placeholder");
        control.classList.add("has-value");
        clearBtn.hidden = false;
      } else {
        valueSpan.textContent = "Select date";
        valueSpan.classList.add("is-placeholder");
        control.classList.remove("has-value");
        clearBtn.hidden = true;
      }
    };

    const selectDate = (iso) => {
      selectedIso = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : "";
      syncControl();
      if (typeof onChange === "function") {
        onChange(selectedIso);
      }
    };

    const openPopover = () => {
      if (localClose) {
        localClose({ restoreFocus: true });
        return;
      }
      if (typeof activePopoverClose === "function") {
        activePopoverClose({ restoreFocus: false });
      }

      const todayIso = getShiftedIsoDate(0);
      const baseParts = parseIsoDateParts(selectedIso) || parseIsoDateParts(todayIso);
      let viewYear = Math.min(maxYear, Math.max(minYear, baseParts.year));
      let viewMonth = baseParts.month;
      let viewMode = "days";

      const popover = document.createElement("div");
      popover.className = "lifeos-cal-popover";
      popover.setAttribute("role", "dialog");

      const header = document.createElement("div");
      header.className = "lifeos-cal-header";

      const prevBtn = document.createElement("button");
      prevBtn.type = "button";
      prevBtn.className = "lifeos-cal-nav";
      prevBtn.textContent = "‹";
      prevBtn.setAttribute("aria-label", "Previous month");

      const titleWrap = document.createElement("div");
      titleWrap.className = "lifeos-cal-title";
      const monthLabel = document.createElement("span");
      monthLabel.className = "lifeos-cal-month";
      const calTitleId = `lifeos-cal-month-${Date.now()}`;
      monthLabel.id = calTitleId;
      popover.setAttribute("aria-labelledby", calTitleId);
      const yearBtn = document.createElement("button");
      yearBtn.type = "button";
      yearBtn.className = "lifeos-cal-year-btn";
      yearBtn.setAttribute("aria-expanded", "false");
      titleWrap.appendChild(monthLabel);
      titleWrap.appendChild(yearBtn);

      const nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.className = "lifeos-cal-nav";
      nextBtn.textContent = "›";
      nextBtn.setAttribute("aria-label", "Next month");

      header.appendChild(prevBtn);
      header.appendChild(titleWrap);
      header.appendChild(nextBtn);
      popover.appendChild(header);

      const weekdaysRow = document.createElement("div");
      weekdaysRow.className = "lifeos-cal-weekdays";
      for (const wd of CAL_WEEKDAYS) {
        const wdEl = document.createElement("span");
        wdEl.className = "lifeos-cal-weekday";
        wdEl.textContent = wd;
        weekdaysRow.appendChild(wdEl);
      }
      popover.appendChild(weekdaysRow);

      const grid = document.createElement("div");
      grid.className = "lifeos-cal-grid";
      grid.setAttribute("role", "grid");
      popover.appendChild(grid);

      const yearsGrid = document.createElement("div");
      yearsGrid.className = "lifeos-cal-years-grid";
      yearsGrid.hidden = true;
      popover.appendChild(yearsGrid);

      const footer = document.createElement("div");
      footer.className = "lifeos-cal-footer";

      const addQuickBtn = (text, cls, handler) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = cls;
        btn.textContent = text;
        btn.addEventListener("click", handler);
        footer.appendChild(btn);
      };

      addQuickBtn("Today", "lifeos-cal-quick", () => {
        selectDate(getShiftedIsoDate(0));
        closePopover({ restoreFocus: true });
      });
      addQuickBtn("Clear", "lifeos-cal-quick lifeos-cal-quick--muted", () => {
        selectDate("");
        closePopover({ restoreFocus: true });
      });

      popover.appendChild(footer);

      const positionPopover = () => {
        if (!popover.isConnected) return;
        const rect = triggerBtn.getBoundingClientRect();
        const popW = popover.offsetWidth || 268;
        const popH = popover.offsetHeight || 280;
        const margin = 12;
        let top = rect.bottom + 6;
        if (top + popH > window.innerHeight - margin && rect.top - popH - 6 >= margin) {
          top = rect.top - popH - 6;
        }
        top = Math.max(margin, Math.min(top, window.innerHeight - popH - margin));
        let left = rect.right - popW;
        left = Math.max(margin, Math.min(left, window.innerWidth - popW - margin));
        popover.style.top = `${Math.round(top)}px`;
        popover.style.left = `${Math.round(left)}px`;
      };

      const focusDayByIso = (targetIso) => {
        const targetBtn =
          (targetIso && grid.querySelector(`button.lifeos-cal-day[data-iso="${targetIso}"]:not(:disabled)`)) ||
          grid.querySelector("button.lifeos-cal-day.is-selected:not(:disabled)") ||
          grid.querySelector("button.lifeos-cal-day.is-today:not(:disabled)") ||
          grid.querySelector("button.lifeos-cal-day:not(:disabled)");
        if (targetBtn) targetBtn.focus();
      };

      const shiftFocusedDay = (currentIso, deltaDays) => {
        const parts = parseIsoDateParts(currentIso);
        if (!parts) return;
        const nextDate = new Date(parts.year, parts.month, parts.day + deltaDays, 12, 0, 0, 0);
        const y = nextDate.getFullYear();
        if (y < minYear || y > maxYear) return;
        viewYear = y;
        viewMonth = nextDate.getMonth();
        const nextIso = formatLocalIsoDate(nextDate);
        renderGrid();
        focusDayByIso(nextIso);
      };

      const renderGrid = () => {
        const isYears = viewMode === "years";
        monthLabel.textContent = CAL_MONTHS[viewMonth];
        monthLabel.style.visibility = isYears ? "hidden" : "";
        prevBtn.style.visibility = isYears ? "hidden" : "";
        nextBtn.style.visibility = isYears ? "hidden" : "";
        yearBtn.textContent = isYears ? `${viewYear} ▴` : `${viewYear} ▾`;
        yearBtn.classList.toggle("is-open", isYears);
        yearBtn.setAttribute("aria-expanded", isYears ? "true" : "false");

        weekdaysRow.hidden = isYears;
        grid.hidden = isYears;
        yearsGrid.hidden = !isYears;

        if (isYears) {
          prevBtn.disabled = true;
          nextBtn.disabled = true;
          yearsGrid.textContent = "";

          for (let y = minYear; y <= maxYear; y++) {
            const yBtn = document.createElement("button");
            yBtn.type = "button";
            yBtn.className = "lifeos-cal-year-item";
            yBtn.dataset.year = String(y);
            yBtn.textContent = String(y);
            if (y === currentYear) yBtn.classList.add("is-today");
            if (y === viewYear) yBtn.classList.add("is-selected");
            yBtn.addEventListener("click", () => {
              viewYear = y;
              viewMode = "days";
              renderGrid();
              focusDayByIso(selectedIso);
            });
            yearsGrid.appendChild(yBtn);
          }
          positionPopover();
          return;
        }

        prevBtn.disabled = viewYear === minYear && viewMonth === 0;
        nextBtn.disabled = viewYear === maxYear && viewMonth === 11;

        grid.textContent = "";
        const firstWeekday = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

        for (let i = 0; i < totalCells; i++) {
          const cellDate = new Date(viewYear, viewMonth, 1 - firstWeekday + i, 12, 0, 0, 0);
          const cellIso = formatLocalIsoDate(cellDate);
          const cellYear = cellDate.getFullYear();
          const isOutside = cellDate.getMonth() !== viewMonth;
          const isDisabled = cellYear < minYear || cellYear > maxYear;

          const dayBtn = document.createElement("button");
          dayBtn.type = "button";
          dayBtn.className = "lifeos-cal-day";
          dayBtn.dataset.iso = cellIso;
          dayBtn.textContent = String(cellDate.getDate());
          if (isOutside) dayBtn.classList.add("is-outside");
          if (cellIso === todayIso) dayBtn.classList.add("is-today");
          if (selectedIso && cellIso === selectedIso) dayBtn.classList.add("is-selected");
          dayBtn.disabled = isDisabled;
          if (!isDisabled) {
            dayBtn.addEventListener("click", () => {
              selectDate(cellIso);
              closePopover({ restoreFocus: true });
            });
          }
          grid.appendChild(dayBtn);
        }
        positionPopover();
      };

      const stepMonth = (delta) => {
        if (viewMode === "years") return;
        const nextDate = new Date(viewYear, viewMonth + delta, 1, 12, 0, 0, 0);
        const ny = nextDate.getFullYear();
        if (ny < minYear || ny > maxYear) return;
        viewYear = ny;
        viewMonth = nextDate.getMonth();
        renderGrid();
      };

      prevBtn.addEventListener("click", () => stepMonth(-1));
      nextBtn.addEventListener("click", () => stepMonth(1));
      yearBtn.addEventListener("click", () => {
        viewMode = viewMode === "years" ? "days" : "years";
        renderGrid();
        if (viewMode === "years") {
          const targetYearBtn =
            yearsGrid.querySelector(`button[data-year="${viewYear}"]`) ||
            yearsGrid.querySelector("button.lifeos-cal-year-item");
          if (targetYearBtn) targetYearBtn.focus();
        } else {
          focusDayByIso(selectedIso);
        }
      });

      let closedPop = false;
      const onOutsidePointerDown = (e) => {
        const path = typeof e.composedPath === "function" ? e.composedPath() : [];
        if (!path.includes(popover) && !path.includes(triggerBtn) && !path.includes(clearBtn)) {
          popoverClosedAt = Date.now();
          closePopover({ restoreFocus: false });
        }
      };

      const onPopoverKeyDown = (e) => {
        if (e.key === "Escape" && !e.isComposing) {
          e.preventDefault();
          e.stopPropagation();
          closePopover({ restoreFocus: true });
          return;
        }
        if (e.key === "Tab") {
          const focusables = getModalFocusables(popover);
          if (focusables.length === 0) {
            e.preventDefault();
            return;
          }
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey) {
            if (document.activeElement === first || !focusables.includes(document.activeElement)) {
              e.preventDefault();
              last.focus();
            }
          } else if (document.activeElement === last || !focusables.includes(document.activeElement)) {
            e.preventDefault();
            first.focus();
          }
          return;
        }

        const activeEl = document.activeElement;
        if (viewMode === "days" && activeEl instanceof HTMLElement && activeEl.matches(".lifeos-cal-day")) {
          const curIso = activeEl.dataset.iso || "";
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            e.stopPropagation();
            shiftFocusedDay(curIso, -1);
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            e.stopPropagation();
            shiftFocusedDay(curIso, 1);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            e.stopPropagation();
            shiftFocusedDay(curIso, -7);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            e.stopPropagation();
            shiftFocusedDay(curIso, 7);
          } else if (e.key === "PageUp") {
            e.preventDefault();
            e.stopPropagation();
            stepMonth(-1);
            focusDayByIso("");
          } else if (e.key === "PageDown") {
            e.preventDefault();
            e.stopPropagation();
            stepMonth(1);
            focusDayByIso("");
          } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            if (curIso) {
              selectDate(curIso);
              closePopover({ restoreFocus: true });
            }
          }
        } else if (
          viewMode === "years" &&
          activeEl instanceof HTMLElement &&
          activeEl.matches(".lifeos-cal-year-item")
        ) {
          const curYear = Number(activeEl.dataset.year);
          let nextYear = null;
          if (e.key === "ArrowLeft") nextYear = curYear - 1;
          else if (e.key === "ArrowRight") nextYear = curYear + 1;
          else if (e.key === "ArrowUp") nextYear = curYear - 4;
          else if (e.key === "ArrowDown") nextYear = curYear + 4;
          else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            if (Number.isFinite(curYear)) {
              viewYear = curYear;
              viewMode = "days";
              renderGrid();
              focusDayByIso(selectedIso);
            }
            return;
          }
          if (nextYear !== null) {
            e.preventDefault();
            e.stopPropagation();
            const clamped = Math.max(minYear, Math.min(maxYear, nextYear));
            const nextBtnEl = yearsGrid.querySelector(`button[data-year="${clamped}"]`);
            if (nextBtnEl) nextBtnEl.focus();
          }
        }
      };

      const closePopover = ({ restoreFocus = false } = {}) => {
        if (closedPop) return;
        closedPop = true;
        popover.removeEventListener("keydown", onPopoverKeyDown, false);
        document.removeEventListener("pointerdown", onOutsidePointerDown, true);
        window.removeEventListener("resize", positionPopover);
        popover.remove();
        localClose = null;
        triggerBtn.setAttribute("aria-expanded", "false");
        triggerBtn.classList.remove("is-open");
        if (activeDialogEl) {
          activeDialogEl.classList.remove("has-open-popover");
        }
        if (activePopoverClose === closePopover) {
          activePopoverClose = null;
        }
        if (restoreFocus && triggerBtn.isConnected) {
          triggerBtn.focus();
        }
      };

      localClose = closePopover;
      activePopoverClose = closePopover;
      triggerBtn.setAttribute("aria-expanded", "true");
      triggerBtn.classList.add("is-open");
      if (activeDialogEl) {
        activeDialogEl.classList.add("has-open-popover");
      }

      popover.addEventListener("keydown", onPopoverKeyDown, false);
      document.body.appendChild(popover);
      renderGrid();
      requestAnimationFrame(() => focusDayByIso(selectedIso));
      document.addEventListener("pointerdown", onOutsidePointerDown, true);
      window.addEventListener("resize", positionPopover);
    };

    triggerBtn.addEventListener("click", openPopover);
    clearBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      selectDate("");
      if (localClose) {
        localClose({ restoreFocus: false });
      }
      triggerBtn.focus();
    });

    syncControl();
    return {
      field,
      getValue: () => selectedIso
    };
  };

  const openLifeosModal = ({
    title,
    compact = false,
    submitLabel,
    footerMeta = "",
    invoker = null,
    buildBody,
    onSubmit
  }) => {
    if (typeof activeModalClose === "function") {
      activeModalClose({ restoreFocus: false });
    }
    try {
      window.__lifeosClosePrioPopover?.();
    } catch {}
    const focusReturnTarget =
      invoker instanceof HTMLElement
        ? invoker
        : document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;

    const backdrop = document.createElement("div");
    backdrop.className = "lifeos-modal-backdrop";
    backdrop.setAttribute("role", "presentation");

    const dialog = document.createElement("div");
    dialog.className = compact ? "lifeos-modal lifeos-modal--compact" : "lifeos-modal";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.tabIndex = -1;
    backdrop.appendChild(dialog);

    const header = document.createElement("div");
    header.className = "lifeos-modal-header";
    const titleEl = document.createElement("div");
    titleEl.className = "lifeos-modal-title";
    titleEl.textContent = title;
    const titleId = `lifeos-modal-title-${Date.now()}`;
    titleEl.id = titleId;
    dialog.setAttribute("aria-labelledby", titleId);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "lifeos-modal-close";
    closeBtn.textContent = "×";
    closeBtn.setAttribute("aria-label", "Close");
    header.appendChild(titleEl);
    header.appendChild(closeBtn);
    dialog.appendChild(header);

    const form = document.createElement("form");
    form.className = "lifeos-modal-form";
    dialog.appendChild(form);

    const errorEl = document.createElement("div");
    errorEl.className = "lifeos-modal-error";
    errorEl.setAttribute("aria-live", "polite");

    const footer = document.createElement("div");
    footer.className = "lifeos-modal-footer";

    if (footerMeta) {
      const metaEl = document.createElement("span");
      metaEl.className = "lifeos-modal-footer-meta";
      metaEl.textContent = footerMeta;
      footer.appendChild(metaEl);
    }

    const footerActions = document.createElement("div");
    footerActions.className = "lifeos-modal-actions";

    const submitBtn = document.createElement("button");
    submitBtn.type = "submit";
    submitBtn.className = "lifeos-modal-btn lifeos-modal-btn--primary";
    submitBtn.appendChild(document.createTextNode(submitLabel));
    const kbdEl = document.createElement("kbd");
    kbdEl.className = "lifeos-kbd";
    kbdEl.setAttribute("aria-hidden", "true");
    kbdEl.textContent = "↵";
    submitBtn.appendChild(kbdEl);

    footerActions.appendChild(submitBtn);
    footer.appendChild(footerActions);

    let closed = false;
    let submitting = false;
    let downOnBackdrop = false;
    let modalScope = null;

    const setError = (msg) => {
      errorEl.textContent = msg || "";
    };

    const close = ({ restoreFocus = true } = {}) => {
      if (closed) return;
      closed = true;
      if (typeof activePopoverClose === "function") {
        activePopoverClose({ restoreFocus: false });
      }
      dialog.removeEventListener("keydown", onDialogKeyDown, false);
      window.removeEventListener("keydown", onWindowKeyDown, { capture: true });
      if (modalScope && typeof app?.keymap?.popScope === "function") {
        try {
          app.keymap.popScope(modalScope);
        } catch {}
        modalScope = null;
      }
      backdrop.remove();
      if (activeModalClose === close) {
        activeModalClose = null;
      }
      if (activeDialogEl === dialog) {
        activeDialogEl = null;
      }
      if (restoreFocus && focusReturnTarget && focusReturnTarget.isConnected) {
        focusReturnTarget.focus();
      }
    };

    const handleEscape = (e) => {
      if (e && (e.key !== "Escape" || e.isComposing)) return false;
      if (e) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") {
          e.stopImmediatePropagation();
        }
      }
      if (typeof activePopoverClose === "function") {
        activePopoverClose({ restoreFocus: true });
        return true;
      }
      close({ restoreFocus: true });
      return true;
    };

    const onWindowKeyDown = (e) => {
      if (e.key === "Escape") {
        handleEscape(e);
      }
    };

    const onDialogKeyDown = (e) => {
      if (e.key === "Tab" && typeof activePopoverClose !== "function") {
        const focusables = getModalFocusables(dialog);
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !focusables.includes(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !focusables.includes(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    activeModalClose = close;
    activeDialogEl = dialog;
    dialog.addEventListener("keydown", onDialogKeyDown, false);
    window.addEventListener("keydown", onWindowKeyDown, { capture: true });

    if (ObsidianScope && typeof app?.keymap?.pushScope === "function") {
      try {
        modalScope = new ObsidianScope(app.scope);
        modalScope.register([], "Escape", (evt) => {
          handleEscape(evt);
          return false;
        });
        app.keymap.pushScope(modalScope);
      } catch {
        modalScope = null;
      }
    }

    backdrop.addEventListener("pointerdown", (e) => {
      if (Date.now() - popoverClosedAt < 100) {
        downOnBackdrop = false;
        return;
      }
      downOnBackdrop = e.target === backdrop;
    });
    backdrop.addEventListener("click", (e) => {
      if (downOnBackdrop && e.target === backdrop) {
        close({ restoreFocus: true });
      }
      downOnBackdrop = false;
    });
    closeBtn.addEventListener("click", () => close({ restoreFocus: true }));

    buildBody(form, { setError, close });
    form.appendChild(errorEl);
    form.appendChild(footer);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (submitting || closed) return;
      setError("");
      submitting = true;
      submitBtn.disabled = true;
      try {
        const shouldClose = await onSubmit({ setError, close });
        if (shouldClose !== false && !closed) {
          close({ restoreFocus: true });
        }
      } catch (err) {
        console.error("LifeOS modal submit error:", err);
        setError(err?.message || String(err));
      } finally {
        if (!closed) {
          submitting = false;
          submitBtn.disabled = false;
        }
      }
    });

    document.body.appendChild(backdrop);
  };

  const openTask = ({ defaultArea = "", defaultDest = "", invoker = null } = {}) => {
    let taskInput;
    const todayIso = getShiftedIsoDate(0);
    const activeProjects = getActiveProjectFiles();
    const hasProjects = activeProjects.length > 0;
    const destOptions = [
      { value: "__today__", label: "Today" },
      ...activeProjects.map((p) => ({ value: p.path, label: p.label, file: p.file, slug: p.slug }))
    ];

    let selectedDest =
      defaultDest && destOptions.some((opt) => opt.value === defaultDest)
        ? defaultDest
        : "__today__";
    const resolvedArea = resolveSphereOption(defaultArea);
    let selectedSphereSlug = resolvedArea ? resolvedArea.slug : "";
    let selectedPriorityLabel = "";
    let takeToday = true;
    let sphereField = null;
    let toggleWrap = null;
    let toggleCheckbox = null;

    const syncDestDependentUI = () => {
      const isToday = selectedDest === "__today__";
      if (sphereField) sphereField.hidden = !isToday;
      if (toggleWrap) toggleWrap.hidden = isToday;
    };

    openLifeosModal({
      title: "New Task",
      compact: true,
      submitLabel: "Add",
      footerMeta: hasProjects ? "" : "→ Today",
      invoker,
      buildBody: (form, { setError }) => {
        const field = document.createElement("div");
        field.className = "lifeos-modal-field";

        const taskInputId = `lifeos-task-input-${Date.now()}`;
        const labelEl = document.createElement("label");
        labelEl.className = "lifeos-modal-label";
        labelEl.htmlFor = taskInputId;
        labelEl.textContent = "Task";

        taskInput = document.createElement("input");
        taskInput.id = taskInputId;
        taskInput.type = "text";
        taskInput.className = "lifeos-modal-input";
        taskInput.placeholder = "What needs to be done?";
        taskInput.autocomplete = "off";
        taskInput.addEventListener("input", () => setError(""));

        field.appendChild(labelEl);
        field.appendChild(taskInput);
        form.appendChild(field);

        if (hasProjects) {
          form.appendChild(
            createChipGroup({
              label: "Destination",
              options: destOptions,
              initialValue: selectedDest,
              attrName: "sphere",
              showDot: true,
              onChange: (opt) => {
                selectedDest = opt.value;
                syncDestDependentUI();
              }
            })
          );
        }

        sphereField = createChipGroup({
          label: "Area",
          options: LIFEOS_SCHEMA.spheres.map((s) => ({
            value: s.slug,
            slug: s.slug,
            label: s.label
          })),
          initialValue: selectedSphereSlug,
          attrName: "sphere",
          showDot: true,
          allowDeselect: true,
          onChange: (opt) => {
            selectedSphereSlug = opt ? opt.slug : "";
          }
        });
        form.appendChild(sphereField);

        form.appendChild(
          createChipGroup({
            label: "Priority",
            options: LIFEOS_SCHEMA.priorities.map((p) => ({
              ...p,
              value: p.label,
              tooltip: `${p.label} — ${p.fullLabel}`
            })),
            initialValue: selectedPriorityLabel,
            attrName: "prio",
            showDot: false,
            allowDeselect: true,
            onChange: (opt) => {
              selectedPriorityLabel = opt ? opt.label : "";
            }
          })
        );

        toggleWrap = document.createElement("label");
        toggleWrap.className = "lifeos-modal-toggle";

        const toggleMain = document.createElement("span");
        toggleMain.className = "lifeos-modal-toggle-main";

        toggleCheckbox = document.createElement("input");
        toggleCheckbox.type = "checkbox";
        toggleCheckbox.className = "task-list-item-checkbox";
        toggleCheckbox.checked = takeToday;
        toggleCheckbox.addEventListener("change", () => {
          takeToday = Boolean(toggleCheckbox.checked);
        });

        const toggleLabel = document.createElement("span");
        toggleLabel.className = "lifeos-modal-toggle-label";
        toggleLabel.textContent = "Schedule for today";

        const toggleDate = document.createElement("span");
        toggleDate.className = "lifeos-modal-toggle-date";
        toggleDate.textContent = `⏳${todayIso}`;

        toggleMain.appendChild(toggleCheckbox);
        toggleMain.appendChild(toggleLabel);
        toggleWrap.appendChild(toggleMain);
        toggleWrap.appendChild(toggleDate);
        form.appendChild(toggleWrap);

        syncDestDependentUI();
        requestAnimationFrame(() => taskInput.focus());
      },
      onSubmit: async ({ setError }) => {
        const rawTask = String(taskInput.value || "").trim().replace(/\r?\n+/g, " ");
        const MANUAL_PRIO_RE = /^\[P([1-4])\](?!\()(?:\s+|$)/i;
        const taskBodyForValidation = rawTask
          .replace(/\s*⏳\s*\d{4}-\d{2}-\d{2}/g, "")
          .trim()
          .replace(MANUAL_PRIO_RE, "")
          .trim();
        if (!taskBodyForValidation) {
          setError("Enter task text.");
          taskInput.focus();
          return false;
        }

        const applySelectedPriority = (text) => {
          if (!selectedPriorityLabel) return text;
          const withoutManualPrio = text.replace(MANUAL_PRIO_RE, "").trim();
          return `[${selectedPriorityLabel}] ${withoutManualPrio}`;
        };

        const today = getShiftedIsoDate(0);

        if (selectedDest === "__today__") {
          let finalTask = applySelectedPriority(rawTask);
          if (selectedSphereSlug) {
            const existingTagRe = new RegExp(
              `(?:^|\\s)#${selectedSphereSlug}(?=$|\\s|[.,;:!?)])`,
              "i"
            );
            if (!existingTagRe.test(finalTask)) {
              finalTask = `${finalTask} #${selectedSphereSlug}`;
            }
          }
          const prioMatch = finalTask.match(MANUAL_PRIO_RE);
          const resolvedPrioRank = prioMatch ? Number(prioMatch[1]) : 0;
          const targetSection = resolvedPrioRank >= 3 ? "Extra" : "Tasks";
          const taskLine = `- [ ] ${finalTask}`;
          const { dailyFile, createdDaily } = await ensureTodayDailySingleOwner(today);
          await app.vault.process(dailyFile, (content) =>
            appendTaskToDailyContent(content, taskLine, targetSection)
          );
          new Notice(`Added to ${today} → ${targetSection}`, 2500);
          invalidateRhythmAndRefresh(createdDaily ? 280 : 160);
          return true;
        }

        const targetOpt = destOptions.find((opt) => opt.value === selectedDest);
        const projectFile = targetOpt?.file || app.vault.getAbstractFileByPath(selectedDest);
        if (!projectFile || "children" in projectFile) {
          setError("Selected project not found.");
          return false;
        }

        const cleanTask = applySelectedPriority(
          rawTask.replace(/\s*⏳\s*\d{4}-\d{2}-\d{2}/g, "").trim()
        );
        const taskLine = takeToday ? `- [ ] ${cleanTask} ⏳${today}` : `- [ ] ${cleanTask}`;
        await app.vault.process(projectFile, (content) => appendTaskToProjectContent(content, taskLine));
        const tc = app.plugins?.getPlugin("task-count")?.settings;
        if (!(tc?.enableTasksCount && tc?.autoTasksCount)) {
          await syncProjectTaskCount(projectFile);
        }
        new Notice(
          takeToday
            ? `Added to "${targetOpt?.label || projectFile.basename}" for today`
            : `Added to "${targetOpt?.label || projectFile.basename}"`,
          2500
        );
        invalidateRhythmAndRefresh(220);
        return true;
      }
    });
  };

  const openProject = ({ defaultArea = "", invoker = null } = {}) => {
    let titleInput;
    let getDueValue = () => "";
    let selectedArea = resolveSphereOption(defaultArea) || LIFEOS_SCHEMA.spheres[0];
    let selectedStatus = "Active";
    let selectedPriority = "High";

    openLifeosModal({
      title: "New Project",
      compact: false,
      submitLabel: "Create Project",
      invoker,
      buildBody: (form, { setError }) => {
        const titleField = document.createElement("div");
        titleField.className = "lifeos-modal-field";
        const projTitleId = `lifeos-project-title-${Date.now()}`;
        const titleLabel = document.createElement("label");
        titleLabel.className = "lifeos-modal-label";
        titleLabel.htmlFor = projTitleId;
        titleLabel.textContent = "Title";

        titleInput = document.createElement("input");
        titleInput.id = projTitleId;
        titleInput.type = "text";
        titleInput.className = "lifeos-modal-input";
        titleInput.placeholder = "Project title";
        titleInput.autocomplete = "off";
        titleInput.addEventListener("input", () => setError(""));

        titleField.appendChild(titleLabel);
        titleField.appendChild(titleInput);
        form.appendChild(titleField);

        form.appendChild(
          createChipGroup({
            label: "Area",
            options: LIFEOS_SCHEMA.spheres.map((s) => ({
              ...s,
              value: s.key
            })),
            initialValue: selectedArea.key,
            attrName: "sphere",
            showDot: true,
            onChange: (opt) => {
              selectedArea = opt;
            }
          })
        );

        form.appendChild(
          createChipGroup({
            label: "Status",
            options: LIFEOS_SCHEMA.projectStarterStatuses,
            initialValue: selectedStatus,
            attrName: "status",
            showDot: false,
            onChange: (opt) => {
              selectedStatus = opt.value;
            }
          })
        );

        const row = document.createElement("div");
        row.className = "lifeos-modal-row";

        row.appendChild(
          createChipGroup({
            label: "Priority",
            options: LIFEOS_SCHEMA.projectPriorities.map((p) => ({
              ...p,
              tooltip: `${p.label} — ${p.fullLabel}`
            })),
            initialValue: selectedPriority,
            attrName: "prio",
            showDot: false,
            onChange: (opt) => {
              selectedPriority = opt.value;
            }
          })
        );

        const duePicker = createDatePickerField({
          label: "Due Date",
          initialValue: ""
        });
        getDueValue = duePicker.getValue;
        row.appendChild(duePicker.field);
        form.appendChild(row);

        requestAnimationFrame(() => titleInput.focus());
      },
      onSubmit: async ({ setError, close }) => {
        const rawTitle = String(titleInput.value || "").trim();
        if (!rawTitle) {
          setError("Enter project title.");
          titleInput.focus();
          return false;
        }

        const safeTitle = sanitizeNoteTitle(rawTitle);
        if (!safeTitle) {
          setError("Invalid project title.");
          titleInput.focus();
          return false;
        }

        const folderPath = "02_Projects";
        const folder = await ensureFolder(folderPath);
        if (findDuplicateInFolder(folder, folderPath, safeTitle)) {
          setError(`Project "${safeTitle}" already exists.`);
          titleInput.focus();
          return false;
        }

        const rawDue = String(getDueValue() || "").trim();
        const dueValue = /^\d{4}-\d{2}-\d{2}$/.test(rawDue) ? rawDue : "";
        const today = getShiftedIsoDate(0);
        const displayTitle = rawTitle.replace(/\r?\n+/g, " ");

        const cssClassesLine = `cssclasses: [note-project, note-campaign, sphere-${selectedArea.slug}]`;

        const bodyLines = [
          "```dataviewjs",
          'await dv.view("99_Meta/Views/campaign-board");',
          "```",
          "",
          "## Tasks",
          "",
          "## Related Notes",
          "",
          "![[98_Bases/Related.base]]"
        ];

        const projectContent = [
          "---",
          "type: project",
          `title: "${escapeYamlString(displayTitle)}"`,
          `status: ${selectedStatus}`,
          `area: "${selectedArea.link}"`,
          `priority: ${selectedPriority}`,
          dueValue ? `due: ${dueValue}` : "due:",
          `cover: "${selectedArea.cover}"`,
          `created: ${today}`,
          "tasks_done: 0",
          "tasks_total: 0",
          "tasks_uncompleted: 0",
          cssClassesLine,
          "---",
          "",
          ...bodyLines
        ].join("\n");

        const createdFile = await app.vault.create(`${folderPath}/${safeTitle}.md`, projectContent);
        new Notice(`Project "${safeTitle}" created`, 2500);
        invalidateRhythmAndRefresh(200);
        close({ restoreFocus: false });
        await app.workspace.getLeaf(false).openFile(createdFile, { state: { mode: "preview" } });
        return false;
      }
    });
  };

  const isOpen = () => Boolean(activeModalClose);

  const destroy = () => {
    if (typeof activePopoverClose === "function") {
      try {
        activePopoverClose({ restoreFocus: false });
      } catch {}
    }
    if (typeof activeModalClose === "function") {
      try {
        activeModalClose({ restoreFocus: false });
      } catch {}
    }
    activePopoverClose = null;
    activeModalClose = null;
    activeDialogEl = null;
    for (const el of document.querySelectorAll(".lifeos-cal-popover, .lifeos-modal-backdrop")) {
      el.remove();
    }
  };

  window.__lifeosModals = {
    openTask,
    openProject,
    isOpen,
    destroy
  };
  window.__lifeos.modals = window.__lifeosModals;
  window.__lifeosOpenNewTaskModal = (opts) => window.__lifeosModals.openTask(opts);
})();

if (!window.__lifeosCommandsRegistered) {
  window.__lifeosCommandsRegistered = true;
  app.commands.addCommand({
    id: COMMAND_ID,
    name: "LifeOS: + New Task",
    callback: () => {
      if (typeof window.__lifeosModals?.openTask === "function") {
        window.__lifeosModals.openTask();
      } else {
        new Notice("Task modal is not initialized yet.", 3000);
      }
    }
  });
}

/* ==========================================================================
   LifeOS Shared Rhythm Service (window.__lifeosRhythm) + Area Hub Auto-Preview
   ========================================================================== */
(() => {
  const SPHERE_SLUGS = ["tech", "career", "health", "hobby", "life"];
  const PROGRESSION = LIFEOS_SCHEMA.progression;
  const RESONANCE_CAP = PROGRESSION.resonanceCap;

  const isTrackedPath = (p) => {
    const s = String(p || "");
    return (
      s.startsWith("02_Projects/") ||
      s.startsWith("03_Resources/") ||
      s.startsWith("04_Daily/")
    );
  };

  const resolvePageSphere = (page) =>
    resolveSphereFromAreaAndClasses(page?.area, page?.cssclasses);

  const createEmptySphereAccum = () => {
    const acc = {};
    for (const slug of SPHERE_SLUGS) {
      acc[slug] = { recentPtsRaw: 0, totalPtsRaw: 0, recentCount: 0, totalCount: 0 };
    }
    return acc;
  };

  const createEmptyAreaCounts = () => {
    const counts = {};
    for (const slug of SPHERE_SLUGS) {
      counts[slug] = { activeProjects: 0, openProjects: 0, resourcesCount: 0 };
    }
    return counts;
  };

  const getDvPlugin = () => app.plugins?.plugins?.dataview || null;
  const isDvIndexReady = () => {
    const dvPlugin = getDvPlugin();
    if (!dvPlugin?.api) return false;
    return dvPlugin.index ? dvPlugin.index.initialized === true : true;
  };

  if (typeof window.__lifeosRhythmCleanup === "function") {
    try {
      window.__lifeosRhythmCleanup();
    } catch {}
  }

  let cachedSnapshot = null;
  let dirty = true;
  let readyDispatched = false;
  let indexReadyRef = null;

  const invalidate = () => {
    dirty = true;
    cachedSnapshot = null;
    window.__lifeosRhythmCache = null;
    try {
      window.dispatchEvent(new CustomEvent("lifeos:rhythm-invalidated"));
    } catch {}
  };

  const computeSnapshot = () => {
    const todayKey = getShiftedIsoDate(0);
    const ready = isDvIndexReady();
    const pts28 = Array(28).fill(0);
    const allCounts28 = Array(28).fill(0);
    const daySpherePts28 = createEmptyDaySpheres28();
    const allDaySpheres28 = createEmptyDaySpheres28();
    const sphereAccum = createEmptySphereAccum();
    const areaCounts = createEmptyAreaCounts();

    const window28Dates = [];
    for (let offset = -27; offset <= 0; offset++) {
      window28Dates.push(getShiftedIsoDate(offset));
    }
    const window28Index = new Map(window28Dates.map((iso, idx) => [iso, idx]));
    const window14Set = new Set(window28Dates.slice(14));

    const dvApi = getDvPlugin()?.api;
    const p1CountByDate = new Map();
    const completedEntries = [];
    if (dvApi && ready) {
      const allProjectPages = dvApi.pages('"02_Projects"').where((p) => p.type === "project");
      const projectSphereLookup = new Map();

      for (const proj of allProjectPages) {
        const slug = resolvePageSphere(proj);
        const projBucket = slug && sphereAccum[slug] ? slug : "other";
        const projStatusNorm = String(proj.status || "").trim().toLowerCase();
        if (slug && areaCounts[slug]) {
          if (proj.status === "Active") {
            areaCounts[slug].activeProjects++;
          }
          if (!["done", "archived", "archive"].includes(projStatusNorm)) {
            areaCounts[slug].openProjects++;
          }
        }
        if (slug) {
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

        const isValidCompletedDate = (val) => {
          if (!val) return false;
          if (typeof val === "string") return /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
          if (typeof val.toFormat === "function" && val.isValid !== false) {
            return /^\d{4}-\d{2}-\d{2}$/.test(val.toFormat("yyyy-MM-dd"));
          }
          if (typeof val.toISODate === "function" && val.isValid !== false) {
            return /^\d{4}-\d{2}-\d{2}$/.test(String(val.toISODate() || ""));
          }
          if (val instanceof Date && !Number.isNaN(val.getTime())) return true;
          return /^\d{4}-\d{2}-\d{2}$/.test(String(val).trim());
        };
        const isProjXpEligible =
          proj.status === "Done" ||
          (proj.status === "Archived" && isValidCompletedDate(proj.completed));

        const projTasks = proj.file?.tasks ? Array.from(proj.file.tasks) : [];
        const projPath = String(proj.file?.path || "");
        let eligibleDone = 0;
        for (const t of projTasks) {
          const raw = String(t.text || "").trim();
          if (!raw) continue;
          const status = String(t.status || (t.completed ? "x" : " "));
          if (status !== "x" && status !== "X") continue;
          const doneDate = extractDateByIcon(raw, "✅");
          if (!(TASK_PRIO_PREFIX_RE.test(raw) && doneDate)) {
            eligibleDone++;
          }
          if (!doneDate || doneDate > todayKey) continue;
          completedEntries.push({
            raw,
            slug,
            effDate: doneDate,
            isProj: true,
            filePath: projPath,
            line: Number(t.line) || 0
          });
          const idx = window28Index.get(doneDate);
          if (idx !== undefined) {
            allCounts28[idx]++;
            allDaySpheres28[idx][projBucket]++;
          }
        }

        if (isProjXpEligible && slug && sphereAccum[slug]) {
          const pxp = PROGRESSION.projectXp || {};
          const minTasks = Number(pxp.minTasks) || 3;
          if (eligibleDone >= minTasks) {
            const stepWeight = Number(pxp.stepWeight) || 0.25;
            const baseCap = Number(pxp.baseCap) || 3.0;
            const multMap = pxp.multipliers || {};
            const prioRank = getPriorityRank(proj.priority);
            const prioKey =
              prioRank === 1
                ? "critical"
                : prioRank === 2
                  ? "high"
                  : prioRank === 3
                    ? "medium"
                    : prioRank === 4
                      ? "low"
                      : "medium";
            const mult = Number(multMap[prioKey]) || 1.0;
            const projXp = roundPts(Math.min(baseCap, eligibleDone * stepWeight) * mult);
            if (projXp > 0) {
              sphereAccum[slug].totalPtsRaw += projXp;
            }
          }
        }
      }

      const resourcePages = dvApi
        .pages('"03_Resources"')
        .where((p) => p.status !== "Archived" && p.status !== "Archive");
      for (const rp of resourcePages) {
        const slug = resolvePageSphere(rp);
        if (slug && areaCounts[slug]) areaCounts[slug].resourcesCount++;
      }

      const dailyPages = dvApi.pages('"04_Daily"');
      for (const dp of dailyPages) {
        const dm = String(dp.file?.name || "").match(/^(\d{4}-\d{2}-\d{2})$/);
        const dailyIso = dm ? dm[1] : "";
        const dailyPath = String(dp.file?.path || "");
        const tasks = dp.file?.tasks ? Array.from(dp.file.tasks) : [];
        for (const t of tasks) {
          const raw = String(t.text || "").trim();
          if (!raw) continue;
          const status = String(t.status || (t.completed ? "x" : " "));
          if (status !== "x" && status !== "X") continue;
          const effDate = extractDateByIcon(raw, "✅") || dailyIso;
          if (!effDate || effDate > todayKey) continue;
          const slug = resolveDailyTaskSphere(raw, projectSphereLookup);
          const dailyBucket = slug && sphereAccum[slug] ? slug : "other";
          completedEntries.push({
            raw,
            slug,
            effDate,
            isProj: false,
            filePath: dailyPath,
            line: Number(t.line) || 0
          });
          const idx = window28Index.get(effDate);
          if (idx !== undefined) {
            allCounts28[idx]++;
            allDaySpheres28[idx][dailyBucket]++;
          }
        }
      }

      completedEntries.sort((a, b) => {
        const aTagged = a.slug && sphereAccum[a.slug] ? 0 : 1;
        const bTagged = b.slug && sphereAccum[b.slug] ? 0 : 1;
        return (
          a.effDate.localeCompare(b.effDate) ||
          aTagged - bTagged ||
          a.filePath.localeCompare(b.filePath) ||
          a.line - b.line
        );
      });
      for (const entry of completedEntries) {
        const isP1 = isP1Task(entry.raw);
        const prevP1 = isP1 ? p1CountByDate.get(entry.effDate) || 0 : 0;
        const w = getEffectiveTaskWeight(entry.raw, prevP1);
        if (isP1) {
          p1CountByDate.set(entry.effDate, prevP1 + 1);
        }
        const bucket = entry.slug && sphereAccum[entry.slug] ? entry.slug : "other";
        const idx = window28Index.get(entry.effDate);
        if (idx !== undefined && w > 0) {
          pts28[idx] = roundPts(pts28[idx] + w);
          daySpherePts28[idx][bucket] = roundPts(daySpherePts28[idx][bucket] + w);
        }
        if (entry.slug && sphereAccum[entry.slug]) {
          sphereAccum[entry.slug].totalPtsRaw += w;
          sphereAccum[entry.slug].totalCount++;
          if (window14Set.has(entry.effDate)) {
            sphereAccum[entry.slug].recentPtsRaw += w;
            sphereAccum[entry.slug].recentCount++;
          }
        }
      }
    }

    const todayP1Done = p1CountByDate.get(todayKey) || 0;
    const sphereStats = {};
    const areas = {};
    for (const slug of SPHERE_SLUGS) {
      const a = sphereAccum[slug];
      const recentPts = roundPts(a.recentPtsRaw);
      const totalPts = roundPts(a.totalPtsRaw);
      const recentCount = a.recentCount;
      const totalCount = a.totalCount;
      sphereStats[slug] = { recentPts, totalPts, recentCount, totalCount };
      const lvlInfo = computeLevelInfo(totalPts);
      const fillRatio = Math.min(1, recentPts / RESONANCE_CAP);
      areas[slug] = {
        slug,
        recent: recentPts,
        total: totalPts,
        pts: totalPts,
        recentPts,
        totalPts,
        recentCount,
        totalCount,
        cap: RESONANCE_CAP,
        lv: lvlInfo.lv,
        maxLevel: lvlInfo.maxLevel,
        tier: lvlInfo.tier,
        nextLevelPts: lvlInfo.nextLevelPts,
        lvProgress: lvlInfo.lvProgress,
        fillRatio,
        activeProjects: areaCounts[slug].activeProjects,
        openProjects: areaCounts[slug].openProjects,
        resourcesCount: areaCounts[slug].resourcesCount
      };
    }

    return {
      schemaVersion: 5,
      ready,
      todayKey,
      todayP1Done,
      pts28,
      allCounts28,
      daySpherePts28,
      allDaySpheres28,
      sphereStats,
      areas
    };
  };

  const getSnapshot = ({ force = false } = {}) => {
    const todayKey = getShiftedIsoDate(0);
    if (!force && !dirty && cachedSnapshot && cachedSnapshot.todayKey === todayKey && cachedSnapshot.ready) {
      return cachedSnapshot;
    }
    const snap = computeSnapshot();
    if (snap.ready) {
      cachedSnapshot = snap;
      dirty = false;
    }
    return snap;
  };

  const getArea = (slug) => {
    const norm = String(slug || "").trim().toLowerCase();
    const snap = getSnapshot();
    const baseLvl = computeLevelInfo(0);
    return (
      snap.areas[norm] || {
        slug: norm,
        recent: 0,
        total: 0,
        pts: 0,
        recentPts: 0,
        totalPts: 0,
        recentCount: 0,
        totalCount: 0,
        cap: RESONANCE_CAP,
        lv: baseLvl.lv,
        maxLevel: baseLvl.maxLevel,
        tier: baseLvl.tier,
        nextLevelPts: baseLvl.nextLevelPts,
        lvProgress: baseLvl.lvProgress,
        fillRatio: 0,
        activeProjects: 0,
        openProjects: 0,
        resourcesCount: 0
      }
    );
  };

  const dispatchReadyOnce = () => {
    if (readyDispatched || !isDvIndexReady()) return;
    readyDispatched = true;
    invalidate();
    const snap = getSnapshot({ force: true });
    try {
      window.dispatchEvent(new CustomEvent("lifeos:rhythm-ready", { detail: snap }));
    } catch {}
  };

  const metaChangedRef = app.metadataCache.on("changed", (file) => {
    if (file && isTrackedPath(file.path)) invalidate();
  });
  const dvMetaChangedRef = app.metadataCache.on("dataview:metadata-change", (_type, file) => {
    if (file && isTrackedPath(file.path)) invalidate();
  });
  const vaultCreateRef = app.vault.on("create", (file) => {
    if (file && isTrackedPath(file.path)) invalidate();
  });
  const vaultDeleteRef = app.vault.on("delete", (file) => {
    if (file && isTrackedPath(file.path)) invalidate();
  });
  const vaultRenameRef = app.vault.on("rename", (file, oldPath) => {
    if ((file && isTrackedPath(file.path)) || isTrackedPath(oldPath)) invalidate();
  });

  window.__lifeosRhythm = {
    isReady: isDvIndexReady,
    invalidate,
    getSnapshot,
    getArea,
    computeLevelInfo,
    formatRingValue,
    formatPts
  };
  window.__lifeos.rhythm = window.__lifeosRhythm;

  if (!isDvIndexReady()) {
    indexReadyRef = app.metadataCache.on("dataview:index-ready", () => {
      if (indexReadyRef) {
        try {
          app.metadataCache.offref(indexReadyRef);
        } catch {}
        indexReadyRef = null;
      }
      dispatchReadyOnce();
    });
    app.workspace.onLayoutReady(() => {
      if (isDvIndexReady()) {
        if (indexReadyRef) {
          try {
            app.metadataCache.offref(indexReadyRef);
          } catch {}
          indexReadyRef = null;
        }
        dispatchReadyOnce();
      }
    });
  } else {
    dispatchReadyOnce();
  }

  window.__lifeosRhythmCleanup = () => {
    try { app.metadataCache.offref(metaChangedRef); } catch {}
    try { app.metadataCache.offref(dvMetaChangedRef); } catch {}
    try { app.vault.offref(vaultCreateRef); } catch {}
    try { app.vault.offref(vaultDeleteRef); } catch {}
    try { app.vault.offref(vaultRenameRef); } catch {}
    if (indexReadyRef) {
      try { app.metadataCache.offref(indexReadyRef); } catch {}
      indexReadyRef = null;
    }
  };

  /* Auto-Reading View for 01_Areas/*.md and 02_Projects/*.md (respects Ctrl+Click and manual Ctrl+E) */
  if (typeof window.__lifeosAreaAutoPreviewCleanup === "function") {
    try {
      window.__lifeosAreaAutoPreviewCleanup();
    } catch {}
  }

  const openedAreaPathByLeaf = new WeakMap();
  const isAutoPreviewPath = (path) =>
    typeof path === "string" &&
    (path.startsWith("01_Areas/") || path.startsWith("02_Projects/")) &&
    path.endsWith(".md");

  const enforceAreaPreviewForFile = (file) => {
    const mdLeaves = app.workspace.getLeavesOfType("markdown");
    for (const leaf of mdLeaves) {
      const leafPath = leaf.view?.file?.path || "";
      const prevPath = openedAreaPathByLeaf.get(leaf);
      if (prevPath && leafPath !== prevPath) {
        openedAreaPathByLeaf.delete(leaf);
      }
    }

    if (!file || !isAutoPreviewPath(file.path)) return;

    for (const leaf of mdLeaves) {
      if (leaf.view?.file?.path !== file.path) continue;
      if (openedAreaPathByLeaf.get(leaf) === file.path) continue;
      openedAreaPathByLeaf.set(leaf, file.path);
      const state = leaf.getViewState();
      if (state?.type === "markdown" && state.state?.mode !== "preview") {
        leaf.setViewState({
          ...state,
          state: { ...state.state, mode: "preview" }
        });
      }
    }
  };

  const fileOpenRef = app.workspace.on("file-open", (file) => {
    enforceAreaPreviewForFile(file);
  });
  const activeLeafRef = app.workspace.on("active-leaf-change", (leaf) => {
    enforceAreaPreviewForFile(leaf?.view?.file);
  });

  app.workspace.onLayoutReady(() => {
    for (const leaf of app.workspace.getLeavesOfType("markdown")) {
      const f = leaf.view?.file;
      if (f && isAutoPreviewPath(f.path)) {
        enforceAreaPreviewForFile(f);
      }
    }
  });

  window.__lifeosAreaAutoPreviewCleanup = () => {
    try { app.workspace.offref(fileOpenRef); } catch {}
    try { app.workspace.offref(activeLeafRef); } catch {}
  };
})();

/* ==========================================================================
   LifeOS Daily Sidebar Labels (04_Daily/YYYY-MM-DD.md -> "Tue · 01 Dec")
   ========================================================================== */
(() => {
  if (typeof window.__lifeosDailyNavCleanup === "function") {
    try {
      window.__lifeosDailyNavCleanup();
    } catch {}
  }

  const EN_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const DAILY_PATH_RE = /^04_Daily\/(\d{4})-(\d{2})-(\d{2})\.md$/;

  const formatDailySidebarLabel = (path) => {
    const m = String(path || "").match(DAILY_PATH_RE);
    if (!m) return "";
    const year = Number(m[1]);
    const monthIdx = Number(m[2]) - 1;
    const day = Number(m[3]);
    const d = new Date(year, monthIdx, day, 12, 0, 0, 0);
    if (d.getFullYear() !== year || d.getMonth() !== monthIdx || d.getDate() !== day) {
      return "";
    }
    const dow = EN_DAYS[d.getDay()];
    const dd = String(day).padStart(2, "0");
    const mon = EN_MONTHS[monthIdx];
    const currentYear = new Date().getFullYear();
    const yearSuffix = year !== currentYear ? ` '${String(year).slice(-2)}` : "";
    return `${dow} · ${dd} ${mon}${yearSuffix}`;
  };

  let debounceTimer = null;
  let observer = null;
  let observedContainer = null;

  const syncDailyNavLabels = () => {
    const titles = document.querySelectorAll('.nav-file-title[data-path^="04_Daily/"]');
    for (const titleEl of titles) {
      const contentEl = titleEl.querySelector(".nav-file-title-content");
      if (!contentEl) continue;
      const label = formatDailySidebarLabel(titleEl.getAttribute("data-path"));
      if (label) {
        if (contentEl.getAttribute("data-daily-label") !== label) {
          contentEl.setAttribute("data-daily-label", label);
        }
      } else if (contentEl.hasAttribute("data-daily-label")) {
        contentEl.removeAttribute("data-daily-label");
      }
    }
  };

  const scheduleSync = () => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      syncDailyNavLabels();
    }, 50);
  };

  const attachObserver = () => {
    const container =
      document.querySelector('.workspace-leaf-content[data-type="file-explorer"] .nav-files-container') ||
      document.querySelector('.workspace-leaf-content[data-type="file-explorer"]');
    if (!container) return;
    if (observer && observedContainer === container && container.isConnected) return;
    if (observer) {
      observer.disconnect();
      observer = null;
      observedContainer = null;
    }
    observer = new MutationObserver(() => {
      scheduleSync();
    });
    observer.observe(container, { childList: true, subtree: true });
    observedContainer = container;
  };

  const isDailyPath = (p) => String(p || "").startsWith("04_Daily/");

  const createRef = app.vault.on("create", (file) => {
    if (file && isDailyPath(file.path)) scheduleSync();
  });
  const renameRef = app.vault.on("rename", (file, oldPath) => {
    if ((file && isDailyPath(file.path)) || isDailyPath(oldPath)) scheduleSync();
  });
  const layoutRef = app.workspace.on("layout-change", () => {
    attachObserver();
    scheduleSync();
  });

  app.workspace.onLayoutReady(() => {
    attachObserver();
    syncDailyNavLabels();
  });

  window.__lifeosDailyNavCleanup = () => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (observer) {
      observer.disconnect();
      observer = null;
      observedContainer = null;
    }
    try { app.vault.offref(createRef); } catch {}
    try { app.vault.offref(renameRef); } catch {}
    try { app.workspace.offref(layoutRef); } catch {}
  };
})();

/* ==========================================================================
   LifeOS Daily Note Navigation Bar (.lifeos-daily-nav, non-editable DOM)
   ========================================================================== */
(() => {
  if (typeof window.__lifeosDailyBarCleanup === "function") {
    try {
      window.__lifeosDailyBarCleanup();
    } catch {}
  }

  const DAILY_PATH_RE = /^04_Daily\/(\d{4}-\d{2}-\d{2})\.md$/;
  let rafId = null;

  const computePrevNextIso = (isoDate) => {
    const m = String(isoDate || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const year = Number(m[1]);
    const monthIdx = Number(m[2]) - 1;
    const day = Number(m[3]);
    const base = new Date(year, monthIdx, day, 12, 0, 0, 0);
    if (base.getFullYear() !== year || base.getMonth() !== monthIdx || base.getDate() !== day) {
      return null;
    }
    const prevDate = new Date(base);
    prevDate.setDate(prevDate.getDate() - 1);
    const nextDate = new Date(base);
    nextDate.setDate(nextDate.getDate() + 1);
    return {
      prev: formatLocalIsoDate(prevDate),
      next: formatLocalIsoDate(nextDate)
    };
  };

  const countDailyTasks = (cache) => {
    const items = Array.isArray(cache?.listItems) ? cache.listItems : [];
    let total = 0;
    let done = 0;
    for (const item of items) {
      if (typeof item?.task === "string" && item.task !== "-") {
        total++;
        if (item.task === "x" || item.task === "X") {
          done++;
        }
      }
    }
    return { done, total };
  };

  const updateDailyProgressEl = (navEl, cache) => {
    const pill = navEl?.querySelector(".lifeos-daily-progress");
    if (!pill) return;
    const { done, total } = countDailyTasks(cache);
    if (total === 0) {
      pill.hidden = true;
      pill.classList.remove("is-complete");
      return;
    }
    pill.hidden = false;
    const nextText = "· " + done + "/" + total + " done";
    if (pill.textContent !== nextText) {
      pill.textContent = nextText;
    }
    pill.classList.toggle("is-complete", done === total);
  };

  const createDailyNavEl = () => {
    const navEl = document.createElement("div");
    navEl.className = "lifeos-daily-nav";

    const titleEl = document.createElement("div");
    titleEl.className = "lifeos-daily-title";
    const weekdayEl = document.createElement("span");
    weekdayEl.className = "lifeos-daily-weekday";
    const dateEl = document.createElement("span");
    dateEl.className = "lifeos-daily-date";
    const progressEl = document.createElement("span");
    progressEl.className = "lifeos-daily-progress";
    progressEl.hidden = true;
    titleEl.appendChild(weekdayEl);
    titleEl.appendChild(dateEl);
    titleEl.appendChild(progressEl);

    const groupEl = document.createElement("div");
    groupEl.className = "lifeos-daily-nav-group";

    const createBtn = (dir, label) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lifeos-daily-nav-btn";
      btn.setAttribute("data-nav-dir", dir);
      btn.textContent = label;
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const targetDate = btn.getAttribute("data-target-date");
        const sourcePath = navEl.getAttribute("data-daily-source") || "";
        if (!targetDate) return;
        const openInNewTab = e.ctrlKey || e.metaKey;
        if (openInNewTab) {
          app.workspace.openLinkText("04_Daily/" + targetDate, sourcePath, true);
          return;
        }
        const leafContent = btn.closest(".workspace-leaf-content");
        if (!leafContent) {
          app.workspace.openLinkText("04_Daily/" + targetDate, sourcePath, false);
          return;
        }
        if (leafContent.matches(".is-daily-switching")) return;
        leafContent.classList.add("is-daily-switching");
        setTimeout(async () => {
          try {
            await app.workspace.openLinkText("04_Daily/" + targetDate, sourcePath, false);
          } finally {
            requestAnimationFrame(() => {
              leafContent.classList.remove("is-daily-switching");
            });
          }
        }, 70);
      });
      return btn;
    };

    const todayBtn = createBtn("today", "Today");
    todayBtn.hidden = true;
    groupEl.appendChild(createBtn("prev", "← Yesterday"));
    groupEl.appendChild(todayBtn);
    groupEl.appendChild(createBtn("next", "Tomorrow →"));
    navEl.appendChild(titleEl);
    navEl.appendChild(groupEl);
    return navEl;
  };

  const updateDailyNavEl = (navEl, isoDate, filePath, prevIso, nextIso) => {
    if (navEl.getAttribute("data-daily-date") !== isoDate) {
      navEl.setAttribute("data-daily-date", isoDate);
    }
    if (navEl.getAttribute("data-daily-source") !== filePath) {
      navEl.setAttribute("data-daily-source", filePath);
    }
    const m =
      typeof window.moment === "function"
        ? window.moment(isoDate, "YYYY-MM-DD", true).locale("en")
        : null;
    const nextWeekday = m && m.isValid() ? m.format("dddd") : String(isoDate || "");
    const nextDate = m && m.isValid() ? m.format("D MMMM") : "";
    const weekdayEl = navEl.querySelector(".lifeos-daily-weekday");
    if (weekdayEl && weekdayEl.textContent !== nextWeekday) {
      weekdayEl.textContent = nextWeekday;
    }
    const dateEl = navEl.querySelector(".lifeos-daily-date");
    if (dateEl && dateEl.textContent !== nextDate) {
      dateEl.textContent = nextDate;
    }
    const prevBtn = navEl.querySelector('button[data-nav-dir="prev"]');
    if (prevBtn && prevBtn.getAttribute("data-target-date") !== prevIso) {
      prevBtn.setAttribute("data-target-date", prevIso);
    }
    const todayIso = formatLocalIsoDate(new Date());
    const todayBtn = navEl.querySelector('button[data-nav-dir="today"]');
    if (todayBtn) {
      todayBtn.hidden = isoDate === todayIso;
      if (todayBtn.getAttribute("data-target-date") !== todayIso) {
        todayBtn.setAttribute("data-target-date", todayIso);
      }
    }
    const nextBtn = navEl.querySelector('button[data-nav-dir="next"]');
    if (nextBtn && nextBtn.getAttribute("data-target-date") !== nextIso) {
      nextBtn.setAttribute("data-target-date", nextIso);
    }
    const file = app.vault.getAbstractFileByPath(filePath);
    const cache = file && !("children" in file) ? app.metadataCache.getFileCache(file) : null;
    updateDailyProgressEl(navEl, cache);
  };

  const mountDailyNavInHost = (hostEl, mode, isoDate, filePath, prevIso, nextIso) => {
    if (!hostEl || hostEl.closest(".popover, .hover-popover")) return;

    const existing = Array.from(hostEl.querySelectorAll(":scope > .lifeos-daily-nav"));
    let navEl = existing[0] || null;
    for (let i = 1; i < existing.length; i++) {
      existing[i].remove();
    }
    if (
      navEl &&
      (!navEl.querySelector(".lifeos-daily-title") ||
        !navEl.querySelector(".lifeos-daily-progress") ||
        !navEl.querySelector(".lifeos-daily-nav-group") ||
        !navEl.querySelector('button[data-nav-dir="today"]'))
    ) {
      navEl.remove();
      navEl = null;
    }
    if (!navEl) {
      navEl = createDailyNavEl();
    }
    updateDailyNavEl(navEl, isoDate, filePath, prevIso, nextIso);

    if (mode === "live") {
      const inlineTitle = hostEl.querySelector(":scope > .inline-title");
      if (inlineTitle) {
        if (inlineTitle.nextElementSibling !== navEl) {
          inlineTitle.after(navEl);
        }
        return;
      }
      const cmContentAnchor =
        hostEl.querySelector(":scope > .cm-contentContainer") ||
        hostEl.querySelector(":scope > .cm-content");
      if (cmContentAnchor) {
        if (navEl.nextElementSibling !== cmContentAnchor) {
          hostEl.insertBefore(navEl, cmContentAnchor);
        }
        return;
      }
      if (hostEl.firstElementChild !== navEl) {
        hostEl.prepend(navEl);
      }
      return;
    }

    const previewAnchor =
      hostEl.querySelector(":scope > .mod-header") ||
      hostEl.querySelector(":scope > .inline-title") ||
      hostEl.querySelector(":scope > .markdown-preview-pusher");
    if (previewAnchor) {
      if (previewAnchor.nextElementSibling !== navEl) {
        previewAnchor.after(navEl);
      }
      return;
    }
    if (hostEl.firstElementChild !== navEl) {
      hostEl.prepend(navEl);
    }
  };

  const removeDailyNavInView = (viewEl) => {
    if (!viewEl) return;
    const stale = viewEl.querySelectorAll(".lifeos-daily-nav");
    for (const el of stale) {
      el.remove();
    }
  };

  const syncLeafDailyNav = (leaf) => {
    const viewEl = leaf?.view?.containerEl;
    if (!viewEl || viewEl.closest(".popover, .hover-popover")) return;
    const file = leaf.view?.file;
    const filePath = typeof file?.path === "string" ? file.path : "";
    const match = filePath.match(DAILY_PATH_RE);
    if (!match) {
      removeDailyNavInView(viewEl);
      return;
    }
    const isoDate = match[1];
    const adj = computePrevNextIso(isoDate);
    if (!adj) {
      removeDailyNavInView(viewEl);
      return;
    }

    const cmSizer = viewEl.querySelector(".markdown-source-view.mod-cm6 .cm-sizer");
    if (cmSizer) {
      mountDailyNavInHost(cmSizer, "live", isoDate, filePath, adj.prev, adj.next);
    }
    const previewSizer = viewEl.querySelector(".markdown-preview-view > .markdown-preview-sizer");
    if (previewSizer) {
      mountDailyNavInHost(previewSizer, "preview", isoDate, filePath, adj.prev, adj.next);
    }
  };

  const syncAllDailyNavBars = () => {
    const mdLeaves = app.workspace.getLeavesOfType("markdown");
    for (const leaf of mdLeaves) {
      syncLeafDailyNav(leaf);
    }
  };

  const scheduleDailyBarSync = () => {
    syncAllDailyNavBars();
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = null;
      syncAllDailyNavBars();
    });
  };

  const activeLeafRef = app.workspace.on("active-leaf-change", () => {
    scheduleDailyBarSync();
  });
  const layoutChangeRef = app.workspace.on("layout-change", () => {
    scheduleDailyBarSync();
  });
  const fileOpenRef = app.workspace.on("file-open", () => {
    scheduleDailyBarSync();
  });
  const metaChangedRef = app.metadataCache.on("changed", (file, _data, cache) => {
    const changedPath = typeof file?.path === "string" ? file.path : "";
    if (!DAILY_PATH_RE.test(changedPath)) return;
    const navEls = document.querySelectorAll(".lifeos-daily-nav");
    for (const navEl of navEls) {
      if (navEl.getAttribute("data-daily-source") === changedPath) {
        updateDailyProgressEl(navEl, cache);
      }
    }
  });

  app.workspace.onLayoutReady(() => {
    scheduleDailyBarSync();
  });

  window.__lifeosDailyBarCleanup = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    try { app.workspace.offref(activeLeafRef); } catch {}
    try { app.workspace.offref(layoutChangeRef); } catch {}
    try { app.workspace.offref(fileOpenRef); } catch {}
    try { app.metadataCache.offref(metaChangedRef); } catch {}
    for (const el of document.querySelectorAll(".lifeos-daily-nav")) {
      el.remove();
    }
  };
})();
-%>
