---
type: project
title: "Конвейер синхронизации вебхуков"
status: Active
area: "[[01_Areas/Tech|Технологии]]"
priority: Критичный
due: 2026-12-09
cover: "[[99_Meta/Covers/area-tech.svg]]"
created: 2026-10-12
tasks_done: 5
tasks_total: 7
tasks_uncompleted: 2
cssclasses: [note-project, sphere-tech]
---

Идемпотентный приёмник вебхуков с очередью ретраев, дедупликацией по ключу и экспортом в аналитическую БД.

Связанные материалы: [[03_Knowledge/Idempotent-Webhooks-Checklist]], [[03_Knowledge/SQLite-WAL-Production-Notes]].

## Задачи

- [x] [P1] Спроектировать схему таблицы дедупликации и индексов ✅ 2026-10-15
- [x] [P1] Реализовать проверку HMAC-подписи входящих событий ✅ 2026-10-19
- [x] [P2] Добавить экспоненциальный backoff и dead-letter очередь ✅ 2026-10-24
- [x] [P2] Написать интеграционные тесты на повторную доставку ✅ 2026-10-29
- [x] [P2] Подключить структурированные логи и алерты в Telegram ✅ 2026-11-03
- [ ] [P1] Прогнать нагрузочный тест на 500 событий/мин
- [ ] [P2] Оформить runbook по разбору dead-letter очереди

## Связанные заметки

![[98_Bases/Related.base]]
