<%*
const rawTitle = await tp.system.prompt("Название идеи или заметки");
if (!rawTitle || !rawTitle.trim()) {
  return;
}

const safeTitle = rawTitle
  .trim()
  .replace(/[\\/:*?"<>|#^\[\]]/g, "-")
  .replace(/\.{2,}/g, ".")
  .replace(/\s+/g, " ")
  .replace(/^\.+|\.+$/g, "")
  .trim();

if (!safeTitle) {
  new Notice("Некорректное название заметки.");
  return;
}

const folder = app.vault.getAbstractFileByPath("03_Knowledge");
if (!folder || !("children" in folder)) {
  new Notice("Не найдена папка 03_Knowledge.");
  return;
}

const targetPath = `03_Knowledge/${safeTitle}.md`;
const duplicate =
  app.vault.getAbstractFileByPath(targetPath) ||
  folder.children.find((f) => f.name.toLowerCase() === `${safeTitle}.md`.toLowerCase());

if (duplicate) {
  new Notice(`Заметка «${safeTitle}» уже существует.`);
  return;
}

const tpl = tp.file.find_tfile("99_Meta/Templates/tpl-note.md");
if (!tpl) {
  new Notice("Не найден шаблон 99_Meta/Templates/tpl-note.md.");
  return;
}

await tp.file.create_new(tpl, safeTitle, true, folder);
-%>
