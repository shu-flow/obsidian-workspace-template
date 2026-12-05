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
      label: "Технологии",
      target: "01_Areas/Tech",
      link: "[[01_Areas/Tech|Технологии]]",
      cover: "[[99_Meta/Covers/area-tech.svg]]"
    },
    {
      key: "Career",
      slug: "career",
      label: "Карьера",
      target: "01_Areas/Career",
      link: "[[01_Areas/Career|Карьера]]",
      cover: "[[99_Meta/Covers/area-career.svg]]"
    },
    {
      key: "Study",
      slug: "study",
      label: "Обучение",
      target: "01_Areas/Study",
      link: "[[01_Areas/Study|Обучение]]",
      cover: "[[99_Meta/Covers/area-study.svg]]"
    },
    {
      key: "Health",
      slug: "health",
      label: "Здоровье",
      target: "01_Areas/Health",
      link: "[[01_Areas/Health|Здоровье]]",
      cover: "[[99_Meta/Covers/area-health.svg]]"
    },
    {
      key: "Hobby",
      slug: "hobby",
      label: "Хобби",
      target: "01_Areas/Hobby",
      link: "[[01_Areas/Hobby|Хобби]]",
      cover: "[[99_Meta/Covers/area-hobby.svg]]"
    },
    {
      key: "Life",
      slug: "life",
      label: "Жизнь",
      target: "01_Areas/Life",
      link: "[[01_Areas/Life|Жизнь]]",
      cover: "[[99_Meta/Covers/area-life.svg]]"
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
    { value: "Критичный", slug: "critical", label: "P1", fullLabel: "Критичный" },
    { value: "Высокий", slug: "high", label: "P2", fullLabel: "Высокий" },
    { value: "Средний", slug: "medium", label: "P3", fullLabel: "Средний" },
    { value: "Низкий", slug: "low", label: "P4", fullLabel: "Низкий" }
  ],
  resourceStatuses: [
    { value: "Inbox", slug: "inbox", label: "Inbox" },
    { value: "Reading", slug: "reading", label: "Reading" },
    { value: "Processed", slug: "processed", label: "Processed" }
  ],
  progression: {
    maxLevel: 100,
    curveType: "piecewise-growth",
    resonanceCap: 6,
    dailyP1Cap: 3,
    weights: { P1: 1.0, P2: 0.65, P3: 0.25, P4: 0.05, none: 0.0 },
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

/* ==========================================================================
   LifeOS Unified Modal Service (window.__lifeosModals)
   ========================================================================== */
(() => {
  const CAL_MONTHS = [
    "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
    "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"
  ];
  const CAL_WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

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

  const sanitizeNoteTitle = (raw) =>
    String(raw || "")
      .trim()
      .replace(/[\\/:*?"<>|#^\[\]]/g, "-")
      .replace(/\.{2,}/g, ".")
      .replace(/\s+/g, " ")
      .replace(/^\.+|\.+$/g, "")
      .trim();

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

  const ensureFolder = async (folderPath) => {
    let folder = app.vault.getAbstractFileByPath(folderPath);
    if (!folder) {
      await app.vault.createFolder(folderPath);
      folder = app.vault.getAbstractFileByPath(folderPath);
    }
    if (!folder || !("children" in folder)) {
      throw new Error(`Не удалось открыть папку ${folderPath}.`);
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

  const invalidateRhythmAndRefresh = (delayMs = 160) => {
    window.__lifeosRhythmCache = null;
    window.__lifeosRhythm?.invalidate?.();
    setTimeout(() => {
      try {
        app.commands.executeCommandById("dataview:dataview-force-refresh-views");
      } catch {}
    }, delayMs);
  };

  const buildFallbackDailyContent = (isoDate) => {
    const parts = parseIsoDateParts(isoDate);
    const baseDate = parts
      ? new Date(parts.year, parts.month, parts.day, 12, 0, 0, 0)
      : (() => {
          const d = new Date();
          d.setHours(12, 0, 0, 0);
          return d;
        })();
    const prevDate = new Date(baseDate);
    prevDate.setDate(prevDate.getDate() - 1);
    const nextDate = new Date(baseDate);
    nextDate.setDate(nextDate.getDate() + 1);
    const prev = formatLocalIsoDate(prevDate);
    const next = formatLocalIsoDate(nextDate);
    let capWeekday = "";
    if (typeof window.moment === "function") {
      const wd = window.moment(isoDate, "YYYY-MM-DD", true).locale("ru").format("dddd, D MMMM");
      capWeekday = wd ? wd.charAt(0).toUpperCase() + wd.slice(1) : "";
    }
    const headingLine = `# ${capWeekday || isoDate}`;
    const navLine = `[[04_Daily/${prev}|← Вчера]] [[00_Home|Главная]] [[04_Daily/${next}|Завтра →]]`;
    return [
      "---",
      "type: daily",
      `date: ${isoDate}`,
      "cssclasses: [note-daily]",
      "---",
      "",
      headingLine,
      navLine,
      "",
      "## Фокус дня",
      "",
      "## Задачи",
      "",
      "## Заметки дня",
      "",
      "## Итог вечера",
      "- **Главное за день:** ",
      "- **На завтра:** ",
      ""
    ].join("\n");
  };

  const ensureTodayDailyNoteSingleOwner = async (todayIso) => {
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
            const body = await app.vault.cachedRead(candidate);
            if (!body.includes("<%")) {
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
    }

    if (!dailyFile || "children" in dailyFile) {
      throw new Error(`Не удалось открыть ежедневную заметку ${dailyPath}.`);
    }
    return { dailyFile, createdDaily };
  };

  const resolveFrontmatterSphereSlug = (fm) => {
    const classes = Array.isArray(fm?.cssclasses)
      ? fm.cssclasses
      : typeof fm?.cssclasses === "string"
        ? [fm.cssclasses]
        : [];
    for (const c of classes) {
      const m = String(c || "").match(/^sphere-(tech|career|study|health|hobby|life)$/i);
      if (m) return m[1].toLowerCase();
    }
    const areaRaw = String(fm?.area || "").toLowerCase();
    for (const s of LIFEOS_SCHEMA.spheres) {
      if (areaRaw.includes(s.slug)) return s.slug;
    }
    return "";
  };

  const getPriorityRank = (prio) => {
    const p = String(prio || "").toLowerCase();
    if (p === "критичный" || p === "1-critical") return 1;
    if (p === "высокий" || p === "2-high") return 2;
    if (p === "средний" || p === "3-medium") return 3;
    if (p === "низкий" || p === "4-low") return 4;
    return 9;
  };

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
    projects.sort((a, b) => a.priorityRank - b.priorityRank || a.label.localeCompare(b.label, "ru"));
    return projects;
  };

  const appendTaskToDailyContent = (content, taskLine) => {
    const eol = content.includes("\r\n") ? "\r\n" : "\n";
    const lines = content.split(/\r?\n/);

    let inFence = false;
    let fenceChar = "";
    let fenceLen = 0;
    const checkFence = (line) => {
      const m = line.match(/^\s*(`{3,}|~{3,})/);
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
    };

    const findHeading = (name) => {
      inFence = false;
      fenceChar = "";
      fenceLen = 0;
      const re = new RegExp(`^##\\s+${name}\\s*$`, "i");
      for (let i = 0; i < lines.length; i++) {
        if (checkFence(lines[i])) continue;
        if (!inFence && re.test(lines[i])) return i;
      }
      return -1;
    };

    let targetIdx = findHeading("Задачи");
    if (targetIdx === -1) {
      targetIdx = findHeading("Inbox");
    }

    if (targetIdx === -1) {
      if (!content.trim()) {
        return `## Задачи${eol}${taskLine}${eol}`;
      }
      const base = content.replace(/(?:\r?\n)+$/, "");
      return `${base}${eol}${eol}## Задачи${eol}${taskLine}${eol}`;
    }

    inFence = false;
    fenceChar = "";
    fenceLen = 0;
    let nextHeadingIdx = lines.length;
    for (let i = targetIdx + 1; i < lines.length; i++) {
      if (checkFence(lines[i])) continue;
      if (!inFence && /^#{1,6}\s/.test(lines[i])) {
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

    let inFence = false;
    let fenceChar = "";
    let fenceLen = 0;
    const checkFence = (line) => {
      const m = line.match(/^\s*(`{3,}|~{3,})/);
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
    };

    let tasksHeadingIdx = -1;
    let relatedHeadingIdx = -1;
    let lastTaskIdx = -1;

    for (let i = fmEndIdx + 1; i < lines.length; i++) {
      if (checkFence(lines[i])) continue;
      if (inFence) continue;
      if (tasksHeadingIdx === -1 && /^##\s+Задачи\s*$/i.test(lines[i])) {
        tasksHeadingIdx = i;
      }
      if (relatedHeadingIdx === -1 && /^##\s+Связанные заметки\s*$/i.test(lines[i])) {
        relatedHeadingIdx = i;
      }
      if (/^\s*[-*+]\s+\[.\]\s+/.test(lines[i])) {
        lastTaskIdx = i;
      }
    }

    if (tasksHeadingIdx !== -1) {
      inFence = false;
      fenceChar = "";
      fenceLen = 0;
      let nextHeadingIdx = lines.length;
      for (let i = tasksHeadingIdx + 1; i < lines.length; i++) {
        if (checkFence(lines[i])) continue;
        if (!inFence && /^#{1,2}\s/.test(lines[i])) {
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
      lines.splice(relatedHeadingIdx, 0, "## Задачи", "", taskLine, "");
      return lines.join(eol);
    }

    const base = content.replace(/(?:\r?\n)+$/, "");
    return `${base}${eol}${eol}## Задачи${eol}${eol}${taskLine}${eol}`;
  };

  const syncProjectTaskCount = async (tfile) => {
    const tcSettings = app.plugins?.getPlugin("task-count")?.settings || {};
    const totalKey = tcSettings.allTasksCount || "tasks_total";
    const doneKey = tcSettings.completedTasksCount || "tasks_done";
    const uncompletedKey = tcSettings.uncompletedTasksCount || "tasks_uncompleted";
    const doneStatuses = Array.isArray(tcSettings.completedTasksStatuses)
      ? tcSettings.completedTasksStatuses
      : ["x"];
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

    let inFence = false;
    let fenceChar = "";
    let fenceLen = 0;
    let done = 0;
    let open = 0;

    for (let i = startIdx; i < lines.length; i++) {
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
      if (inFence) continue;
      const tm = line.match(/^\s*[-*+]\s+\[(.)\]\s+/);
      if (!tm) continue;
      const st = tm[1];
      if (doneStatuses.includes(st)) done++;
      else if (openStatuses.includes(st)) open++;
    }

    const total = done + open;
    await app.fileManager.processFrontMatter(tfile, (fm) => {
      fm[doneKey] = done;
      fm[totalKey] = total;
      fm[uncompletedKey] = open;
    });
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
    clearBtn.setAttribute("aria-label", "Очистить дату");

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
        valueSpan.textContent = "Выбрать дату";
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
      prevBtn.setAttribute("aria-label", "Предыдущий месяц");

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
      nextBtn.setAttribute("aria-label", "Следующий месяц");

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

      addQuickBtn("Сегодня", "lifeos-cal-quick", () => {
        selectDate(getShiftedIsoDate(0));
        closePopover({ restoreFocus: true });
      });
      addQuickBtn("Очистить", "lifeos-cal-quick lifeos-cal-quick--muted", () => {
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
    closeBtn.setAttribute("aria-label", "Закрыть");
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
      { value: "__today__", label: "Сегодня" },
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
      title: "Новая задача",
      compact: true,
      submitLabel: "Добавить",
      footerMeta: hasProjects ? "" : "→ Сегодня",
      invoker,
      buildBody: (form, { setError }) => {
        const field = document.createElement("div");
        field.className = "lifeos-modal-field";

        const taskInputId = `lifeos-task-input-${Date.now()}`;
        const labelEl = document.createElement("label");
        labelEl.className = "lifeos-modal-label";
        labelEl.htmlFor = taskInputId;
        labelEl.textContent = "Задача";

        taskInput = document.createElement("input");
        taskInput.id = taskInputId;
        taskInput.type = "text";
        taskInput.className = "lifeos-modal-input";
        taskInput.placeholder = "Что нужно сделать?";
        taskInput.autocomplete = "off";
        taskInput.addEventListener("input", () => setError(""));

        field.appendChild(labelEl);
        field.appendChild(taskInput);
        form.appendChild(field);

        if (hasProjects) {
          form.appendChild(
            createChipGroup({
              label: "Куда добавить",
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
          label: "Сфера",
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
            label: "Приоритет",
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
        toggleLabel.textContent = "Взять на сегодня";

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
          setError("Введите текст задачи.");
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
          const taskLine = `- [ ] ${finalTask}`;
          const { dailyFile, createdDaily } = await ensureTodayDailyNoteSingleOwner(today);
          await app.vault.process(dailyFile, (content) => appendTaskToDailyContent(content, taskLine));
          new Notice(`Добавлено в ${today} → Задачи`, 2500);
          invalidateRhythmAndRefresh(createdDaily ? 280 : 160);
          return true;
        }

        const targetOpt = destOptions.find((opt) => opt.value === selectedDest);
        const projectFile = targetOpt?.file || app.vault.getAbstractFileByPath(selectedDest);
        if (!projectFile || "children" in projectFile) {
          setError("Выбранный проект не найден.");
          return false;
        }

        const cleanTask = applySelectedPriority(
          rawTask.replace(/\s*⏳\s*\d{4}-\d{2}-\d{2}/g, "").trim()
        );
        const taskLine = takeToday ? `- [ ] ${cleanTask} ⏳${today}` : `- [ ] ${cleanTask}`;
        await app.vault.process(projectFile, (content) => appendTaskToProjectContent(content, taskLine));
        await syncProjectTaskCount(projectFile);
        new Notice(
          takeToday
            ? `Добавлено в «${targetOpt?.label || projectFile.basename}» на сегодня`
            : `Добавлено в «${targetOpt?.label || projectFile.basename}»`,
          2500
        );
        invalidateRhythmAndRefresh(220);
        return true;
      }
    });
  };

  const openNote = ({ defaultArea = "", invoker = null } = {}) => {
    let titleInput;
    let selectedArea = resolveSphereOption(defaultArea) || LIFEOS_SCHEMA.spheres[0];

    openLifeosModal({
      title: "Новая заметка",
      compact: true,
      submitLabel: "Создать заметку",
      invoker,
      buildBody: (form, { setError }) => {
        const titleField = document.createElement("div");
        titleField.className = "lifeos-modal-field";
        const noteTitleId = `lifeos-note-title-${Date.now()}`;
        const titleLabel = document.createElement("label");
        titleLabel.className = "lifeos-modal-label";
        titleLabel.htmlFor = noteTitleId;
        titleLabel.textContent = "Название";

        titleInput = document.createElement("input");
        titleInput.id = noteTitleId;
        titleInput.type = "text";
        titleInput.className = "lifeos-modal-input";
        titleInput.placeholder = "Название заметки";
        titleInput.autocomplete = "off";
        titleInput.addEventListener("input", () => setError(""));

        titleField.appendChild(titleLabel);
        titleField.appendChild(titleInput);
        form.appendChild(titleField);

        form.appendChild(
          createChipGroup({
            label: "Сфера",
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

        requestAnimationFrame(() => titleInput.focus());
      },
      onSubmit: async ({ setError, close }) => {
        const rawTitle = String(titleInput.value || "").trim();
        if (!rawTitle) {
          setError("Введите название заметки.");
          titleInput.focus();
          return false;
        }

        const safeTitle = sanitizeNoteTitle(rawTitle);
        if (!safeTitle) {
          setError("Некорректное название заметки.");
          titleInput.focus();
          return false;
        }

        const folderPath = "03_Knowledge";
        const folder = await ensureFolder(folderPath);
        if (findDuplicateInFolder(folder, folderPath, safeTitle)) {
          setError(`Заметка «${safeTitle}» уже существует.`);
          titleInput.focus();
          return false;
        }

        const today = getShiftedIsoDate(0);
        const displayTitle = rawTitle.replace(/\r?\n+/g, " ");

        const noteContent = [
          "---",
          "type: note",
          `title: "${escapeYamlString(displayTitle)}"`,
          "status: seed",
          `area: "${selectedArea.link}"`,
          `created: ${today}`,
          "tags: []",
          `cssclasses: [note-knowledge, sphere-${selectedArea.slug}]`,
          "---",
          "",
          "## Суть",
          "",
          "- ",
          "",
          "## Конспект",
          "",
          "",
          "",
          "## Связи",
          "",
          `- ${selectedArea.link}`,
          "",
          "## Связанные заметки",
          "",
          "![[98_Bases/Related.base]]"
        ].join("\n");

        const createdFile = await app.vault.create(`${folderPath}/${safeTitle}.md`, noteContent);
        new Notice(`Заметка «${safeTitle}» создана`, 2500);
        invalidateRhythmAndRefresh(200);
        close({ restoreFocus: false });
        await app.workspace.getLeaf(false).openFile(createdFile);
        return false;
      }
    });
  };

  const openProject = ({ defaultArea = "", invoker = null } = {}) => {
    let titleInput;
    let getDueValue = () => "";
    let selectedArea = resolveSphereOption(defaultArea) || LIFEOS_SCHEMA.spheres[0];
    let selectedStatus = "Active";
    let selectedPriority = "Высокий";

    openLifeosModal({
      title: "Новый проект",
      compact: false,
      submitLabel: "Создать проект",
      invoker,
      buildBody: (form, { setError }) => {
        const titleField = document.createElement("div");
        titleField.className = "lifeos-modal-field";
        const projTitleId = `lifeos-project-title-${Date.now()}`;
        const titleLabel = document.createElement("label");
        titleLabel.className = "lifeos-modal-label";
        titleLabel.htmlFor = projTitleId;
        titleLabel.textContent = "Название";

        titleInput = document.createElement("input");
        titleInput.id = projTitleId;
        titleInput.type = "text";
        titleInput.className = "lifeos-modal-input";
        titleInput.placeholder = "Название проекта";
        titleInput.autocomplete = "off";
        titleInput.addEventListener("input", () => setError(""));

        titleField.appendChild(titleLabel);
        titleField.appendChild(titleInput);
        form.appendChild(titleField);

        form.appendChild(
          createChipGroup({
            label: "Сфера",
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

        const row = document.createElement("div");
        row.className = "lifeos-modal-row";

        row.appendChild(
          createChipGroup({
            label: "Статус",
            options: LIFEOS_SCHEMA.projectStarterStatuses,
            initialValue: selectedStatus,
            attrName: "status",
            showDot: false,
            onChange: (opt) => {
              selectedStatus = opt.value;
            }
          })
        );

        const duePicker = createDatePickerField({
          label: "Срок",
          initialValue: ""
        });
        getDueValue = duePicker.getValue;
        row.appendChild(duePicker.field);
        form.appendChild(row);

        form.appendChild(
          createChipGroup({
            label: "Приоритет",
            options: LIFEOS_SCHEMA.priorities.map((p) => ({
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

        requestAnimationFrame(() => titleInput.focus());
      },
      onSubmit: async ({ setError, close }) => {
        const rawTitle = String(titleInput.value || "").trim();
        if (!rawTitle) {
          setError("Введите название проекта.");
          titleInput.focus();
          return false;
        }

        const safeTitle = sanitizeNoteTitle(rawTitle);
        if (!safeTitle) {
          setError("Некорректное название проекта.");
          titleInput.focus();
          return false;
        }

        const folderPath = "02_Projects";
        const folder = await ensureFolder(folderPath);
        if (findDuplicateInFolder(folder, folderPath, safeTitle)) {
          setError(`Проект «${safeTitle}» уже существует.`);
          titleInput.focus();
          return false;
        }

        const rawDue = String(getDueValue() || "").trim();
        const dueValue = /^\d{4}-\d{2}-\d{2}$/.test(rawDue) ? rawDue : "";
        const today = getShiftedIsoDate(0);
        const displayTitle = rawTitle.replace(/\r?\n+/g, " ");

        const projectContent = [
          "---",
          "type: project",
          `title: "${escapeYamlString(displayTitle)}"`,
          `status: ${selectedStatus}`,
          `area: "${selectedArea.link}"`,
          `priority: ${selectedPriority}`,
          ...(dueValue ? [`due: ${dueValue}`] : []),
          `cover: "${selectedArea.cover}"`,
          `created: ${today}`,
          "tasks_done: 0",
          "tasks_total: 0",
          "tasks_uncompleted: 0",
          `cssclasses: [note-project, sphere-${selectedArea.slug}]`,
          "---",
          "",
          "Краткая цель проекта и критерий завершения.",
          "",
          "## Задачи",
          "",
          "## Связанные заметки",
          "",
          "![[98_Bases/Related.base]]"
        ].join("\n");

        const createdFile = await app.vault.create(`${folderPath}/${safeTitle}.md`, projectContent);
        new Notice(`Проект «${safeTitle}» создан`, 2500);
        invalidateRhythmAndRefresh(200);
        close({ restoreFocus: false });
        await app.workspace.getLeaf(false).openFile(createdFile);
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
    openNote,
    openProject,
    isOpen,
    destroy
  };
  window.__lifeosOpenNewTaskModal = (opts) => window.__lifeosModals.openTask(opts);
})();

if (!window.__lifeosCommandsRegistered) {
  window.__lifeosCommandsRegistered = true;
  app.commands.addCommand({
    id: COMMAND_ID,
    name: "LifeOS: + Новая задача",
    callback: () => {
      if (typeof window.__lifeosModals?.openTask === "function") {
        window.__lifeosModals.openTask();
      } else {
        new Notice("Модалка задач ещё не инициализирована.", 3000);
      }
    }
  });
}

/* ==========================================================================
   LifeOS Shared Rhythm Service (window.__lifeosRhythm) + Area Hub Auto-Preview
   ========================================================================== */
(() => {
  const SPHERE_SLUGS = ["tech", "career", "study", "health", "hobby", "life"];
  const PROGRESSION = LIFEOS_SCHEMA.progression;
  const RESONANCE_CAP = PROGRESSION.resonanceCap;
  const SPHERE_ALIAS_MAP = new Map([
    ["tech", "tech"], ["технологии", "tech"], ["технологии и код", "tech"],
    ["career", "career"], ["карьера", "career"],
    ["study", "study"], ["обучение", "study"], ["учёба", "study"], ["учеба", "study"],
    ["health", "health"], ["здоровье", "health"],
    ["hobby", "hobby"], ["хобби", "hobby"],
    ["life", "life"], ["жизнь", "life"]
  ]);

  const isTrackedPath = (p) => {
    const s = String(p || "");
    return (
      s.startsWith("02_Projects/") ||
      s.startsWith("03_Knowledge/") ||
      s.startsWith("03_Resources/") ||
      s.startsWith("04_Daily/")
    );
  };

  const extractDateByIcon = (text, icon) => {
    const re = new RegExp(`${icon}\\s*(\\d{4}-\\d{2}-\\d{2})`);
    const m = String(text || "").match(re);
    return m ? m[1] : "";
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
    const weights = PROGRESSION.weights || {};
    if (!m) return Number(weights.none) || 0;
    const key = `P${m[1]}`;
    return Number(weights[key]) || 0;
  };

  const isP1Task = (rawText) => {
    const m = String(rawText || "").trimStart().match(TASK_PRIO_PREFIX_RE);
    return Boolean(m && Number(m[1]) === 1);
  };

  const getEffectiveTaskWeight = (rawText, effDate, p1CountByDate) => {
    if (!isP1Task(rawText)) return getTaskWeight(rawText);
    const weights = PROGRESSION.weights || {};
    const wP1 = Number(weights.P1) || 1.0;
    const wP2 = Number(weights.P2) || 0.65;
    const cap = PROGRESSION.dailyP1Cap || 3;
    if (!effDate) return wP2;
    const k = p1CountByDate.get(effDate) || 0;
    if (k <= cap) return wP1;
    return (cap * wP1 + (k - cap) * wP2) / k;
  };

  const roundPts = (val) => Math.max(0, Math.round((Number(val) || 0) * 1e6) / 1e6);

  const ptsForLevel = (lv) => {
    if (lv <= 1) return 0;
    if (lv <= 25) return 0.25 * (lv - 1) * (lv - 1) + 2.25 * (lv - 1);
    if (lv <= 75) return 198 + (lv - 25) * 20;
    return 1198 + 20 * (lv - 75) + 2 * (lv - 75) * (lv - 75);
  };

  const computeLevelInfo = (totalPts) => {
    const maxLv = PROGRESSION.maxLevel || 100;
    const safePts = Math.max(0, Math.round((Number(totalPts) || 0) * 100) / 100);
    let lv;
    if (safePts < 198) lv = Math.floor(Math.sqrt(safePts * 4 + 20.25) - 3.5 + 1e-9);
    else if (safePts < 1198) lv = 25 + Math.floor((safePts - 198) / 20 + 1e-9);
    else lv = Math.min(maxLv, 70 + Math.floor(Math.sqrt((safePts - 1198) / 2 + 25) + 1e-9));
    lv = Math.max(1, Math.min(maxLv, lv));
    while (lv < maxLv && safePts >= ptsForLevel(lv + 1)) lv++;
    while (lv > 1 && safePts < ptsForLevel(lv)) lv--;
    const prevLevelPts = Math.round(ptsForLevel(lv) * 100) / 100;
    const nextLevelPts = lv >= maxLv ? null : Math.round(ptsForLevel(lv + 1) * 100) / 100;
    const lvProgress =
      lv >= maxLv
        ? 1
        : Math.min(1, Math.max(0, (safePts - prevLevelPts) / Math.max(0.01, nextLevelPts - prevLevelPts)));
    const tiers = Array.isArray(PROGRESSION.tiers) ? PROGRESSION.tiers : [];
    const tier =
      tiers.find((t) => lv >= t.minLv && lv <= t.maxLv) ||
      tiers[0] || { id: "base", minLv: 1, maxLv: 24, label: "I · Base" };
    return { lv, maxLevel: maxLv, nextLevelPts, prevLevelPts, lvProgress, tier };
  };

  const createEmptyDaySpheres28 = () =>
    Array.from({ length: 28 }, () => ({
      tech: 0,
      career: 0,
      study: 0,
      health: 0,
      hobby: 0,
      life: 0,
      other: 0
    }));

  const resolvePageSphere = (page) => {
    const classes = Array.isArray(page?.cssclasses)
      ? page.cssclasses
      : typeof page?.cssclasses === "string"
        ? [page.cssclasses]
        : [];
    for (const c of classes) {
      const m = String(c || "").match(/^(?:sphere|area)-(tech|career|study|health|hobby|life)$/i);
      if (m) return m[1].toLowerCase();
    }
    const areaVal = page?.area;
    const areaItems = Array.isArray(areaVal) ? areaVal : areaVal ? [areaVal] : [];
    for (const item of areaItems) {
      const text = String(item?.path || item || "").toLowerCase();
      for (const slug of SPHERE_SLUGS) {
        if (text.includes(slug)) return slug;
      }
      for (const [alias, slug] of SPHERE_ALIAS_MAP.entries()) {
        if (text.includes(alias)) return slug;
      }
    }
    return "";
  };

  /* Two-stage daily task sphere resolution: Stage 1 #tag -> Stage 2 [[01_Areas/...]] / project link */
  const resolveDailyTaskSphere = (rawText, projLookup) => {
    const src = String(rawText || "");
    const tagRe = /(?:^|\s)#([a-zа-яё0-9_-]+)(?=$|\s|[.,;:!?)])/gi;
    let tm;
    while ((tm = tagRe.exec(src)) !== null) {
      const tagSlug = SPHERE_ALIAS_MAP.get(String(tm[1] || "").toLowerCase());
      if (tagSlug) return tagSlug;
    }
    const linkRe = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
    let lm;
    while ((lm = linkRe.exec(src)) !== null) {
      const rawTarget = String(lm[1] || "").trim().toLowerCase().replace(/\.md$/, "");
      const tail = rawTarget.split("/").pop() || rawTarget;
      if (rawTarget.startsWith("01_areas/")) {
        const areaSlug = SPHERE_ALIAS_MAP.get(tail);
        if (areaSlug) return areaSlug;
      }
      if (SPHERE_ALIAS_MAP.has(rawTarget)) return SPHERE_ALIAS_MAP.get(rawTarget);
      if (SPHERE_ALIAS_MAP.has(tail)) return SPHERE_ALIAS_MAP.get(tail);
      if (projLookup.has(rawTarget)) return projLookup.get(rawTarget);
      if (projLookup.has(tail)) return projLookup.get(tail);
    }
    return "";
  };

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
      counts[slug] = { activeProjects: 0, openProjects: 0, knowledgeCount: 0, resourcesCount: 0 };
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
  };

  const computeSnapshot = () => {
    const todayKey = getShiftedIsoDate(0);
    const ready = isDvIndexReady();
    const counts28 = Array(28).fill(0);
    const allCounts28 = Array(28).fill(0);
    const flowDaySpheres28 = createEmptyDaySpheres28();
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

        const projTasks = proj.file?.tasks ? Array.from(proj.file.tasks) : [];
        let projDoneTasksCount = 0;
        for (const t of projTasks) {
          const raw = String(t.text || "").trim();
          if (!raw) continue;
          const status = String(t.status || (t.completed ? "x" : " "));
          if (status !== "x" && status !== "X") continue;
          projDoneTasksCount++;
          const doneOrPlan =
            extractDateByIcon(raw, "✅") ||
            extractDateByIcon(raw, "⏳") ||
            extractDateByIcon(raw, "📅");
          if (isP1Task(raw) && doneOrPlan) {
            p1CountByDate.set(doneOrPlan, (p1CountByDate.get(doneOrPlan) || 0) + 1);
          }
          completedEntries.push({ raw, slug, effDate: doneOrPlan, isProj: true });
          if (doneOrPlan) {
            const idx = window28Index.get(doneOrPlan);
            if (idx !== undefined) {
              allCounts28[idx]++;
              allDaySpheres28[idx][projBucket]++;
              if (isFlowTask(raw)) {
                counts28[idx]++;
                flowDaySpheres28[idx][projBucket]++;
              }
            }
          }
        }
        if (slug && sphereAccum[slug]) {
          const fmDone = Number(proj.tasks_done);
          const safeFmDone = Number.isFinite(fmDone) ? Math.max(0, fmDone) : 0;
          sphereAccum[slug].totalCount += Math.max(safeFmDone, projDoneTasksCount);
        }
      }

      const knowledgePages = dvApi
        .pages('"03_Knowledge"')
        .where((p) => p.status !== "Archived" && p.status !== "Archive");
      for (const kp of knowledgePages) {
        const slug = resolvePageSphere(kp);
        if (slug && areaCounts[slug]) areaCounts[slug].knowledgeCount++;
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
        const tasks = dp.file?.tasks ? Array.from(dp.file.tasks) : [];
        for (const t of tasks) {
          const raw = String(t.text || "").trim();
          if (!raw) continue;
          const status = String(t.status || (t.completed ? "x" : " "));
          if (status !== "x" && status !== "X") continue;
          const effDate = extractDateByIcon(raw, "✅") || dailyIso;
          const slug = resolveDailyTaskSphere(raw, projectSphereLookup);
          const dailyBucket = slug && sphereAccum[slug] ? slug : "other";
          if (isP1Task(raw) && effDate) {
            p1CountByDate.set(effDate, (p1CountByDate.get(effDate) || 0) + 1);
          }
          completedEntries.push({ raw, slug, effDate, isProj: false });
          if (effDate) {
            const idx = window28Index.get(effDate);
            if (idx !== undefined) {
              allCounts28[idx]++;
              allDaySpheres28[idx][dailyBucket]++;
              if (isFlowTask(raw)) {
                counts28[idx]++;
                flowDaySpheres28[idx][dailyBucket]++;
              }
            }
          }
        }
      }

      for (const entry of completedEntries) {
        if (!entry.slug || !sphereAccum[entry.slug]) continue;
        const w = getEffectiveTaskWeight(entry.raw, entry.effDate, p1CountByDate);
        sphereAccum[entry.slug].totalPtsRaw += w;
        if (!entry.isProj) {
          sphereAccum[entry.slug].totalCount++;
        }
        if (entry.effDate && window14Set.has(entry.effDate)) {
          sphereAccum[entry.slug].recentPtsRaw += w;
          sphereAccum[entry.slug].recentCount++;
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
        knowledgeCount: areaCounts[slug].knowledgeCount,
        resourcesCount: areaCounts[slug].resourcesCount
      };
    }

    return {
      schemaVersion: 4,
      ready,
      todayKey,
      todayP1Done,
      counts28,
      allCounts28,
      flowDaySpheres28,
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
        knowledgeCount: 0,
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
  const vaultCreateRef = app.vault.on("create", (file) => {
    if (file && isTrackedPath(file.path)) invalidate();
  });
  const vaultDeleteRef = app.vault.on("delete", (file) => {
    if (file && isTrackedPath(file.path)) invalidate();
  });
  const vaultRenameRef = app.vault.on("rename", (file, oldPath) => {
    if ((file && isTrackedPath(file.path)) || isTrackedPath(oldPath)) invalidate();
  });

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
    readyDispatched = true;
  }

  window.__lifeosRhythm = {
    isReady: isDvIndexReady,
    invalidate,
    getSnapshot,
    getArea
  };

  window.__lifeosRhythmCleanup = () => {
    try { app.metadataCache.offref(metaChangedRef); } catch {}
    try { app.vault.offref(vaultCreateRef); } catch {}
    try { app.vault.offref(vaultDeleteRef); } catch {}
    try { app.vault.offref(vaultRenameRef); } catch {}
    if (indexReadyRef) {
      try { app.metadataCache.offref(indexReadyRef); } catch {}
      indexReadyRef = null;
    }
  };

  /* Auto-Reading View for 01_Areas/*.md (respects Ctrl+Click and manual Ctrl+E) */
  if (typeof window.__lifeosAreaAutoPreviewCleanup === "function") {
    try {
      window.__lifeosAreaAutoPreviewCleanup();
    } catch {}
  }

  const openedAreaPathByLeaf = new WeakMap();

  const enforceAreaPreviewForFile = (file) => {
    const mdLeaves = app.workspace.getLeavesOfType("markdown");
    for (const leaf of mdLeaves) {
      const leafPath = leaf.view?.file?.path || "";
      const prevPath = openedAreaPathByLeaf.get(leaf);
      if (prevPath && leafPath !== prevPath) {
        openedAreaPathByLeaf.delete(leaf);
      }
    }

    if (!file || typeof file.path !== "string") return;
    if (!file.path.startsWith("01_Areas/") || !file.path.endsWith(".md")) return;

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

  app.workspace.onLayoutReady(() => {
    for (const leaf of app.workspace.getLeavesOfType("markdown")) {
      const f = leaf.view?.file;
      if (f && typeof f.path === "string" && f.path.startsWith("01_Areas/") && f.path.endsWith(".md")) {
        enforceAreaPreviewForFile(f);
      }
    }
  });

  window.__lifeosAreaAutoPreviewCleanup = () => {
    try { app.workspace.offref(fileOpenRef); } catch {}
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
-%>
