<%*
const rawTitle = await tp.system.prompt("Project title");
if (!rawTitle || !rawTitle.trim()) {
  return;
}

const runtime = window.__lifeos;
if (!runtime?.utils?.safeTitle || !runtime?.ops?.findDuplicateInFolder) {
  new Notice("LifeOS is initializing, try again in a second.", 3000);
  return;
}

const safeTitle = runtime.utils.safeTitle(rawTitle);
if (!safeTitle) {
  new Notice("Invalid project title.");
  return;
}

const folderPath = "02_Projects";
const folder = app.vault.getAbstractFileByPath(folderPath);
if (!folder || !("children" in folder)) {
  new Notice("Folder 02_Projects not found.");
  return;
}

if (runtime.ops.findDuplicateInFolder(folder, folderPath, safeTitle)) {
  new Notice(`Project "${safeTitle}" already exists.`);
  return;
}

const tpl = tp.file.find_tfile("99_Meta/Templates/tpl-project.md");
if (!tpl) {
  new Notice("Template 99_Meta/Templates/tpl-project.md not found.");
  return;
}

await tp.file.create_new(tpl, safeTitle, true, folder);
-%>