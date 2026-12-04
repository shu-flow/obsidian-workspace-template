---
type: project
title: "Лаборатория паттернов asyncio и очередей"
status: Done
area: "[[01_Areas/Study|Обучение]]"
priority: Средний
due: 2026-06-25
cover: "[[99_Meta/Covers/area-study.svg]]"
created: 2026-05-04
tasks_done: 6
tasks_total: 6
tasks_uncompleted: 0
cssclasses: [note-project, sphere-study]
---

Практический разбор TaskGroup, семафоров, graceful shutdown и контроля конкурентности в Python 3.12+.

Связанные материалы: [[03_Resources/Async-Python-Architecture]].

## Задачи

- [x] [P1] Разобрать structured concurrency и asyncio.TaskGroup ✅ 2026-05-11
- [x] [P2] Реализовать пул воркеров с ограничением RPS через семафор ✅ 2026-05-19
- [x] [P2] Протестировать корректную отмену задач по SIGTERM ✅ 2026-05-27
- [x] [P2] Сравнить поведение таймаутов asyncio.timeout и wait_for ✅ 2026-06-05
- [x] [P2] Написать бенчмарк пакетной записи в SQLite WAL ✅ 2026-06-14
- [x] [P1] Свести выводы в шпаргалку для боевых сервисов ✅ 2026-06-22

## Связанные заметки

![[98_Bases/Related.base]]
