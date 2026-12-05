---
type: note
title: "Audit Attachments"
created: 2026-11-29
---

Finds unused files in `99_Meta/Attachments` (excluding `99_Meta/Attachments/Heavy/`) using two signals: the `metadataCache.resolvedLinks` graph and exact reference scanning (`[[...]]`, `](...)`, `src=`) across all `.md` and `.base` files (including URL-encoded filenames).

```dataviewjs
const rootPrefix = "99_Meta/Attachments/";
const heavyPrefix = "99_Meta/Attachments/Heavy/";
const selfPath = "99_Meta/Audit_Attachments.md";

const escapeRegExp = (str) => String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const formatBytes = (bytes) => {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const scanAndRender = async () => {
  dv.container.replaceChildren();

  const toolbar = dv.container.createDiv();
  toolbar.style.display = "flex";
  toolbar.style.alignItems = "center";
  toolbar.style.justifyContent = "space-between";
  toolbar.style.gap = "12px";
  toolbar.style.marginBottom = "12px";

  const statusEl = toolbar.createSpan({ text: "Scanning attachments..." });
  const refreshBtn = toolbar.createEl("button", {
    text: "Rescan",
    attr: { type: "button" }
  });
  refreshBtn.addEventListener("click", () => scanAndRender());

  const attachmentFiles = app.vault
    .getFiles()
    .filter((f) => f.path.startsWith(rootPrefix) && !f.path.startsWith(heavyPrefix) && f.name !== ".gitkeep")
    .sort((a, b) => a.path.localeCompare(b.path, "en"));

  const resolvedTargets = new Set();
  const resolvedLinks = app.metadataCache.resolvedLinks || {};
  for (const sourcePath of Object.keys(resolvedLinks)) {
    if (sourcePath === selfPath) continue;
    const targetMap = resolvedLinks[sourcePath] || {};
    for (const targetPath of Object.keys(targetMap)) {
      resolvedTargets.add(targetPath);
    }
  }

  const textFiles = app.vault
    .getFiles()
    .filter((f) => (f.extension === "md" || f.extension === "base") && f.path !== selfPath);

  const rawContents = await Promise.all(
    textFiles.map(async (f) => {
      try {
        return await app.vault.cachedRead(f);
      } catch {
        return "";
      }
    })
  );

  const orphans = [];
  for (const file of attachmentFiles) {
    if (resolvedTargets.has(file.path)) continue;

    const needles = Array.from(
      new Set([
        file.path,
        file.name,
        encodeURI(file.path),
        encodeURI(file.name),
        encodeURIComponent(file.name)
      ])
    ).filter(Boolean);

    const patterns = needles.map(
      (needle) =>
        new RegExp(
          `(?:\\[\\[|\\]\\(|src\\s*=\\s*["']?|href\\s*=\\s*["']?|["'\\/])(?:[^\\]\\)"'\\r\\n]*\\/)?${escapeRegExp(needle)}(?=[\\]|#\\)"'\\s?&]|$)`,
          "i"
        )
    );

    let foundInRaw = false;
    for (const content of rawContents) {
      for (const re of patterns) {
        if (re.test(content)) {
          foundInRaw = true;
          break;
        }
      }
      if (foundInRaw) break;
    }

    if (!foundInRaw) {
      orphans.push(file);
    }
  }

  const totalBytes = orphans.reduce((sum, f) => sum + (f.stat?.size || 0), 0);
  statusEl.textContent = `Total attachments: ${attachmentFiles.length} · Orphans: ${orphans.length} (${formatBytes(totalBytes)})`;

  if (orphans.length === 0) {
    dv.paragraph("No unused attachments found.");
    return;
  }

  const table = dv.container.createEl("table");
  const thead = table.createEl("thead");
  const headRow = thead.createEl("tr");
  headRow.createEl("th", { text: "File" });
  headRow.createEl("th", { text: "Size" });
  headRow.createEl("th", { text: "Action" });

  const tbody = table.createEl("tbody");
  for (const file of orphans) {
    const tr = tbody.createEl("tr");
    const pathTd = tr.createEl("td");
    pathTd.createEl("code", { text: file.path });

    tr.createEl("td", { text: formatBytes(file.stat?.size || 0) });

    const actionTd = tr.createEl("td");
    const trashBtn = actionTd.createEl("button", {
      text: "Move to Trash",
      attr: { type: "button" }
    });

    trashBtn.addEventListener("click", async () => {
      trashBtn.disabled = true;
      trashBtn.textContent = "Deleting...";
      try {
        const res = await app.fileManager.trashFile(file);
        const stillExists = Boolean(app.vault.getAbstractFileByPath(file.path));
        const ok = res === false ? false : !stillExists;
        if (!ok) {
          trashBtn.disabled = false;
          trashBtn.textContent = "Move to Trash";
          new Notice(`Failed to move ${file.name} to trash.`, 3500);
          return;
        }
        tr.remove();
        new Notice(`Moved to trash: ${file.name}`, 2500);
        await scanAndRender();
      } catch (err) {
        trashBtn.disabled = false;
        trashBtn.textContent = "Move to Trash";
        console.error("LifeOS trashFile error:", err);
        new Notice(`Error deleting ${file.name}: ${err?.message || err}`, 3500);
      }
    });
  }
};

await scanAndRender();
```
