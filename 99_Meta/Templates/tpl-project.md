<%*
const projectTitle = tp.file.title;

const areas = [
  { label: "Tech", sphere: "tech", link: "[[01_Areas/Tech|Tech]]", cover: "[[99_Meta/Covers/area-tech.webp]]" },
  { label: "Career", sphere: "career", link: "[[01_Areas/Career|Career]]", cover: "[[99_Meta/Covers/area-career.webp]]" },
  { label: "Study", sphere: "study", link: "[[01_Areas/Study|Study]]", cover: "[[99_Meta/Covers/area-study.webp]]" },
  { label: "Health", sphere: "health", link: "[[01_Areas/Health|Health]]", cover: "[[99_Meta/Covers/area-health.webp]]" },
  { label: "Hobby", sphere: "hobby", link: "[[01_Areas/Hobby|Hobby]]", cover: "[[99_Meta/Covers/area-hobby.webp]]" },
  { label: "Life", sphere: "life", link: "[[01_Areas/Life|Life]]", cover: "[[99_Meta/Covers/area-life.webp]]" }
];

const pickedArea = (await tp.system.suggester(
  areas.map((a) => a.label),
  areas,
  false,
  "Select life area"
)) || areas[5];

const statuses = ["Active", "Backlog", "Paused", "Done", "Archived"];
const pickedStatus = (await tp.system.suggester(
  [
    "Active — in focus now",
    "Backlog — planned",
    "Paused — on hold",
    "Done — completed",
    "Archived — archived"
  ],
  statuses,
  false,
  "Initial status"
)) || "Active";

const priorities = ["Critical", "High", "Medium", "Low"];
const pickedPriority = (await tp.system.suggester(
  ["Critical", "High", "Medium", "Low"],
  priorities,
  false,
  "Project priority"
)) || "Medium";

const rawDue = await tp.system.prompt("Due date (YYYY-MM-DD, leave empty if none)", "");
const trimmedDue = rawDue ? rawDue.trim() : "";
const dueValue = /^\d{4}-\d{2}-\d{2}$/.test(trimmedDue) ? trimmedDue : "";
if (trimmedDue && !dueValue) {
  new Notice("Due date must use YYYY-MM-DD format — due field left empty.");
}
-%>
---
type: project
title: "<% projectTitle.replace(/\\/g, '\\\\').replace(/"/g, '\\"') %>"
status: <% pickedStatus %>
area: "<% pickedArea.link %>"
priority: <% pickedPriority %>
due:<% dueValue ? " " + dueValue : "" %>
cover: "<% pickedArea.cover %>"
created: <% tp.date.now("YYYY-MM-DD") %>
tasks_done: 0
tasks_total: 0
tasks_uncompleted: 0
cssclasses: [note-project, sphere-<% pickedArea.sphere %>]
---

Brief project goal and completion criteria.

## Tasks

## Related Notes

![[98_Bases/Related.base]]
