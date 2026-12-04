<%*
const projectTitle = tp.file.title;

const areas = [
  { label: "Технологии", sphere: "tech", link: "[[01_Areas/Tech|Технологии]]", cover: "[[99_Meta/Covers/area-tech.svg]]" },
  { label: "Карьера", sphere: "career", link: "[[01_Areas/Career|Карьера]]", cover: "[[99_Meta/Covers/area-career.svg]]" },
  { label: "Обучение", sphere: "study", link: "[[01_Areas/Study|Обучение]]", cover: "[[99_Meta/Covers/area-study.svg]]" },
  { label: "Здоровье", sphere: "health", link: "[[01_Areas/Health|Здоровье]]", cover: "[[99_Meta/Covers/area-health.svg]]" },
  { label: "Хобби", sphere: "hobby", link: "[[01_Areas/Hobby|Хобби]]", cover: "[[99_Meta/Covers/area-hobby.svg]]" },
  { label: "Жизнь", sphere: "life", link: "[[01_Areas/Life|Жизнь]]", cover: "[[99_Meta/Covers/area-life.svg]]" }
];

const pickedArea = (await tp.system.suggester(
  areas.map((a) => a.label),
  areas,
  false,
  "Выбери сферу жизни"
)) || areas[5];

const statuses = ["Active", "Backlog", "Paused", "Done", "Archived"];
const pickedStatus = (await tp.system.suggester(
  [
    "Active — сразу в фокус",
    "Backlog — в планах",
    "Paused — на паузе",
    "Done — завершён",
    "Archived — в архив"
  ],
  statuses,
  false,
  "Начальный статус"
)) || "Active";

const priorities = ["Критичный", "Высокий", "Средний", "Низкий"];
const pickedPriority = (await tp.system.suggester(
  ["Критичный", "Высокий", "Средний", "Низкий"],
  priorities,
  false,
  "Приоритет проекта"
)) || "Средний";

const rawDue = await tp.system.prompt("Дедлайн (YYYY-MM-DD, оставь пустым если без срока)", "");
const trimmedDue = rawDue ? rawDue.trim() : "";
const dueValue = /^\d{4}-\d{2}-\d{2}$/.test(trimmedDue) ? trimmedDue : "";
if (trimmedDue && !dueValue) {
  new Notice("Формат дедлайна должен быть YYYY-MM-DD — поле due пропущено.");
}
-%>
---
type: project
title: "<% projectTitle.replace(/\\/g, '\\\\').replace(/"/g, '\\"') %>"
status: <% pickedStatus %>
area: "<% pickedArea.link %>"
priority: <% pickedPriority %>
<%* if (dueValue) { -%>
due: <% dueValue %>
<%* } -%>
cover: "<% pickedArea.cover %>"
created: <% tp.date.now("YYYY-MM-DD") %>
tasks_done: 0
tasks_total: 0
tasks_uncompleted: 0
cssclasses: [note-project, sphere-<% pickedArea.sphere %>]
---

Краткая цель проекта и критерий завершения.

## Задачи

## Связанные заметки

![[98_Bases/Related.base]]
