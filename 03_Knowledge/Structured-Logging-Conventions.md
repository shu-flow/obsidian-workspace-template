---
type: note
title: "Конвенция структурированного логирования"
status: seed
area: "[[01_Areas/Study|Обучение]]"
created: 2026-12-01
updated: 2026-12-01
tags: [logging, python, observability]
cssclasses: [note-knowledge, sphere-study]
---

## Суть

- Логи в формате key-value или JSON позволяют фильтровать инциденты за секунды без сложных регулярок.
- На каждую входящую операцию нужен единый `correlation_id`.

## Конспект

- Обязательные поля: `ts`, `level`, `service`, `event`, `duration_ms`.
- Никогда не логировать токены, заголовки `Authorization` и персональные поля.
- Сверять практику с [[03_Resources/Python-Logging-HowTo]].

## Связи

- [[01_Areas/Study|Обучение]]
- [[02_Projects/Obsidian-CLI-Sync]]
- [[03_Resources/Python-Logging-HowTo]]

## Связанные заметки

![[98_Bases/Related.base]]
