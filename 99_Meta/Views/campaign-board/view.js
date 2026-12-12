const SVG_NS = "http://www.w3.org/2000/svg";
const STORAGE_KEY = "lifeos_campaign_ui_v1";
const MAX_STORAGE_ENTRIES = 50;

const cur = dv.current();
if (!cur || !cur.file) {
  return;
}

const filePath = String(cur.file.path || "");
const tfile = app.vault.getAbstractFileByPath(filePath);
if (!tfile || "children" in tfile) {
  return;
}

const isHoverPopover = Boolean(dv.container.closest(".popover.hover-popover"));
const isLivePreview =
  !isHoverPopover &&
  Boolean(dv.container.closest(".markdown-source-view")) &&
  !dv.container.closest(".internal-embed");
const PLACEHOLDER_GOAL = "Brief project goal and completion criteria.";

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

const findFrontmatterEnd = (lines) => {
  if (lines[0] !== "---") return -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i] === "---" || lines[i] === "...") {
      return i;
    }
  }
  return -1;
};

const parseTaskTitleAndInst = (rawBody) => {
  const text = String(rawBody || "").trim();
  const boldSep = text.match(/^\*\*(.+?)\*\*\s*(?:—|–|--)\s*(.+)$/);
  if (boldSep) {
    return { title: boldSep[1].trim(), instruction: boldSep[2].trim() };
  }
  const boldOnly = text.match(/^\*\*(.+?)\*\*\s*$/);
  if (boldOnly) {
    return { title: boldOnly[1].trim(), instruction: "" };
  }
  const boldRest = text.match(/^\*\*(.+?)\*\*\s+(.+)$/);
  if (boldRest) {
    return { title: boldRest[1].trim(), instruction: boldRest[2].trim() };
  }
  const plainSep = text.match(/^(.+?)\s+—\s+(.+)$/);
  if (plainSep) {
    return { title: plainSep[1].trim(), instruction: plainSep[2].trim() };
  }
  return { title: text, instruction: "" };
};

const stripFrontmatter = (raw) => {
  const str = String(raw || "");
  const lines = str.split(/\r?\n/);
  const fmEnd = findFrontmatterEnd(lines);
  if (fmEnd === -1) return str;
  return lines.slice(fmEnd + 1).join("\n");
};

const isIgnoredIntroLine = (trimmed) =>
  !trimmed ||
  trimmed === PLACEHOLDER_GOAL ||
  trimmed.startsWith("#") ||
  trimmed.startsWith(">") ||
  trimmed.startsWith("-") ||
  trimmed.startsWith("*") ||
  trimmed.startsWith("+") ||
  trimmed.startsWith("![[") ||
  /^(?:\d+\.|---|\||<!--)/.test(trimmed);

const parseCampaignMarkdown = (rawContent) => {
  const lines = String(rawContent || "").split(/\r?\n/);
  const fmEnd = findFrontmatterEnd(lines);
  const fence = createFenceTracker();

  let introGoal = "";
  let introStopped = false;
  let tasksStartIdx = -1;
  let tasksEndIdx = lines.length;

  for (let i = fmEnd + 1; i < lines.length; i++) {
    const line = lines[i];
    if (!introStopped && /^\s*(?:`{3,}|~{3,})\s*dataviewjs\b/i.test(line)) {
      introStopped = true;
    }
    if (fence.check(line)) continue;
    if (fence.isInFence()) continue;
    if (tasksStartIdx === -1) {
      if (/^##\s+Tasks\s*$/i.test(line)) {
        tasksStartIdx = i;
        introStopped = true;
        continue;
      }
      if (/^#{1,6}\s/.test(line)) {
        introStopped = true;
        continue;
      }
      if (!introStopped && !introGoal) {
        const trimmed = line.trim();
        if (!isIgnoredIntroLine(trimmed)) {
          introGoal = trimmed;
        }
      }
    } else if (/^#{1,2}\s/.test(line)) {
      tasksEndIdx = i;
      break;
    }
  }

  const phases = [];
  const phaseMap = new Map();
  const ensurePhase = (name) => {
    const clean = String(name || "General").trim() || "General";
    if (!phaseMap.has(clean)) {
      const entry = {
        name: clean,
        idx: phases.length,
        done: 0,
        open: 0,
        dropped: 0,
        activeTotal: 0,
        items: []
      };
      phases.push(entry);
      phaseMap.set(clean, entry);
    }
    return phaseMap.get(clean);
  };

  const items = [];
  let doneCount = 0;
  let openCount = 0;
  let droppedCount = 0;

  if (tasksStartIdx !== -1) {
    fence.reset();
    let currentPhaseName = "";

    for (let i = tasksStartIdx + 1; i < tasksEndIdx; i++) {
      const line = lines[i];
      if (fence.check(line)) continue;
      if (fence.isInFence()) continue;

      const h3 = line.match(/^###\s+(.+?)\s*$/);
      if (h3) {
        currentPhaseName = h3[1].trim();
        ensurePhase(currentPhaseName);
        continue;
      }

      const tm = line.match(/^([-*+])\s+\[(.)\]\s+(.*)$/);
      if (!tm) continue;

      const statusChar = tm[2];
      const rawBody = tm[3];
      const state =
        statusChar === "x" || statusChar === "X"
          ? "done"
          : statusChar === "-"
            ? "dropped"
            : "open";

      const phaseEntry = ensurePhase(currentPhaseName || "General");
      const { title, instruction } = parseTaskTitleAndInst(rawBody);

      let noteLineIdx = -1;
      let noteText = "";
      let noteRawLine = "";
      for (let j = i + 1; j < tasksEndIdx; j++) {
        const sub = lines[j];
        if (!sub.trim()) break;
        if (!/^(?:\t| {2,})/.test(sub)) break;
        const nm = sub.match(/^(\s*)([-*+])\s+Note:\s*(.*)$/i);
        if (nm) {
          noteLineIdx = j;
          noteText = nm[3].trim();
          noteRawLine = sub;
          break;
        }
      }

      const item = {
        lineIdx: i,
        rawLine: line,
        bullet: tm[1],
        statusChar,
        state,
        rawBody,
        title,
        instruction,
        phase: phaseEntry.name,
        phaseIdx: phaseEntry.idx,
        noteLineIdx,
        noteText,
        noteRawLine
      };

      items.push(item);
      phaseEntry.items.push(item);
      if (state === "done") {
        doneCount++;
        phaseEntry.done++;
        phaseEntry.activeTotal++;
      } else if (state === "dropped") {
        droppedCount++;
        phaseEntry.dropped++;
      } else {
        openCount++;
        phaseEntry.open++;
        phaseEntry.activeTotal++;
      }
    }
  }

  const activeTotal = doneCount + openCount;
  const pct = activeTotal > 0 ? Math.round((doneCount / activeTotal) * 100) : 0;

  return {
    introGoal,
    tasksStartIdx,
    tasksEndIdx,
    phases,
    items,
    doneCount,
    openCount,
    droppedCount,
    activeTotal,
    pct
  };
};

const createSvgIcon = (kind) => {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "cb-ico");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("width", "14");
  svg.setAttribute("height", "14");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.6");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  const addPath = (d) => {
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", d);
    svg.appendChild(p);
  };

  if (kind === "check") {
    addPath("M3.2 8.4L6.4 11.6L12.8 4.8");
  } else if (kind === "drop") {
    addPath("M3.5 8h9");
  } else if (kind === "restore") {
    addPath("M3.5 7.5A4.5 4.5 0 1 1 5 11.2");
    addPath("M3.5 4.2v3.3h3.3");
  } else if (kind === "note") {
    addPath("M3 3.5h10v9H6.5L3 14v-10.5z");
    addPath("M5.5 6.8h5");
    addPath("M5.5 9.4h3.5");
  } else if (kind === "search") {
    const c = document.createElementNS(SVG_NS, "circle");
    c.setAttribute("cx", "7");
    c.setAttribute("cy", "7");
    c.setAttribute("r", "4.3");
    svg.appendChild(c);
    addPath("M10.4 10.4L13.5 13.5");
  } else if (kind === "plus") {
    addPath("M8 3.2v9.6");
    addPath("M3.2 8h9.6");
  } else if (kind === "import") {
    addPath("M8 2.8v7");
    addPath("M5.2 7.2L8 10l2.8-2.8");
    addPath("M3 11.5v1.5h10v-1.5");
  }
  return svg;
};

const appendFormattedText = (parentEl, text, sourcePath) => {
  const src = String(text || "");
  if (!src) return;
  const tokenRe = /`([^`]+)`|\[([^\]]+)\]\((https?:\/\/(?:[^\s()]|\([^\s()]*\))+)\)|\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|(https?:\/\/(?:[^\s<>()]|\([^\s<>()]*\))+)|\*\*(.+?)\*\*/g;
  let lastIdx = 0;
  let m;
  while ((m = tokenRe.exec(src)) !== null) {
    if (m.index > lastIdx) {
      parentEl.appendChild(document.createTextNode(src.slice(lastIdx, m.index)));
    }
    if (m[1] !== undefined) {
      const code = document.createElement("code");
      code.className = "cb-code";
      code.textContent = m[1];
      parentEl.appendChild(code);
    } else if (m[2] !== undefined && m[3] !== undefined) {
      const a = document.createElement("a");
      a.className = "external-link cb-link";
      a.href = m[3];
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = m[2];
      parentEl.appendChild(a);
    } else if (m[4] !== undefined) {
      const target = m[4].trim();
      const label = (m[5] || target.split("/").pop() || target).trim();
      const a = document.createElement("a");
      a.className = "internal-link cb-link";
      a.setAttribute("data-href", target);
      a.href = target;
      a.textContent = label;
      a.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        app.workspace.openLinkText(target, sourcePath, e.ctrlKey || e.metaKey);
      });
      parentEl.appendChild(a);
    } else if (m[6] !== undefined) {
      let url = m[6];
      let trailing = "";
      while (/[.,;:!?]$/.test(url)) {
        trailing = url.slice(-1) + trailing;
        url = url.slice(0, -1);
      }
      const a = document.createElement("a");
      a.className = "external-link cb-link";
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = url;
      parentEl.appendChild(a);
      if (trailing) {
        parentEl.appendChild(document.createTextNode(trailing));
      }
    } else if (m[7] !== undefined) {
      const strong = document.createElement("strong");
      strong.textContent = m[7];
      parentEl.appendChild(strong);
    }
    lastIdx = tokenRe.lastIndex;
  }
  if (lastIdx < src.length) {
    parentEl.appendChild(document.createTextNode(src.slice(lastIdx)));
  }
};

const readUiStore = () => {
  const mem = (window.__lifeosCampaignUI = window.__lifeosCampaignUI || {});
  try {
    const raw = window.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return { ...mem };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return { ...parsed, ...mem };
    }
  } catch {}
  return { ...mem };
};

const writeUiState = (path, state) => {
  const nextEntry = {
    phase: String(state.phase || "all"),
    hideDone: Boolean(state.hideDone),
    showDropped: Boolean(state.showDropped)
  };
  const mem = (window.__lifeosCampaignUI = window.__lifeosCampaignUI || {});
  delete mem[path];
  mem[path] = nextEntry;

  const store = readUiStore();
  delete store[path];
  store[path] = nextEntry;
  const keys = Object.keys(store);
  while (keys.length > MAX_STORAGE_ENTRIES) {
    const oldest = keys.shift();
    if (oldest) {
      delete store[oldest];
      delete mem[oldest];
    }
  }
  try {
    window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {}
};

const loadUiState = (path, phases) => {
  const store = readUiStore();
  const saved = store[path] || {};
  const phaseNames = new Set(phases.map((p) => p.name));
  const savedPhase = typeof saved.phase === "string" ? saved.phase : "all";
  return {
    phase: savedPhase !== "all" && phaseNames.has(savedPhase) ? savedPhase : "all",
    hideDone: Boolean(saved.hideDone),
    showDropped: Boolean(saved.showDropped)
  };
};

const withFileLock = (path, fn) => {
  const locks = (window.__lifeosCampaignLocks = window.__lifeosCampaignLocks || new Map());
  const prev = locks.get(path) || Promise.resolve();
  let next;
  next = prev
    .catch(() => {})
    .then(fn)
    .finally(() => {
      if (locks.get(path) === next) {
        locks.delete(path);
      }
    });
  locks.set(path, next);
  return next;
};

const locateTaskLineInLines = (lines, item) => {
  if (
    Number.isInteger(item.lineIdx) &&
    item.lineIdx >= 0 &&
    item.lineIdx < lines.length &&
    lines[item.lineIdx] === item.rawLine
  ) {
    return item.lineIdx;
  }

  const fmEnd = findFrontmatterEnd(lines);
  const fence = createFenceTracker();
  let tasksStart = -1;
  let tasksEnd = lines.length;
  for (let i = fmEnd + 1; i < lines.length; i++) {
    if (fence.check(lines[i])) continue;
    if (fence.isInFence()) continue;
    if (tasksStart === -1) {
      if (/^##\s+Tasks\s*$/i.test(lines[i])) {
        tasksStart = i;
      }
    } else if (/^#{1,2}\s/.test(lines[i])) {
      tasksEnd = i;
      break;
    }
  }
  if (tasksStart === -1) return -1;

  fence.reset();
  let currentPhase = "General";
  const samePhaseMatches = [];
  const allMatches = [];
  for (let i = tasksStart + 1; i < tasksEnd; i++) {
    if (fence.check(lines[i])) continue;
    if (fence.isInFence()) continue;
    const h3 = lines[i].match(/^###\s+(.+?)\s*$/);
    if (h3) {
      currentPhase = h3[1].trim() || "General";
      continue;
    }
    if (lines[i] === item.rawLine) {
      allMatches.push(i);
      if (currentPhase === item.phase) {
        samePhaseMatches.push(i);
      }
    }
  }

  if (samePhaseMatches.length === 1) return samePhaseMatches[0];
  if (allMatches.length === 1) return allMatches[0];
  return -1;
};

const findLeafForContainer = (containerEl) => {
  const leafEl = containerEl.closest(".workspace-leaf");
  const mdLeaves = app.workspace.getLeavesOfType("markdown");
  for (const leaf of mdLeaves) {
    if (leafEl && leaf.containerEl === leafEl) return leaf;
  }
  for (const leaf of mdLeaves) {
    if (leaf.view?.file?.path === filePath) return leaf;
  }
  return null;
};

const syncTaskCountIfNeeded = async () => {
  const tc = app.plugins?.getPlugin("task-count")?.settings;
  if (!(tc?.enableTasksCount && tc?.autoTasksCount)) {
    await window.__lifeos?.ops?.syncProjectTaskCount?.(tfile);
  }
};

const initialRaw = await app.vault.read(tfile);
const initialData = parseCampaignMarkdown(initialRaw);
const campaignTitle = String(cur.title || tfile.basename || "Campaign").trim();

dv.container.textContent = "";

/* Mode 1: Hover Preview (read-only compact summary, zero mutation handlers or listeners) */
if (isHoverPopover) {
  const board = document.createElement("div");
  board.className = "cb-board cb-board--popover";

  const head = document.createElement("div");
  head.className = "cb-cockpit";

  const topRow = document.createElement("div");
  topRow.className = "cb-cockpit-top";

  const titleWrap = document.createElement("div");
  titleWrap.className = "cb-title-wrap";
  const h = document.createElement("div");
  h.className = "cb-title";
  h.textContent = campaignTitle;
  titleWrap.appendChild(h);
  if (initialData.introGoal) {
    const g = document.createElement("div");
    g.className = "cb-goal";
    appendFormattedText(g, initialData.introGoal, filePath);
    titleWrap.appendChild(g);
  }
  topRow.appendChild(titleWrap);

  const stats = document.createElement("div");
  stats.className = "cb-stats";
  const statMain = document.createElement("span");
  statMain.className = "cb-stat-main";
  statMain.textContent = `${initialData.doneCount}/${initialData.activeTotal} · ${initialData.pct}%`;
  stats.appendChild(statMain);
  if (initialData.droppedCount > 0) {
    const statDrop = document.createElement("span");
    statDrop.className = "cb-stat-drop";
    statDrop.textContent = `${initialData.droppedCount} dropped`;
    stats.appendChild(statDrop);
  }
  topRow.appendChild(stats);
  head.appendChild(topRow);

  const barTrack = document.createElement("div");
  barTrack.className = "cb-progress-track";
  const barFill = document.createElement("div");
  barFill.className = "cb-progress-fill";
  barFill.style.setProperty("--cb-pct", `${initialData.pct}%`);
  barTrack.appendChild(barFill);
  head.appendChild(barTrack);

  if (initialData.phases.length > 0) {
    const strip = document.createElement("div");
    strip.className = "cb-phase-strip";
    for (const ph of initialData.phases) {
      const chip = document.createElement("span");
      chip.className = "cb-phase-mini";
      chip.dataset.phaseIdx = String(ph.idx % 5);
      const nEl = document.createElement("span");
      nEl.className = "cb-phase-mini-name";
      nEl.textContent = ph.name;
      const cEl = document.createElement("span");
      cEl.className = "cb-phase-mini-count";
      cEl.textContent = `${ph.done}/${ph.activeTotal}`;
      chip.appendChild(nEl);
      chip.appendChild(cEl);
      strip.appendChild(chip);
    }
    head.appendChild(strip);
  }

  board.appendChild(head);
  dv.container.appendChild(board);
  return;
}

/* Mode 2: Live Preview (compact 1-line stub + 1-click Open Board button) */
if (isLivePreview) {
  const stub = document.createElement("div");
  stub.className = "cb-stub";

  const info = document.createElement("span");
  info.className = "cb-stub-info";
  const dropSuffix = initialData.droppedCount > 0 ? ` · ${initialData.droppedCount} dropped` : "";
  info.textContent = `Campaign Board · ${initialData.doneCount}/${initialData.activeTotal} (${initialData.pct}%)${dropSuffix}`;

  const openBtn = document.createElement("button");
  openBtn.type = "button";
  openBtn.className = "cb-stub-btn";
  openBtn.textContent = "Open Board";
  openBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const leaf = findLeafForContainer(dv.container);
    if (!leaf) return;
    const st = leaf.getViewState();
    if (st?.type === "markdown") {
      leaf.setViewState({
        ...st,
        state: { ...st.state, mode: "preview" }
      });
    }
  });

  stub.appendChild(info);
  stub.appendChild(openBtn);
  dv.container.appendChild(stub);
  return;
}

/* Mode 3: Reading View (full interactive Campaign Board) */
const previewViewEl = dv.container.closest(".markdown-preview-view");

let lastRawContent = initialRaw;
let data = initialData;
let uiState = loadUiState(filePath, data.phases);
let searchQuery = "";
let editingLineIdx = -1;
let editingGoal = false;
let addPanelOpen = false;
let importPanelOpen = false;
let localWriteInFlight = false;
let pendingExternalRefresh = false;

const board = document.createElement("div");
board.className = "cb-board";

/* Persistent structural slots so search input & scroll never lose state on re-render */
const cockpitEl = document.createElement("section");
cockpitEl.className = "cb-cockpit";

const toolbarEl = document.createElement("div");
toolbarEl.className = "cb-toolbar";

const tabsEl = document.createElement("div");
tabsEl.className = "cb-tabs";
tabsEl.setAttribute("role", "tablist");
tabsEl.setAttribute("aria-label", "Campaign phases");

const controlsEl = document.createElement("div");
controlsEl.className = "cb-controls";

const searchWrap = document.createElement("div");
searchWrap.className = "cb-search-wrap";
const searchIconWrap = document.createElement("span");
searchIconWrap.className = "cb-search-ico";
searchIconWrap.appendChild(createSvgIcon("search"));
const searchInput = document.createElement("input");
searchInput.type = "search";
searchInput.className = "cb-search";
searchInput.placeholder = "Filter items...";
searchInput.setAttribute("aria-label", "Filter campaign items");
searchInput.autocomplete = "off";
const searchClearBtn = document.createElement("button");
searchClearBtn.type = "button";
searchClearBtn.className = "cb-search-clear";
searchClearBtn.textContent = "×";
searchClearBtn.setAttribute("aria-label", "Clear filter");
searchClearBtn.hidden = true;
searchWrap.appendChild(searchIconWrap);
searchWrap.appendChild(searchInput);
searchWrap.appendChild(searchClearBtn);

const hideDoneBtn = document.createElement("button");
hideDoneBtn.type = "button";
hideDoneBtn.className = "cb-toggle-btn";
hideDoneBtn.textContent = "Hide done";

const addToggleBtn = document.createElement("button");
addToggleBtn.type = "button";
addToggleBtn.className = "cb-add-btn";
addToggleBtn.appendChild(createSvgIcon("plus"));
const addToggleLbl = document.createElement("span");
addToggleLbl.textContent = "Add";
addToggleBtn.appendChild(addToggleLbl);

const importToggleBtn = document.createElement("button");
importToggleBtn.type = "button";
importToggleBtn.className = "cb-import-btn";
importToggleBtn.appendChild(createSvgIcon("import"));
const importToggleLbl = document.createElement("span");
importToggleLbl.textContent = "Import";
importToggleBtn.appendChild(importToggleLbl);

controlsEl.appendChild(searchWrap);
controlsEl.appendChild(hideDoneBtn);
controlsEl.appendChild(addToggleBtn);
controlsEl.appendChild(importToggleBtn);

toolbarEl.appendChild(tabsEl);
toolbarEl.appendChild(controlsEl);

const addPanelEl = document.createElement("form");
addPanelEl.className = "cb-add-panel";
addPanelEl.hidden = true;

const addTitleInput = document.createElement("input");
addTitleInput.type = "text";
addTitleInput.className = "cb-add-input cb-add-title";
addTitleInput.placeholder = "Item title";
addTitleInput.autocomplete = "off";

const addInstInput = document.createElement("input");
addInstInput.type = "text";
addInstInput.className = "cb-add-input cb-add-inst";
addInstInput.placeholder = "Instruction or details (optional)";
addInstInput.autocomplete = "off";

const addPhaseSelect = document.createElement("select");
addPhaseSelect.className = "cb-add-phase";
addPhaseSelect.setAttribute("aria-label", "Target phase");

const addActionsWrap = document.createElement("div");
addActionsWrap.className = "cb-add-actions";
const addSubmitBtn = document.createElement("button");
addSubmitBtn.type = "submit";
addSubmitBtn.className = "cb-btn-primary";
addSubmitBtn.textContent = "Add item";
const addCancelBtn = document.createElement("button");
addCancelBtn.type = "button";
addCancelBtn.className = "cb-btn-ghost";
addCancelBtn.textContent = "Cancel";
addActionsWrap.appendChild(addSubmitBtn);
addActionsWrap.appendChild(addCancelBtn);

addPanelEl.appendChild(addTitleInput);
addPanelEl.appendChild(addInstInput);
addPanelEl.appendChild(addPhaseSelect);
addPanelEl.appendChild(addActionsWrap);

const importPanelEl = document.createElement("form");
importPanelEl.className = "cb-import-panel";
importPanelEl.hidden = true;

const importTextarea = document.createElement("textarea");
importTextarea.className = "cb-import-textarea";
importTextarea.rows = 6;
importTextarea.placeholder = "Paste ### Phase headings and - [ ] tasks...";
importTextarea.setAttribute("aria-label", "Paste campaign Markdown to import");

const importFooter = document.createElement("div");
importFooter.className = "cb-import-footer";
const importHint = document.createElement("span");
importHint.className = "cb-import-hint";
importHint.textContent = "Keeps ### phases, tasks, and Note lines. Ctrl+Enter to import.";
const importActionsWrap = document.createElement("div");
importActionsWrap.className = "cb-add-actions";
const importSubmitBtn = document.createElement("button");
importSubmitBtn.type = "submit";
importSubmitBtn.className = "cb-btn-primary";
importSubmitBtn.textContent = "Import";
const importCancelBtn = document.createElement("button");
importCancelBtn.type = "button";
importCancelBtn.className = "cb-btn-ghost";
importCancelBtn.textContent = "Cancel";
importActionsWrap.appendChild(importSubmitBtn);
importActionsWrap.appendChild(importCancelBtn);
importFooter.appendChild(importHint);
importFooter.appendChild(importActionsWrap);

importPanelEl.appendChild(importTextarea);
importPanelEl.appendChild(importFooter);

const listEl = document.createElement("div");
listEl.className = "cb-list";

board.appendChild(cockpitEl);
board.appendChild(toolbarEl);
board.appendChild(addPanelEl);
board.appendChild(importPanelEl);
board.appendChild(listEl);
dv.container.appendChild(board);
if (previewViewEl) {
  previewViewEl.classList.add("is-cb-ready");
  if (dv.component && typeof dv.component.register === "function") {
    dv.component.register(() => {
      previewViewEl.classList.remove("is-cb-ready");
    });
  }
}

const persistUi = () => {
  writeUiState(filePath, uiState);
};

const validateActivePhase = () => {
  if (uiState.phase === "all") return;
  const exists = data.phases.some((p) => p.name === uiState.phase);
  if (!exists) {
    uiState.phase = "all";
    persistUi();
  }
};

const syncAddPhaseOptions = () => {
  const prevVal = addPhaseSelect.value;
  addPhaseSelect.textContent = "";
  const phaseNames = data.phases.length > 0 ? data.phases.map((p) => p.name) : ["General"];
  for (const name of phaseNames) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    addPhaseSelect.appendChild(opt);
  }
  if (!uiState.showDropped && uiState.phase !== "all" && phaseNames.includes(uiState.phase)) {
    addPhaseSelect.value = uiState.phase;
  } else if (prevVal && phaseNames.includes(prevVal)) {
    addPhaseSelect.value = prevVal;
  } else {
    addPhaseSelect.value = phaseNames[0];
  }
  addPhaseSelect.hidden = phaseNames.length <= 1;
};

const mutateVault = async (mutator) => {
  return withFileLock(filePath, async () => {
    const scrollEl = dv.container.closest(".markdown-preview-view");
    const savedScrollTop = scrollEl ? scrollEl.scrollTop : null;
    localWriteInFlight = true;
    let updatedText = null;
    let mutated = false;
    try {
      await app.vault.process(tfile, (content) => {
        const res = mutator(content);
        if (!res || res.aborted || res.nextContent === content) {
          updatedText = content;
          return content;
        }
        mutated = true;
        updatedText = res.nextContent;
        return res.nextContent;
      });
      if (mutated) {
        await syncTaskCountIfNeeded();
      }
    } finally {
      localWriteInFlight = false;
    }
    if (updatedText !== null) {
      lastRawContent = updatedText;
      data = parseCampaignMarkdown(updatedText);
      validateActivePhase();
      renderAll();
      if (scrollEl && savedScrollTop !== null) {
        requestAnimationFrame(() => {
          if (scrollEl.isConnected) {
            scrollEl.scrollTop = savedScrollTop;
          }
        });
      }
    }
    return mutated;
  });
};

const toggleTaskStatus = async (item, targetMode) => {
  await mutateVault((content) => {
    const eol = content.includes("\r\n") ? "\r\n" : "\n";
    const lines = content.split(/\r?\n/);
    const idx = locateTaskLineInLines(lines, item);
    if (idx === -1) {
      new Notice("Campaign item moved or changed; board refreshed.", 3000);
      return { aborted: true };
    }
    const nextChar =
      targetMode === "done"
        ? item.state === "done"
          ? " "
          : "x"
        : item.state === "dropped"
          ? " "
          : "-";
    lines[idx] = lines[idx].replace(/^([-*+]\s+\[).(]\s+)/, `$1${nextChar}$2`);
    return { nextContent: lines.join(eol) };
  });
};

const saveItemNote = async (item, rawNoteText) => {
  const cleanNote = String(rawNoteText || "").replace(/\r?\n+/g, " ").trim();
  const changed = await mutateVault((content) => {
    const eol = content.includes("\r\n") ? "\r\n" : "\n";
    const lines = content.split(/\r?\n/);
    const idx = locateTaskLineInLines(lines, item);
    if (idx === -1) {
      new Notice("Campaign item moved or changed; board refreshed.", 3000);
      return { aborted: true };
    }

    let existingNoteIdx = -1;
    let existingPrefix = "  - ";
    for (let j = idx + 1; j < lines.length; j++) {
      const sub = lines[j];
      if (!sub.trim()) break;
      if (!/^(?:\t| {2,})/.test(sub)) break;
      const nm = sub.match(/^(\s*[-*+]\s+)Note:\s*(.*)$/i);
      if (nm) {
        existingNoteIdx = j;
        existingPrefix = nm[1];
        break;
      }
    }

    if (!cleanNote) {
      if (existingNoteIdx !== -1) {
        lines.splice(existingNoteIdx, 1);
      } else {
        return { aborted: false, nextContent: content };
      }
    } else if (existingNoteIdx !== -1) {
      lines[existingNoteIdx] = `${existingPrefix}Note: ${cleanNote}`;
    } else {
      lines.splice(idx + 1, 0, `  - Note: ${cleanNote}`);
    }
    return { nextContent: lines.join(eol) };
  });
  editingLineIdx = -1;
  if (!changed) {
    renderList();
  }
};

const addCampaignItem = async (rawTitle, rawInst, targetPhaseName) => {
  const cleanTitle = String(rawTitle || "").replace(/\r?\n+/g, " ").trim();
  const cleanInst = String(rawInst || "").replace(/\r?\n+/g, " ").trim();
  if (!cleanTitle) return false;

  const taskLine = cleanInst
    ? `- [ ] **${cleanTitle}** — ${cleanInst}`
    : `- [ ] **${cleanTitle}**`;

  const ok = await mutateVault((content) => {
    const eol = content.includes("\r\n") ? "\r\n" : "\n";
    const lines = content.split(/\r?\n/);
    const fmEnd = findFrontmatterEnd(lines);
    const fence = createFenceTracker();

    let tasksStart = -1;
    let tasksEnd = lines.length;

    for (let i = fmEnd + 1; i < lines.length; i++) {
      if (fence.check(lines[i])) continue;
      if (fence.isInFence()) continue;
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
      const base = content.replace(/(?:\r?\n)+$/, "");
      return { nextContent: `${base}${eol}${eol}## Tasks${eol}${eol}${taskLine}${eol}` };
    }

    fence.reset();
    let targetHeadingIdx = -1;
    let firstSubHeadingIdx = -1;
    for (let i = tasksStart + 1; i < tasksEnd; i++) {
      if (fence.check(lines[i])) continue;
      if (fence.isInFence()) continue;
      const h3 = lines[i].match(/^###\s+(.+?)\s*$/);
      if (h3) {
        if (firstSubHeadingIdx === -1) firstSubHeadingIdx = i;
        if (targetHeadingIdx === -1 && h3[1].trim() === targetPhaseName) {
          targetHeadingIdx = i;
        }
      }
    }

    let insertIdx;
    let anchorIdx;
    if (targetHeadingIdx !== -1) {
      anchorIdx = targetHeadingIdx;
      fence.reset();
      insertIdx = tasksEnd;
      for (let i = targetHeadingIdx + 1; i < tasksEnd; i++) {
        if (fence.check(lines[i])) continue;
        if (!fence.isInFence() && /^#{1,3}\s/.test(lines[i])) {
          insertIdx = i;
          break;
        }
      }
    } else if (targetPhaseName === "General") {
      anchorIdx = tasksStart;
      insertIdx = firstSubHeadingIdx !== -1 ? firstSubHeadingIdx : tasksEnd;
    } else {
      anchorIdx = tasksStart;
      insertIdx = tasksEnd;
    }

    while (insertIdx > anchorIdx + 1 && lines[insertIdx - 1].trim() === "") {
      insertIdx--;
    }

    lines.splice(insertIdx, 0, taskLine);
    return { nextContent: lines.join(eol) };
  });

  return ok;
};

const saveProjectGoal = async (rawGoalText) => {
  const cleanGoal = String(rawGoalText || "").replace(/\r?\n+/g, " ").trim();
  const changed = await mutateVault((content) => {
    const eol = content.includes("\r\n") ? "\r\n" : "\n";
    const lines = content.split(/\r?\n/);
    const fmEnd = findFrontmatterEnd(lines);
    const fence = createFenceTracker();

    let boundaryIdx = lines.length;
    let existingGoalIdx = -1;
    let placeholderIdx = -1;

    for (let i = fmEnd + 1; i < lines.length; i++) {
      const line = lines[i];
      if (/^\s*(?:`{3,}|~{3,})\s*dataviewjs\b/i.test(line)) {
        boundaryIdx = i;
        break;
      }
      if (fence.check(line) || fence.isInFence()) continue;
      if (/^#{1,6}\s/.test(line)) {
        boundaryIdx = i;
        break;
      }
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (trimmed === PLACEHOLDER_GOAL) {
        if (placeholderIdx === -1) placeholderIdx = i;
        continue;
      }
      if (!isIgnoredIntroLine(trimmed)) {
        existingGoalIdx = i;
        break;
      }
    }

    const targetIdx = existingGoalIdx !== -1 ? existingGoalIdx : placeholderIdx;

    if (!cleanGoal) {
      if (targetIdx === -1) {
        return { aborted: false, nextContent: content };
      }
      lines.splice(targetIdx, 1);
      if (
        targetIdx < lines.length &&
        lines[targetIdx].trim() === "" &&
        (targetIdx === fmEnd + 1 || (targetIdx > fmEnd + 1 && lines[targetIdx - 1].trim() === ""))
      ) {
        lines.splice(targetIdx, 1);
      }
      return { nextContent: lines.join(eol) };
    }

    if (targetIdx !== -1) {
      if (lines[targetIdx] === cleanGoal) {
        return { aborted: false, nextContent: content };
      }
      lines[targetIdx] = cleanGoal;
      return { nextContent: lines.join(eol) };
    }

    let insertIdx = boundaryIdx;
    while (insertIdx > fmEnd + 1 && lines[insertIdx - 1].trim() === "") {
      insertIdx--;
    }
    const prefix = insertIdx === fmEnd + 1 ? [""] : [];
    const suffix = boundaryIdx < lines.length && lines[insertIdx]?.trim() !== "" ? [""] : [""];
    lines.splice(insertIdx, 0, ...prefix, cleanGoal, ...suffix);
    return { nextContent: lines.join(eol) };
  });
  editingGoal = false;
  if (!changed) {
    renderCockpit();
  }
};

const DONE_STAMP_RE = new RegExp("\\s*\\u2705(?:\\s*\\d{4}-\\d{2}-\\d{2})?", "g");

const sanitizeImportMarkdown = (rawText) => {
  const srcLines = String(rawText || "").split(/\r?\n/);
  let startIdx = 0;
  while (startIdx < srcLines.length && !srcLines[startIdx].trim()) {
    startIdx++;
  }
  if (startIdx < srcLines.length && srcLines[startIdx].trim() === "---") {
    for (let i = startIdx + 1; i < srcLines.length; i++) {
      const t = srcLines[i].trim();
      if (t === "---" || t === "...") {
        startIdx = i + 1;
        break;
      }
    }
  }

  const fence = createFenceTracker();
  const blocks = [];
  let currentBlock = null;
  let itemCount = 0;
  let phaseCount = 0;
  let lastWasTask = false;
  let seenTasksSection = false;

  const ensureBlock = (phaseName) => {
    if (!currentBlock || currentBlock.phase !== phaseName) {
      currentBlock = { phase: phaseName, lines: [] };
      blocks.push(currentBlock);
    }
    return currentBlock;
  };

  for (let i = startIdx; i < srcLines.length; i++) {
    const line = srcLines[i];
    if (fence.check(line)) continue;
    if (fence.isInFence()) continue;

    if (/^##\s+Tasks\s*$/i.test(line)) {
      seenTasksSection = true;
      continue;
    }
    if ((seenTasksSection || phaseCount > 0 || itemCount > 0) && /^#{1,2}\s/.test(line)) {
      break;
    }

    const h3 = line.match(/^###\s+(.+?)\s*$/);
    if (h3) {
      const phaseName = h3[1].trim();
      if (phaseName) {
        currentBlock = { phase: phaseName, lines: [] };
        blocks.push(currentBlock);
        phaseCount++;
        lastWasTask = false;
      }
      continue;
    }

    const tm = line.match(/^\s*[-*+]\s+\[([ xX>-])\]\s+(.+)$/);
    if (tm) {
      const status = tm[1];
      const body = tm[2].replace(DONE_STAMP_RE, "").trim();
      if (body) {
        const blk = currentBlock || ensureBlock(null);
        blk.lines.push(`- [${status}] ${body}`);
        itemCount++;
        lastWasTask = true;
      }
      continue;
    }

    const nm = line.match(/^\s*[-*+]\s+Note:\s*(.+)$/i);
    if (nm && lastWasTask && currentBlock) {
      const noteBody = nm[1].replace(DONE_STAMP_RE, "").trim();
      if (noteBody) {
        currentBlock.lines.push(`  - Note: ${noteBody}`);
      }
      lastWasTask = false;
    }
  }

  const outLines = [];
  for (const blk of blocks) {
    if (blk.phase) {
      if (outLines.length > 0 && outLines[outLines.length - 1] !== "") {
        outLines.push("");
      }
      outLines.push(`### ${blk.phase}`);
    }
    for (const l of blk.lines) {
      outLines.push(l);
    }
  }

  return {
    blocks,
    lines: outLines,
    itemCount,
    phaseCount,
    startsWithPhase: blocks.length > 0 && Boolean(blocks[0].phase)
  };
};

const importCampaignMarkdown = async (rawText) => {
  const sanitized = sanitizeImportMarkdown(rawText);
  if (sanitized.lines.length === 0) {
    new Notice("No ### phases or - [ ] tasks found to import.", 3000);
    return false;
  }

  const ok = await mutateVault((content) => {
    const eol = content.includes("\r\n") ? "\r\n" : "\n";
    const lines = content.split(/\r?\n/);
    const fmEnd = findFrontmatterEnd(lines);
    const fence = createFenceTracker();

    let tasksStart = -1;
    let tasksEnd = lines.length;

    for (let i = fmEnd + 1; i < lines.length; i++) {
      if (fence.check(lines[i])) continue;
      if (fence.isInFence()) continue;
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
      const base = content.replace(/(?:\r?\n)+$/, "");
      return { nextContent: `${base}${eol}${eol}## Tasks${eol}${eol}${sanitized.lines.join(eol)}${eol}` };
    }

    const sectionNonEmpty = [];
    for (let i = tasksStart + 1; i < tasksEnd; i++) {
      const t = lines[i].trim();
      if (t) sectionNonEmpty.push(t);
    }
    const isEmptyStarterPhase1 =
      sectionNonEmpty.length === 1 && /^###\s+Phase 1\s*$/i.test(sectionNonEmpty[0]);

    if (isEmptyStarterPhase1 && sanitized.startsWithPhase) {
      const replacement = tasksEnd < lines.length ? ["", ...sanitized.lines, ""] : ["", ...sanitized.lines];
      lines.splice(tasksStart + 1, tasksEnd - (tasksStart + 1), ...replacement);
      return { nextContent: lines.join(eol) };
    }

    const findTasksBounds = () => {
      const f = createFenceTracker();
      let start = -1;
      let end = lines.length;
      for (let i = fmEnd + 1; i < lines.length; i++) {
        if (f.check(lines[i]) || f.isInFence()) continue;
        if (start === -1) {
          if (/^##\s+Tasks\s*$/i.test(lines[i])) start = i;
        } else if (/^#{1,2}\s/.test(lines[i])) {
          end = i;
          break;
        }
      }
      return { start, end };
    };

    const findExistingPhaseHeading = (start, end, phaseName) => {
      const f = createFenceTracker();
      const target = String(phaseName || "").trim().toLowerCase();
      for (let i = start + 1; i < end; i++) {
        if (f.check(lines[i]) || f.isInFence()) continue;
        const h3 = lines[i].match(/^###\s+(.+?)\s*$/);
        if (h3 && h3[1].trim().toLowerCase() === target) {
          return i;
        }
      }
      return -1;
    };

    const hasAnyExistingPhase = (start, end) => {
      const f = createFenceTracker();
      for (let i = start + 1; i < end; i++) {
        if (f.check(lines[i]) || f.isInFence()) continue;
        if (/^###\s+.+/.test(lines[i])) return true;
      }
      return false;
    };

    const initialBounds = findTasksBounds();
    const noteHasPhases = hasAnyExistingPhase(initialBounds.start, initialBounds.end);

    for (const blk of sanitized.blocks) {
      const { start, end } = findTasksBounds();
      const effectivePhase = blk.phase || (noteHasPhases ? "General" : null);

      if (effectivePhase) {
        const existingIdx = findExistingPhaseHeading(start, end, effectivePhase);
        if (existingIdx !== -1) {
          if (blk.lines.length === 0) continue;
          const f = createFenceTracker();
          let nextSubIdx = end;
          for (let i = existingIdx + 1; i < end; i++) {
            if (f.check(lines[i]) || f.isInFence()) continue;
            if (/^#{1,3}\s/.test(lines[i])) {
              nextSubIdx = i;
              break;
            }
          }
          let insertIdx = nextSubIdx;
          while (insertIdx > existingIdx + 1 && lines[insertIdx - 1].trim() === "") {
            insertIdx--;
          }
          lines.splice(insertIdx, 0, ...blk.lines);
        } else {
          let insertIdx = end;
          while (insertIdx > start + 1 && lines[insertIdx - 1].trim() === "") {
            insertIdx--;
          }
          const toInsert =
            insertIdx > start + 1
              ? ["", `### ${effectivePhase}`, ...blk.lines]
              : [`### ${effectivePhase}`, ...blk.lines];
          lines.splice(insertIdx, 0, ...toInsert);
        }
      } else {
        if (blk.lines.length === 0) continue;
        let insertIdx = end;
        while (insertIdx > start + 1 && lines[insertIdx - 1].trim() === "") {
          insertIdx--;
        }
        lines.splice(insertIdx, 0, ...blk.lines);
      }
    }

    return { nextContent: lines.join(eol) };
  });

  if (ok) {
    const summary =
      sanitized.itemCount > 0
        ? `Imported ${sanitized.itemCount} item${sanitized.itemCount === 1 ? "" : "s"}`
        : `Imported ${sanitized.phaseCount} phase${sanitized.phaseCount === 1 ? "" : "s"}`;
    new Notice(summary, 2500);
  }
  return ok;
};

const KNOWN_STATUS_SLUGS = ["active", "backlog", "paused", "done", "archived"];
const PRIO_META_MAP = {
  critical: { slug: "critical", label: "Critical" },
  p1: { slug: "critical", label: "Critical" },
  high: { slug: "high", label: "High" },
  p2: { slug: "high", label: "High" },
  medium: { slug: "medium", label: "Medium" },
  p3: { slug: "medium", label: "Medium" },
  low: { slug: "low", label: "Low" },
  p4: { slug: "low", label: "Low" }
};

const getLocalTodayIso = () => {
  const fromUtils = window.__lifeos?.utils?.getShiftedIso?.(0);
  if (typeof fromUtils === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fromUtils)) return fromUtils;
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const normalizeIsoDate = (raw) => {
  if (!raw) return "";
  if (typeof raw === "string") {
    const m = raw.trim().match(/^(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : "";
  }
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return `${raw.getFullYear()}-${String(raw.getMonth() + 1).padStart(2, "0")}-${String(raw.getDate()).padStart(2, "0")}`;
  }
  if (typeof raw === "object" && typeof raw.toISODate === "function") {
    const iso = String(raw.toISODate() || "");
    const m = iso.match(/^(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : "";
  }
  const m = String(raw).trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : "";
};

const computeDueState = (dueIso, statusSlug) => {
  if (!dueIso) return "";
  if (statusSlug === "done" || statusSlug === "archived") return "done";
  const todayIso = getLocalTodayIso();
  if (dueIso < todayIso) return "overdue";
  if (dueIso === todayIso) return "today";
  const dueParts = dueIso.split("-").map(Number);
  const todayParts = todayIso.split("-").map(Number);
  const dueDate = new Date(dueParts[0], dueParts[1] - 1, dueParts[2], 12, 0, 0, 0);
  const todayDate = new Date(todayParts[0], todayParts[1] - 1, todayParts[2], 12, 0, 0, 0);
  const diffDays = Math.round((dueDate.getTime() - todayDate.getTime()) / 86400000);
  return diffDays <= 7 ? "soon" : "normal";
};

const parseAreaLink = (rawArea) => {
  if (!rawArea) return { target: "", label: "" };
  if (typeof rawArea === "object" && typeof rawArea.path === "string") {
    const target = rawArea.path.trim();
    const label = String(rawArea.display || target.split("/").pop()?.replace(/\.md$/i, "") || target).trim();
    return { target, label };
  }
  const str = String(rawArea).trim();
  const wm = str.match(/^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]$/);
  if (wm) {
    const target = wm[1].trim();
    const label = (wm[2] || target.split("/").pop() || target).trim();
    return { target, label };
  }
  return { target: "", label: str };
};

const readCampaignMeta = () => {
  const fm = app.metadataCache.getFileCache(tfile)?.frontmatter;
  const rawArea = fm !== undefined ? fm.area : cur.area;
  const rawClasses = fm !== undefined ? fm.cssclasses : cur.cssclasses;
  const rawStatus = fm !== undefined ? fm.status : cur.status;
  const rawPriority = fm !== undefined ? fm.priority : cur.priority;
  const rawDue = fm !== undefined ? fm.due : cur.due;

  const schema = window.LIFEOS_SCHEMA || window.__lifeos?.schema || null;
  const sphereSlug = String(schema?.resolveSphere?.(rawArea, rawClasses) || "").trim().toLowerCase();
  const sphereEntry = (schema?.spheres || []).find((s) => s.slug === sphereSlug) || null;
  const parsedArea = parseAreaLink(rawArea);
  const areaTarget = parsedArea.target || sphereEntry?.target || "";
  const areaLabel = sphereEntry?.label || parsedArea.label || "";

  const statusLabel = String(rawStatus ?? "").trim();
  const statusLower = statusLabel.toLowerCase();
  const statusSlug = KNOWN_STATUS_SLUGS.includes(statusLower) ? statusLower : "";

  const prioRaw = String(rawPriority ?? "").trim();
  const prioMapped = PRIO_META_MAP[prioRaw.toLowerCase()] || null;
  const prioSlug = prioMapped ? prioMapped.slug : "";
  const prioLabel = prioMapped ? prioMapped.label : prioRaw;

  const dueIso = normalizeIsoDate(rawDue);
  const dueState = computeDueState(dueIso, statusSlug);

  return {
    sphereSlug,
    areaTarget,
    areaLabel,
    statusSlug,
    statusLabel,
    prioSlug,
    prioLabel,
    dueIso,
    dueState
  };
};

const getCampaignMetaSignature = (meta) =>
  `${meta.sphereSlug}|${meta.areaTarget}|${meta.areaLabel}|${meta.statusSlug}|${meta.statusLabel}|${meta.prioSlug}|${meta.prioLabel}|${meta.dueIso}|${meta.dueState}`;

let lastMetaSig = getCampaignMetaSignature(readCampaignMeta());

const renderCockpit = () => {
  cockpitEl.textContent = "";

  const meta = readCampaignMeta();
  lastMetaSig = getCampaignMetaSignature(meta);

  const metaRow = document.createElement("div");
  metaRow.className = "cb-meta-row";

  if (meta.areaLabel) {
    const areaEl = document.createElement(meta.areaTarget ? "a" : "span");
    areaEl.className = meta.areaTarget ? "internal-link lo-badge cb-meta-area" : "lo-badge cb-meta-area";
    if (meta.sphereSlug) areaEl.dataset.sphere = meta.sphereSlug;
    areaEl.textContent = meta.areaLabel;
    if (meta.areaTarget) {
      areaEl.setAttribute("data-href", meta.areaTarget);
      areaEl.setAttribute("href", meta.areaTarget);
      areaEl.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        app.workspace.openLinkText(meta.areaTarget, filePath, e.ctrlKey || e.metaKey);
      });
    }
    metaRow.appendChild(areaEl);
  }

  if (meta.statusLabel) {
    const statusEl = document.createElement("span");
    statusEl.className = "lo-badge";
    if (meta.statusSlug) statusEl.dataset.status = meta.statusSlug;
    statusEl.textContent = meta.statusLabel;
    metaRow.appendChild(statusEl);
  }

  if (meta.prioLabel) {
    const prioEl = document.createElement("span");
    prioEl.className = "lo-badge";
    if (meta.prioSlug) prioEl.dataset.prio = meta.prioSlug;
    prioEl.textContent = meta.prioLabel;
    metaRow.appendChild(prioEl);
  }

  if (meta.dueIso) {
    const dueEl = document.createElement("span");
    dueEl.className = "lo-badge";
    if (meta.dueState) dueEl.dataset.due = meta.dueState;
    dueEl.textContent = meta.dueIso;
    metaRow.appendChild(dueEl);
  }

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "cb-meta-edit-btn";
  editBtn.textContent = "Edit";
  editBtn.setAttribute("aria-label", "Edit properties");
  editBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const leaf = findLeafForContainer(dv.container);
    if (!leaf) return;
    const st = leaf.getViewState();
    if (st?.type === "markdown") {
      leaf.setViewState({
        ...st,
        state: { ...st.state, mode: "source" }
      });
    }
  });
  metaRow.appendChild(editBtn);
  cockpitEl.appendChild(metaRow);

  const topRow = document.createElement("div");
  topRow.className = "cb-cockpit-top";

  const titleWrap = document.createElement("div");
  titleWrap.className = "cb-title-wrap";
  const h = document.createElement("div");
  h.className = "cb-title cb-title--compact";
  h.textContent = "Progress";
  titleWrap.appendChild(h);

  if (editingGoal) {
    const goalForm = document.createElement("form");
    goalForm.className = "cb-goal-editor";

    const goalInput = document.createElement("input");
    goalInput.type = "text";
    goalInput.className = "cb-goal-input";
    goalInput.value = data.introGoal;
    goalInput.placeholder = "Project goal and completion criteria...";
    goalInput.autocomplete = "off";

    const saveBtn = document.createElement("button");
    saveBtn.type = "submit";
    saveBtn.className = "cb-btn-primary cb-btn-sm";
    saveBtn.textContent = "Save";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "cb-btn-ghost cb-btn-sm";
    cancelBtn.textContent = "Cancel";
    cancelBtn.addEventListener("click", () => {
      editingGoal = false;
      renderCockpit();
    });

    goalForm.appendChild(goalInput);
    goalForm.appendChild(saveBtn);
    if (data.introGoal) {
      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "cb-btn-ghost cb-btn-sm";
      clearBtn.textContent = "Clear";
      clearBtn.addEventListener("click", () => {
        saveProjectGoal("");
      });
      goalForm.appendChild(clearBtn);
    }
    goalForm.appendChild(cancelBtn);

    goalForm.addEventListener("submit", (e) => {
      e.preventDefault();
      saveProjectGoal(goalInput.value);
    });
    goalInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !e.isComposing) {
        e.preventDefault();
        editingGoal = false;
        renderCockpit();
      }
    });

    titleWrap.appendChild(goalForm);
    requestAnimationFrame(() => {
      if (goalInput.isConnected) {
        goalInput.focus();
        goalInput.setSelectionRange(goalInput.value.length, goalInput.value.length);
      }
    });
  } else {
    const goalBtn = document.createElement("button");
    goalBtn.type = "button";
    goalBtn.className = data.introGoal ? "cb-goal cb-goal-btn" : "cb-goal cb-goal-btn is-empty";
    goalBtn.setAttribute("aria-label", data.introGoal ? "Edit project goal" : "Add project goal");
    if (data.introGoal) {
      appendFormattedText(goalBtn, data.introGoal, filePath);
    } else {
      goalBtn.textContent = "+ Add goal...";
    }
    goalBtn.addEventListener("click", (e) => {
      if (e.target instanceof HTMLElement && e.target.closest("a")) return;
      editingGoal = true;
      renderCockpit();
    });
    titleWrap.appendChild(goalBtn);
  }
  topRow.appendChild(titleWrap);

  const stats = document.createElement("div");
  stats.className = "cb-stats";
  const statMain = document.createElement("span");
  statMain.className = "cb-stat-main";
  statMain.textContent = `${data.doneCount}/${data.activeTotal} · ${data.pct}%`;
  stats.appendChild(statMain);
  if (data.droppedCount > 0) {
    const statDrop = document.createElement("span");
    statDrop.className = "cb-stat-drop";
    statDrop.textContent = `${data.droppedCount} dropped`;
    stats.appendChild(statDrop);
  }
  topRow.appendChild(stats);
  cockpitEl.appendChild(topRow);

  const barTrack = document.createElement("div");
  barTrack.className = "cb-progress-track";
  const barFill = document.createElement("div");
  barFill.className = "cb-progress-fill";
  barFill.style.setProperty("--cb-pct", `${data.pct}%`);
  barTrack.appendChild(barFill);
  cockpitEl.appendChild(barTrack);
};

const renderToolbarState = () => {
  tabsEl.textContent = "";

  const makeTab = ({ label, count, active, phaseIdx = null, isDropped = false, onClick }) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cb-chip";
    if (isDropped) btn.classList.add("cb-chip--dropped");
    if (active) btn.classList.add("is-active");
    if (phaseIdx !== null) btn.dataset.phaseIdx = String(phaseIdx % 5);
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", active ? "true" : "false");

    const lEl = document.createElement("span");
    lEl.className = "cb-chip-label";
    lEl.textContent = label;
    const cEl = document.createElement("span");
    cEl.className = "cb-chip-count";
    cEl.textContent = String(count);

    btn.appendChild(lEl);
    btn.appendChild(cEl);
    btn.addEventListener("click", onClick);
    tabsEl.appendChild(btn);
  };

  makeTab({
    label: "All",
    count: data.activeTotal,
    active: !uiState.showDropped && uiState.phase === "all",
    onClick: () => {
      uiState.showDropped = false;
      uiState.phase = "all";
      persistUi();
      renderAll();
    }
  });

  for (const ph of data.phases) {
    makeTab({
      label: ph.name,
      count: `${ph.done}/${ph.activeTotal}`,
      active: !uiState.showDropped && uiState.phase === ph.name,
      phaseIdx: ph.idx,
      onClick: () => {
        uiState.showDropped = false;
        uiState.phase = ph.name;
        persistUi();
        renderAll();
      }
    });
  }

  if (data.droppedCount > 0 || uiState.showDropped) {
    makeTab({
      label: "Dropped",
      count: data.droppedCount,
      active: uiState.showDropped,
      isDropped: true,
      onClick: () => {
        uiState.showDropped = !uiState.showDropped;
        persistUi();
        renderAll();
      }
    });
  }

  const activePhaseObj =
    uiState.phase === "all" ? null : data.phases.find((p) => p.name === uiState.phase) || null;
  const scopeDoneCount = activePhaseObj ? activePhaseObj.done : data.doneCount;
  hideDoneBtn.textContent = `Hide done (${scopeDoneCount})`;
  hideDoneBtn.hidden = uiState.showDropped;
  hideDoneBtn.disabled = uiState.showDropped;
  hideDoneBtn.classList.toggle("is-active", uiState.hideDone);
  hideDoneBtn.setAttribute("aria-pressed", uiState.hideDone ? "true" : "false");
  addToggleBtn.classList.toggle("is-active", addPanelOpen);
  addToggleBtn.setAttribute("aria-expanded", addPanelOpen ? "true" : "false");
  importToggleBtn.classList.toggle("is-active", importPanelOpen);
  importToggleBtn.setAttribute("aria-expanded", importPanelOpen ? "true" : "false");
  searchClearBtn.hidden = !searchQuery;
  syncAddPhaseOptions();
};

const getVisibleItems = () => {
  const q = searchQuery.trim().toLowerCase();
  return data.items.filter((item) => {
    if (uiState.showDropped) {
      if (item.state !== "dropped") return false;
    } else {
      if (item.state === "dropped") return false;
      if (uiState.phase !== "all" && item.phase !== uiState.phase) return false;
      if (uiState.hideDone && item.state === "done") return false;
    }
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.instruction.toLowerCase().includes(q) ||
      item.noteText.toLowerCase().includes(q) ||
      item.phase.toLowerCase().includes(q)
    );
  });
};

const renderList = () => {
  listEl.textContent = "";
  const visible = getVisibleItems();

  if (visible.length === 0) {
    const empty = document.createElement("div");
    empty.className = "cb-empty";
    const msg = document.createElement("span");
    msg.className = "cb-empty-msg";
    if (data.items.length === 0) {
      msg.textContent = "No campaign items yet. Click + Add to create the first step.";
    } else if (uiState.showDropped) {
      msg.textContent = "No dropped items match this view.";
    } else if (searchQuery.trim()) {
      msg.textContent = "No items match your filter.";
    } else if (uiState.hideDone && data.doneCount > 0) {
      msg.textContent = "All visible items are complete.";
    } else {
      msg.textContent = "No items in this phase.";
    }
    empty.appendChild(msg);

    if (searchQuery.trim() || uiState.hideDone || uiState.showDropped || uiState.phase !== "all") {
      const resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "cb-btn-ghost";
      resetBtn.textContent = "Reset filters";
      resetBtn.addEventListener("click", () => {
        searchQuery = "";
        searchInput.value = "";
        uiState.phase = "all";
        uiState.hideDone = false;
        uiState.showDropped = false;
        persistUi();
        renderAll();
      });
      empty.appendChild(resetBtn);
    }
    listEl.appendChild(empty);
    return;
  }

  const frag = document.createDocumentFragment();
  const showPhaseBadges = data.phases.length > 1 || uiState.showDropped;

  for (const item of visible) {
    const row = document.createElement("div");
    row.className = "cb-row";
    if (item.state === "done") row.classList.add("is-done");
    if (item.state === "dropped") row.classList.add("is-dropped");
    if (item.noteText) row.classList.add("has-note");

    const checkBtn = document.createElement("button");
    checkBtn.type = "button";
    checkBtn.className = "cb-check-btn";
    checkBtn.setAttribute(
      "aria-label",
      item.state === "done" ? `Mark "${item.title}" open` : `Mark "${item.title}" done`
    );
    checkBtn.setAttribute("data-tooltip-position", "top");
    checkBtn.setAttribute("aria-pressed", item.state === "done" ? "true" : "false");
    if (item.state === "done") {
      checkBtn.appendChild(createSvgIcon("check"));
    } else if (item.state === "dropped") {
      checkBtn.appendChild(createSvgIcon("drop"));
    }
    checkBtn.addEventListener("click", () => {
      toggleTaskStatus(item, "done");
    });
    row.appendChild(checkBtn);

    const body = document.createElement("div");
    body.className = "cb-row-body";

    const headLine = document.createElement("div");
    headLine.className = "cb-row-head";

    const titleSpan = document.createElement("span");
    titleSpan.className = "cb-item-title";
    appendFormattedText(titleSpan, item.title, filePath);
    headLine.appendChild(titleSpan);

    if (showPhaseBadges) {
      const badge = document.createElement("span");
      badge.className = "cb-phase-badge";
      badge.dataset.phaseIdx = String(item.phaseIdx % 5);
      badge.textContent = item.phase;
      headLine.appendChild(badge);
    }
    body.appendChild(headLine);

    if (item.instruction) {
      const instEl = document.createElement("div");
      instEl.className = "cb-item-inst";
      appendFormattedText(instEl, item.instruction, filePath);
      body.appendChild(instEl);
    }

    const isEditingNote = editingLineIdx === item.lineIdx;
    if (item.noteText && !isEditingNote) {
      const noteEl = document.createElement("div");
      noteEl.className = "cb-item-note";
      const noteLbl = document.createElement("span");
      noteLbl.className = "cb-item-note-lbl";
      noteLbl.textContent = "Note:";
      const noteBody = document.createElement("span");
      noteBody.className = "cb-item-note-text";
      appendFormattedText(noteBody, item.noteText, filePath);
      noteEl.appendChild(noteLbl);
      noteEl.appendChild(noteBody);
      body.appendChild(noteEl);
    }

    if (isEditingNote) {
      const editor = document.createElement("form");
      editor.className = "cb-note-editor";

      const noteInput = document.createElement("input");
      noteInput.type = "text";
      noteInput.className = "cb-note-input";
      noteInput.value = item.noteText;
      noteInput.placeholder = "Single-line personal note...";
      noteInput.autocomplete = "off";

      const saveBtn = document.createElement("button");
      saveBtn.type = "submit";
      saveBtn.className = "cb-btn-primary cb-btn-sm";
      saveBtn.textContent = "Save";

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "cb-btn-ghost cb-btn-sm";
      cancelBtn.textContent = "Cancel";
      cancelBtn.addEventListener("click", () => {
        editingLineIdx = -1;
        renderList();
      });

      editor.appendChild(noteInput);
      editor.appendChild(saveBtn);
      if (item.noteText) {
        const clearBtn = document.createElement("button");
        clearBtn.type = "button";
        clearBtn.className = "cb-btn-ghost cb-btn-sm";
        clearBtn.textContent = "Clear";
        clearBtn.addEventListener("click", () => {
          saveItemNote(item, "");
        });
        editor.appendChild(clearBtn);
      }
      editor.appendChild(cancelBtn);

      editor.addEventListener("submit", (e) => {
        e.preventDefault();
        saveItemNote(item, noteInput.value);
      });
      noteInput.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !e.isComposing) {
          e.preventDefault();
          editingLineIdx = -1;
          renderList();
        }
      });

      body.appendChild(editor);
      requestAnimationFrame(() => {
        if (noteInput.isConnected) {
          noteInput.focus();
          noteInput.setSelectionRange(noteInput.value.length, noteInput.value.length);
        }
      });
    }

    row.appendChild(body);

    const actions = document.createElement("div");
    actions.className = "cb-row-actions";

    const makeActionBtn = ({ cls, icon, label, tooltip, active = false, onClick }) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `cb-act-btn ${cls}${active ? " is-active" : ""}`;
      btn.setAttribute("aria-label", tooltip);
      btn.setAttribute("data-tooltip-position", "top");
      btn.appendChild(createSvgIcon(icon));
      const lbl = document.createElement("span");
      lbl.className = "cb-act-lbl";
      lbl.textContent = label;
      btn.appendChild(lbl);
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      });
      actions.appendChild(btn);
    };

    makeActionBtn({
      cls: "cb-act-note",
      icon: "note",
      label: "Note",
      tooltip: item.noteText ? "Edit note" : "Add note",
      active: Boolean(item.noteText) || isEditingNote,
      onClick: () => {
        editingLineIdx = isEditingNote ? -1 : item.lineIdx;
        renderList();
      }
    });

    makeActionBtn({
      cls: "cb-act-drop",
      icon: item.state === "dropped" ? "restore" : "drop",
      label: item.state === "dropped" ? "Restore" : "Drop",
      tooltip: item.state === "dropped" ? "Restore item" : "Drop item",
      active: item.state === "dropped",
      onClick: () => toggleTaskStatus(item, "dropped")
    });

    row.appendChild(actions);
    frag.appendChild(row);
  }

  listEl.appendChild(frag);
};

const renderAll = () => {
  renderCockpit();
  renderToolbarState();
  renderList();
};

searchInput.addEventListener("input", () => {
  searchQuery = searchInput.value;
  searchClearBtn.hidden = !searchQuery;
  renderList();
});

searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !e.isComposing && searchQuery) {
    e.preventDefault();
    searchQuery = "";
    searchInput.value = "";
    searchClearBtn.hidden = true;
    renderList();
  }
});

searchClearBtn.addEventListener("click", () => {
  searchQuery = "";
  searchInput.value = "";
  searchClearBtn.hidden = true;
  renderList();
  searchInput.focus();
});

hideDoneBtn.addEventListener("click", () => {
  uiState.hideDone = !uiState.hideDone;
  persistUi();
  renderToolbarState();
  renderList();
});

const setImportPanelOpen = (open) => {
  importPanelOpen = Boolean(open);
  importPanelEl.hidden = !importPanelOpen;
  importToggleBtn.classList.toggle("is-active", importPanelOpen);
  importToggleBtn.setAttribute("aria-expanded", importPanelOpen ? "true" : "false");
  if (importPanelOpen) {
    if (addPanelOpen) setAddPanelOpen(false);
    requestAnimationFrame(() => importTextarea.focus());
  }
};

const setAddPanelOpen = (open) => {
  addPanelOpen = Boolean(open);
  addPanelEl.hidden = !addPanelOpen;
  addToggleBtn.classList.toggle("is-active", addPanelOpen);
  addToggleBtn.setAttribute("aria-expanded", addPanelOpen ? "true" : "false");
  if (addPanelOpen) {
    if (importPanelOpen) setImportPanelOpen(false);
    syncAddPhaseOptions();
    requestAnimationFrame(() => addTitleInput.focus());
  }
};

addToggleBtn.addEventListener("click", () => {
  setAddPanelOpen(!addPanelOpen);
});

addCancelBtn.addEventListener("click", () => {
  setAddPanelOpen(false);
});

addPanelEl.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !e.isComposing) {
    e.preventDefault();
    setAddPanelOpen(false);
    addToggleBtn.focus();
  }
});

addPanelEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  const titleVal = addTitleInput.value.trim();
  if (!titleVal) {
    addTitleInput.focus();
    return;
  }
  const instVal = addInstInput.value.trim();
  const phaseVal = addPhaseSelect.value || "General";
  const added = await addCampaignItem(titleVal, instVal, phaseVal);
  if (added) {
    addTitleInput.value = "";
    addInstInput.value = "";
    addTitleInput.focus();
  }
});

importToggleBtn.addEventListener("click", () => {
  setImportPanelOpen(!importPanelOpen);
});

importCancelBtn.addEventListener("click", () => {
  setImportPanelOpen(false);
});

importPanelEl.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !e.isComposing) {
    e.preventDefault();
    setImportPanelOpen(false);
    importToggleBtn.focus();
  } else if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    e.preventDefault();
    importPanelEl.requestSubmit();
  }
});

importPanelEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  const raw = importTextarea.value;
  if (!raw.trim()) {
    importTextarea.focus();
    return;
  }
  const imported = await importCampaignMarkdown(raw);
  if (imported) {
    importTextarea.value = "";
    setImportPanelOpen(false);
  }
});

renderAll();

const hasInlineInputFocus = () => {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return false;
  return active.closest(".cb-board") === board && active.matches("input, textarea, select");
};

board.addEventListener("focusout", () => {
  if (!pendingExternalRefresh) return;
  requestAnimationFrame(() => {
    if (pendingExternalRefresh && !hasInlineInputFocus() && dv.container.isConnected) {
      pendingExternalRefresh = false;
      renderAll();
    }
  });
});

let externalRefreshTimer = null;
const onVaultModify = (changedFile) => {
  if (!changedFile || changedFile.path !== filePath) return;
  if (localWriteInFlight || !dv.container.isConnected) return;
  if (externalRefreshTimer !== null) {
    clearTimeout(externalRefreshTimer);
  }
  externalRefreshTimer = setTimeout(async () => {
    externalRefreshTimer = null;
    if (localWriteInFlight || !dv.container.isConnected) return;
    try {
      const nextRaw = await app.vault.read(tfile);
      if (nextRaw === lastRawContent) return;
      if (stripFrontmatter(nextRaw) === stripFrontmatter(lastRawContent)) {
        lastRawContent = nextRaw;
        return;
      }
      lastRawContent = nextRaw;
      data = parseCampaignMarkdown(nextRaw);
      validateActivePhase();
      if (hasInlineInputFocus()) {
        pendingExternalRefresh = true;
        if (!editingGoal) renderCockpit();
        renderToolbarState();
      } else {
        pendingExternalRefresh = false;
        renderAll();
      }
    } catch {}
  }, 180);
};

const onMetadataChanged = (changedFile) => {
  if (!changedFile || changedFile.path !== filePath) return;
  if (!dv.container.isConnected) return;
  const nextSig = getCampaignMetaSignature(readCampaignMeta());
  if (nextSig === lastMetaSig) return;
  lastMetaSig = nextSig;
  if (editingGoal) {
    pendingExternalRefresh = true;
    return;
  }
  renderCockpit();
};

if (dv.component && typeof dv.component.registerEvent === "function") {
  dv.component.registerEvent(app.vault.on("modify", onVaultModify));
  dv.component.registerEvent(app.metadataCache.on("changed", onMetadataChanged));
}
