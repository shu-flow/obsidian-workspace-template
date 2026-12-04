<%*
const rawTask = await tp.system.prompt("Новая задача:", "", false);
if (!rawTask || !rawTask.trim()) {
  return;
}

const task = rawTask.trim().replace(/\r?\n+/g, " ");
const today = tp.date.now("YYYY-MM-DD");

const formatIsoLocal = (d) => {
  const yyyy = String(d.getFullYear());
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

const getShiftedIso = (offsetDays) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return formatIsoLocal(d);
};

const refreshDataviewSoft = (delayMs = 200) => {
  setTimeout(() => {
    try {
      app.commands.executeCommandById("dataview:dataview-force-refresh-views");
    } catch {}
  }, delayMs);
};

const buildFallbackDailyContent = (isoDate) => {
  const m = String(isoDate || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const baseDate = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0)
    : (() => {
        const d = new Date();
        d.setHours(12, 0, 0, 0);
        return d;
      })();
  const prevDate = new Date(baseDate);
  prevDate.setDate(prevDate.getDate() - 1);
  const nextDate = new Date(baseDate);
  nextDate.setDate(nextDate.getDate() + 1);
  const prev = formatIsoLocal(prevDate);
  const next = formatIsoLocal(nextDate);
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

const ensureTodayDailySingleOwner = async (isoDate) => {
  const dailyFolderPath = "04_Daily";
  let folder = app.vault.getAbstractFileByPath(dailyFolderPath);
  if (!folder) {
    await app.vault.createFolder(dailyFolderPath);
  }
  const dailyPath = `${dailyFolderPath}/${isoDate}.md`;
  let dailyFile = app.vault.getAbstractFileByPath(dailyPath);
  let createdDaily = false;
  if (dailyFile && !("children" in dailyFile)) {
    return { dailyFile, createdDaily };
  }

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

  if (!dailyFile) {
    dailyFile = await app.vault.create(dailyPath, buildFallbackDailyContent(isoDate));
    createdDaily = true;
  }

  return { dailyFile, createdDaily };
};

const appendTaskToDailyInbox = (content, taskLine) => {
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
      if (!inFence && /^#{1,6}\s/.test(lines[i])) {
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

const getPriorityRank = (prio) => {
  const p = String(prio || "").toLowerCase();
  if (p === "критичный" || p === "1-critical") return 1;
  if (p === "высокий" || p === "2-high") return 2;
  if (p === "средний" || p === "3-medium") return 3;
  if (p === "низкий" || p === "4-low") return 4;
  return 9;
};

const activeProjects = app.vault
  .getMarkdownFiles()
  .filter((f) => f.path.startsWith("02_Projects/"))
  .map((file) => {
    const fm = app.metadataCache.getFileCache(file)?.frontmatter;
    if (!fm || fm.type !== "project" || fm.status !== "Active") return null;
    return {
      file,
      label: String(fm.title || file.basename).trim() || file.basename,
      priorityRank: getPriorityRank(fm.priority)
    };
  })
  .filter(Boolean)
  .sort((a, b) => a.priorityRank - b.priorityRank || a.label.localeCompare(b.label, "ru"));

let targetChoice = { kind: "daily" };

if (activeProjects.length > 0) {
  const labels = [
    `Сегодня (${today} · 04_Daily/)`,
    ...activeProjects.map((p) => `Проект: ${p.label}`)
  ];
  const values = [
    { kind: "daily" },
    ...activeProjects.map((p) => ({ kind: "project", file: p.file, label: p.label }))
  ];
  targetChoice = await tp.system.suggester(labels, values, false, "Куда добавить задачу?");
  if (!targetChoice) {
    return;
  }
}

if (targetChoice.kind === "daily") {
  const taskLine = `- [ ] ${task}`;
  const { dailyFile, createdDaily } = await ensureTodayDailySingleOwner(today);
  if (!dailyFile || "children" in dailyFile) {
    new Notice(`Не удалось открыть ежедневную заметку ${today}.`, 3000);
    return;
  }
  await app.vault.process(dailyFile, (content) => appendTaskToDailyInbox(content, taskLine));
  new Notice(`Добавлено в ${today} → Задачи`, 2500);
  refreshDataviewSoft(createdDaily ? 280 : 160);
  return;
}

const takeTodayChoice = await tp.system.suggester(
  [`Да — взять на сегодня (⏳${today})`, "Нет — оставить в списке проекта"],
  [true, false],
  false,
  `Задача для «${targetChoice.label}»`
);
if (takeTodayChoice === null || takeTodayChoice === undefined) {
  return;
}

const cleanTask = task.replace(/\s*⏳\s*\d{4}-\d{2}-\d{2}/g, "").trim();
if (!cleanTask) {
  new Notice("Введите текст задачи.", 2500);
  return;
}
const projectTaskLine = takeTodayChoice ? `- [ ] ${cleanTask} ⏳${today}` : `- [ ] ${cleanTask}`;
await app.vault.process(targetChoice.file, (content) =>
  appendTaskToProjectContent(content, projectTaskLine)
);
await syncProjectTaskCount(targetChoice.file);
new Notice(
  takeTodayChoice
    ? `Добавлено в «${targetChoice.label}» на сегодня`
    : `Добавлено в «${targetChoice.label}»`,
  2500
);
refreshDataviewSoft(220);
-%>