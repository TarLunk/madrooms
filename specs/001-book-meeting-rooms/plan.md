# Implementation Plan: Бронирование переговорных

**Branch**: `001-book-meeting-rooms` | **Date**: 2026-12-07 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-book-meeting-rooms/spec.md`

## Summary

На широком экране слева календарь месяца и «Мои брони», по центру таймлайн «Альфы» и «Беты» на выбранную дату. Кнопка «Забронировать» и свободный интервал на строке открывают окно создания. Свою бронь меняют и отменяют из того же окна. Правила интервала, пересечения и прошлого живут в чистых функциях с внедрённым `now`. Таймлайн — сетка фиксированного дня 08:00–19:00, без отдельной библиотеки. Экран ходит в сервер только через `BookingApi` и не теряет черновик при отказе. Цвета, шрифты, размеры, отступы и скругления берутся из `ready.so-DESIGN.md`, порядок областей — из спецификации.

## Technical Context

**Language/Version**: TypeScript 5, strict, JSX React 19. Node 22 в CI, Node 26 локально.

**Primary Dependencies**: Next.js 16.5, React 19.3, Tailwind CSS 4. Календарная и таймлайн-библиотеки не добавляются.

**Storage**: Память процесса в `server/store.ts`. Базы данных нет.

**Testing**: `node:test` через `node --experimental-strip-types --test`.

**Target Platform**: Браузер: широкий экран с двумя колонками и ширина 360px, где календарь стоит над таймлайном. Локальный Next.js dev/build.

**Project Type**: Веб-приложение, один экран и mock Route Handlers.

**Performance Goals**: Создание допустимой брони с уже открытого расписания короче 1 минуты. Отдельной цели по частоте запросов нет.

**Constraints**: Без `any`. Часы только аргументом. `GET` расписания не кэшируется. Подписи по-русски. Токены только из `ready.so-DESIGN.md`, палитра рисунка расположения не используется. Зависимости без согласования не ставятся. Бронировать можно только 09:00–18:00, ось таймлайна при этом показывает 08:00–19:00.

**Scale/Scope**: 2 комнаты, один текущий сотрудник, брони одного рабочего дня на комнату, один экран.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Принцип | До исследования | После дизайна |
| --- | --- | --- |
| I. Чистая бизнес-логика | Pass. Правила в `domain/booking.ts`, `now` аргументом, тесты границ | Pass. Хранилище и маршруты только вызывают домен |
| II. Разделение слоёв | Pass. `BookingApi` между экраном и HTTP | Pass. Контракт в `contracts/booking-api.md` |
| III. Сервер — источник истины | Pass. Подсказка не отменяет ответ. Ошибки с кодом. Черновик сохраняется | Pass. Коды `conflict` и `validation` |
| IV. Явные состояния UI | Pass. Расписание, строка комнаты, раздел «Мои брони», окно и отправка — размеченные объединения | Pass. Таблица в `data-model.md` |
| V. Строгая типизация | Pass. `strict` уже включён, граница через `unknown` | Pass. `lib/api/parse.ts` |
| VI. Доступность и 360px | Pass. Клавиатура, текст занятости, на 360px колонки друг под другом и горизонтальная прокрутка оси | Pass. `contracts/screen.md` |
| VII. Минимальная достаточность | Pass. Без базы, входа, участников, повтора и новых пакетов | Pass |
| VIII. Стек | Pass. Next.js, React, TypeScript | Pass. Route Handlers этой версии: `params` как `Promise` |
| IX. Визуальный язык | Pass. Токены из `ready.so-DESIGN.md`, компоновка из спецификации, не из палитры рисунка | Pass. Запасные шрифты Outfit и Public Sans |
| Ограничение зависимостей | Pass. Пакеты не добавляются, таймлайн без библиотеки | Pass |

Нарушений нет. Таблица Complexity Tracking не заполняется.

## Project Structure

### Documentation (this feature)

```text
specs/001-book-meeting-rooms/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── booking-api.md
│   └── screen.md
└── tasks.md             # /speckit-tasks, этим команда не создаётся
```

### Source Code (repository root)

```text
app/
├── layout.tsx
├── page.tsx
├── globals.css
└── api/
    ├── schedule/route.ts
    └── bookings/
        ├── route.ts
        └── [id]/route.ts
components/
├── schedule-screen.tsx
├── schedule-state.ts
├── schedule-state.test.ts
└── copy.ts
domain/
├── booking.ts
├── booking.test.ts
├── month.ts
└── month.test.ts
server/
├── store.ts
└── store.test.ts
lib/api/
├── client.ts
├── http-client.ts
├── parse.ts
└── parse.test.ts
```

**Structure Decision**: Один проект Next.js в корне, без `frontend/` и `backend/`. Домен не импортирует React и Next. Сетка месяца и свободные интервалы дня — чистые функции рядом с правилами брони. Маршруты тонкие: разобрать запрос, вызвать хранилище, вернуть JSON. Экран получает `BookingApi` и не вызывает `fetch`. Окно брони — часть того же экрана, не отдельный маршрут.

## Complexity Tracking

Нарушений конституции нет.
