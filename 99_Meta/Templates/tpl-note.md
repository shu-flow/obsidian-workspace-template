<%*
const areas = [
  { label: "Технологии", sphere: "tech", link: "[[01_Areas/Tech|Технологии]]" },
  { label: "Карьера", sphere: "career", link: "[[01_Areas/Career|Карьера]]" },
  { label: "Обучение", sphere: "study", link: "[[01_Areas/Study|Обучение]]" },
  { label: "Здоровье", sphere: "health", link: "[[01_Areas/Health|Здоровье]]" },
  { label: "Хобби", sphere: "hobby", link: "[[01_Areas/Hobby|Хобби]]" },
  { label: "Жизнь", sphere: "life", link: "[[01_Areas/Life|Жизнь]]" }
];

const pickedArea = (await tp.system.suggester(
  areas.map((a) => a.label),
  areas,
  false,
  "Выбери сферу жизни"
)) || areas[5];
-%>
---
type: note
title: "<% tp.file.title.replace(/\\/g, '\\\\').replace(/"/g, '\\"') %>"
status: seed
area: "<% pickedArea.link %>"
created: <% tp.date.now("YYYY-MM-DD") %>
tags: []
cssclasses: [note-knowledge, sphere-<% pickedArea.sphere %>]
---

## Суть

- 

## Конспект



## Связи

- <% pickedArea.link %>

## Связанные заметки

![[98_Bases/Related.base]]
