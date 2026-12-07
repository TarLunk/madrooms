# Implementation Plan: Бронирование переговорных

**Branch**: `001-book-meeting-rooms` | **Date**: 2026-12-07 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-book-meeting-rooms/spec.md`

## Summary

Белая область расписания занимает весь экран. Календарь и «Мои брони» выезжают слева по гамбургеру и не сужают таймлайн. По центру вертикальная шкала четырёх комнат на дату из параметра `date`. Свободное время на шкале окно не открывает: его открывает «Забронировать». Свою бронь меняют и удаляют из того же окна. Правила интервала, пересечения и прошлого живут в чистых функциях с внедрённым `now`. Ось — сетка 08:00–19:00 без отдельной библиотеки. Экран ходит в сервер только через `BookingApi` и не теряет черновик при отказе. Цвета, шрифты, размеры, отступы и скругления берутся из `ready.so-DESIGN.md`; явные отступления записаны ниже. Компоновка — из [contracts/screen.md](contracts/screen.md). HTTP броней — ниже и в [contracts/booking-api.md](contracts/booking-api.md).

## Контракт

```http
GET /api/bookings?date=YYYY-MM-DD
POST /api/bookings
PATCH /api/bookings/:id
DELETE /api/bookings/:id
```

`GET` отдаёт брони указанной даты и не кэшируется: обработчик читает `request.nextUrl`. `POST` создаёт бронь. `PATCH` меняет бронь `:id`. `DELETE` удаляет её. Отдельного `GET /api/schedule` в этом контракте нет.

```ts
type Booking = {
  id: string;
  date: string; // YYYY-MM-DD
  start: string; // HH:mm
  end: string; // HH:mm
  title?: string;
  roomId?: "alpha" | "beta" | "gamma" | "delta";
  ownerId?: "self" | "other";
};
```

`id` назначает сервер. В теле `POST` и `PATCH` его нет. `title` необязателен. Пустая строка и строка из пробелов не сохраняются как название. `roomId` и `ownerId` нужны шкале: без комнаты блок некуда поставить, без владельца своя бронь не открывается. `POST` и `PATCH` принимают `roomId` выбранной комнаты. В `POST` он обязателен: бронь без комнаты шкала не показала бы.

## Technical Context

**Language/Version**: TypeScript 5, strict, JSX React 19. Node 22 в CI, Node 26 локально.

**Primary Dependencies**: Next.js 16.5, React 19.3, Tailwind CSS 4. Календарная и таймлайн-библиотеки не добавляются.

**Storage**: Память процесса в `server/store.ts`. Базы данных нет.

**Testing**: `node:test` через `node --experimental-strip-types --test`.

**Target Platform**: Браузер. Широкий экран: панель 352px поверх таймлайна. Уже 640px панель на всю ширину, окно брони — нижняя панель. Ширина 360px остаётся пригодной. Локальный Next.js dev/build.

**Project Type**: Веб-приложение, один экран и mock Route Handlers.

**Performance Goals**: Создание допустимой брони с уже открытого расписания короче 1 минуты. Отдельной цели по частоте запросов нет.

**Constraints**: Без `any`. Часы только аргументом. `GET /api/bookings?date=` не кэшируется. Подписи по-русски. Токены из `ready.so-DESIGN.md`, палитра рисунка расположения не используется. Зависимости без согласования не ставятся. Бронировать можно только 09:00–18:00, ось показывает 08:00–19:00. Меню времени предлагает шаг 5 минут и только этот рабочий отрезок. Смена даты не перерисовывает сетку шкалы и не перезагружает страницу: адрес обновляется через `history.replaceState`.

**Scale/Scope**: 4 комнаты, один текущий сотрудник, брони одного рабочего дня на комнату, один экран.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Принцип | До исследования | После дизайна |
| --- | --- | --- |
| I. Чистая бизнес-логика | Pass. Правила в `domain/booking.ts`, `now` аргументом, тесты границ | Pass. Хранилище и маршруты только вызывают домен |
| II. Разделение слоёв | Pass. `BookingApi` между экраном и HTTP | Pass. Контракт в `contracts/booking-api.md` |
| III. Сервер — источник истины | Pass. Подсказка не отменяет ответ. Ошибки с кодом. Черновик сохраняется | Pass. Коды `conflict` и `validation` |
| IV. Явные состояния UI | Pass. Расписание, строка комнаты, раздел «Мои брони», окно и отправка — размеченные объединения | Pass. Таблица в `data-model.md` |
| V. Строгая типизация | Pass. `strict` уже включён, граница через `unknown` | Pass. `lib/api/parse.ts` |
| VI. Доступность и 360px | Pass. Клавиатура, текст своей и чужой брони. На 360px панель на всю ширину, колонки комнат прокручиваются справа от узкого столбца часов | Pass. `contracts/screen.md` |
| VII. Минимальная достаточность | Pass. Без базы, входа, участников, повтора и новых пакетов | Pass |
| VIII. Стек | Pass. Next.js, React, TypeScript | Pass. Route Handlers этой версии: `params` как `Promise` |
| IX. Визуальный язык | Pass с записанным отступлением. Токены из `ready.so-DESIGN.md`. Кнопка брони — violet на белом. «Удалить бронь» — rose `#8f4d75` из того же документа. Кнопки длительности — 14px и отступ 4px 12px, как у capability labels | Pass. Запасные шрифты Outfit и Public Sans. Отступление в Complexity Tracking |
| Ограничение зависимостей | Pass. Пакеты не добавляются, таймлайн без библиотеки | Pass |

Ворота пройдены. Единственное записанное отступление — в Complexity Tracking.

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
    └── bookings/
        ├── route.ts          # GET ?date= и POST
        └── [id]/route.ts     # PATCH и DELETE
components/
├── booking-app.tsx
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

**Structure Decision**: Один проект Next.js в корне, без `frontend/` и `backend/`. Домен не импортирует React и Next. Сетка месяца и свободные интервалы дня — чистые функции рядом с правилами брони. Свободный интервал на шкале не выбирается. Маршруты тонкие: разобрать запрос, вызвать хранилище, вернуть JSON. Экран получает `BookingApi` и не вызывает `fetch`. Окно брони — часть того же экрана, не отдельный маршрут. Дата экрана — параметр `date` адреса; клиент пишет его через `history.replaceState`, чтобы смена дня не перерисовывала серверный каркас.

## Complexity Tracking

| Нарушение | Почему нужно | Почему проще отвергнуто |
| --- | --- | --- |
| IX. Размер текста кнопок длительности 14px, не из шкалы 16/24/56 | Сотрудник явно попросил меньший шрифт и меньший отступ у «30 мин», «60 мин», «90 мин» и «2 ч». Отступ 4px 12px совпадает с capability labels в `ready.so-DESIGN.md` | Оставить 16px и высоту 44px не выполняет просьбу |
