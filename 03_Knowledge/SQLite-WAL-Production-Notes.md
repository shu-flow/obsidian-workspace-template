---
type: note
title: "Заметки по SQLite WAL в продакшене"
status: evergreen
area: "[[01_Areas/Tech|Технологии]]"
created: 2026-11-29
updated: 2026-12-03
tags: [sqlite, database, ops]
cssclasses: [note-knowledge, sphere-tech]
---

## Суть

- Для одиночного VPS-сервиса SQLite в режиме WAL закрывает 95% задач без отдельного сервера БД.
- Единая блокировка записи и `busy_timeout` полностью убирают `database is locked`.

## Конспект

- Включать `PRAGMA journal_mode=WAL`, `PRAGMA synchronous=NORMAL`, `PRAGMA foreign_keys=ON`, `PRAGMA busy_timeout=5000`.
- Бэкапы снимать только через online backup API (`.backup`), а не простым копированием файла.
- Подробнее по параметрам см. [[03_Resources/SQLite-Pragma-Reference]].

## Связи

- [[01_Areas/Tech|Технологии]]
- [[02_Projects/Webhook-ETL-Pipeline]]
- [[03_Resources/SQLite-Pragma-Reference]]

## Связанные заметки

![[98_Bases/Related.base]]
