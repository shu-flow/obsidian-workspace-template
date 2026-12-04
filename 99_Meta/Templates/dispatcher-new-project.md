<%*
const rawTitle = await tp.system.prompt("Название проекта");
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
  new Notice("Некорректное название проекта.");
  return;
}

const folder = app.vault.getAbstractFileByPath("02_Projects");
if (!folder || !("children" in folder)) {
  new Notice("Не найдена папка 02_Projects.");
  return;
}

const targetPath = `02_Projects/${safeTitle}.md`;
const duplicate =
  app.vault.getAbstractFileByPath(targetPath) ||
  folder.children.find((f) => f.name.toLowerCase() === `${safeTitle}.md`.toLowerCase());

if (duplicate) {
  new Notice(`Проект «${safeTitle}» уже существует.`);
  return;
}

const tpl = tp.file.find_tfile("99_Meta/Templates/tpl-project.md");
if (!tpl) {
  new Notice("Не найден шаблон 99_Meta/Templates/tpl-project.md.");
  return;
}

await tp.file.create_new(tpl, safeTitle, true, folder);
-%>
