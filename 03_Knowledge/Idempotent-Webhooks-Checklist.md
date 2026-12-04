---
type: note
title: "Чек-лист идемпотентности вебхуков"
status: evergreen
area: "[[01_Areas/Tech|Технологии]]"
created: 2026-11-28
updated: 2026-12-04
tags: [backend, webhooks, reliability]
cssclasses: [note-knowledge, sphere-tech]
---

## Суть

- Любой внешний вебхук может прийти дважды, не по порядку или с задержкой.
- Ключ дедупликации (`event_id`) должен проверяться атомарно в БД до выполнения побочных эффектов.

## Конспект

1. Проверять HMAC-подпись и окно `timestamp` до парсинга полезной нагрузки.
2. Сохранять `event_id` с уникальным индексом (`INSERT OR IGNORE`) и быстро возвращать `200 OK`.
3. Тяжёлую обработку выносить в фоновую очередь с ограниченным числом ретраев и dead-letter таблицей.

## Связи

- [[01_Areas/Tech|Технологии]]
- [[02_Projects/Webhook-ETL-Pipeline]]

## Связанные заметки

![[98_Bases/Related.base]]
