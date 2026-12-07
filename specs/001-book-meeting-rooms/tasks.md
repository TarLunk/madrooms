---
description: "Task list for meeting-room booking"
---

# Tasks: Бронирование переговорных

**Input**: Design documents from `/specs/001-book-meeting-rooms/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Автотесты включены, потому что конституция требует покрытие граничных случаев чистой логики. Это не TDD по запросу спецификации. Где задача помечена как тест, её пишут раньше реализации того же модуля, и она падает, пока модуля нет.

**Organization**: Задачи сгруппированы по пользовательским историям. Отмеченные пункты уже есть в дереве. Неотмеченные переводят HTTP на контракт из plan.md: `GET /api/bookings?date=`, `POST`, `PATCH`, `DELETE` и тип `Booking`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Можно делать параллельно (другие файлы, нет зависимости от незавершённых задач)
- **[Story]**: История (US1–US5). У настройки, основы и полировки метки истории нет

## Path Conventions

Корень репозитория, как в plan.md: `app/`, `components/`, `domain/`, `server/`, `lib/api/`.

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Скрипт проверки и визуальные токены до функциональных задач

- [X] T001 Добавить скрипт `test` (`node --experimental-strip-types --test`) в `package.json` для `domain/**/*.test.ts`, `server/**/*.test.ts`, `lib/api/**/*.test.ts` и `components/**/*.test.ts`
- [X] T002 [P] Подключить токены `ready.so-DESIGN.md` в `app/globals.css` и запасные шрифты Outfit и Public Sans через `next/font/google` в `app/layout.tsx`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Правила брони, сетка месяца, свободные интервалы, разбор границы и чтение расписания. Без этой фазы истории не начинаются

**⚠️ CRITICAL**: Ни одна пользовательская история не начинается, пока эта фаза не завершена

- [X] T003 [P] Написать падающие тесты границ интервала в `domain/booking.test.ts`
- [X] T004 [P] Написать падающие тесты разбора тела и ответа в `lib/api/parse.test.ts`
- [X] T005 Реализовать правила интервала в `domain/booking.ts` для полей `data-model.md` `Бронь.date`, `Бронь.start`, `Бронь.end`, `Бронь.title` и `Бронь.roomId`; при изменении исключать `Бронь.id` из проверки пересечения. Часы только аргументом `now`
- [X] T006 Реализовать типы `BookingApi` в `lib/api/client.ts` и разбор `unknown` в `lib/api/parse.ts` по `contracts/booking-api.md`, включая поля `data-model.md` `Бронь.roomId`, `Бронь.date`, `Бронь.start`, `Бронь.end` и `Бронь.title`
- [X] T007 [P] Написать падающие тесты начальных данных и чтения дня в `server/store.test.ts`
- [X] T008 Реализовать часы, начальные данные и `getSchedule` в `server/store.ts` по полям `data-model.md` `Комната.id`, `Комната.name`, `Сотрудник.id`, `Бронь.ownerId` и `Бронь.id`. Поле `data-model.md` `Сотрудник.name` не хранить и не отдавать как обязательную подпись
- [X] T009 [P] Написать падающие тесты сетки месяца в `domain/month.test.ts`: неделя с понедельника и дни соседних месяцев в полных неделях
- [X] T010 Реализовать сетку месяца в `domain/month.ts` по разделу «Сетка месяца» в `data-model.md`. Часы и React не читать
- [X] T011 [P] Написать падающие тесты свободных интервалов в `domain/booking.test.ts` для полей `data-model.md` `Бронь.start` и `Бронь.end`: 30–120 минут целиком, длиннее 120 минут режется по 60, остаток 30–59 остаётся, короче 30 не предлагается, прошедшее начало отбрасывается
- [X] T012 Добавить расчёт свободных интервалов и «свободна в текущую минуту» в `domain/booking.ts` по разделу «Ось дня и свободный интервал» в `data-model.md`

**Checkpoint**: Домен, месяц, разбор и чтение дня проходят `pnpm test`. Нового экрана ещё нет

---

## Phase 3: User Story 1 - Просмотр комнат и броней на дату (Priority: P1) 🎯 MVP

**Goal**: На широком экране слева календарь и «Мои брони», по центру таймлайн обеих комнат. Загрузка, пустая строка и ошибка различимы

**Independent Test**: Открыть расписание с начальными бронями. Сегодня у «Альфа» видна чужая бронь, строка «Бета» пустая и не ошибка, в «Мои брони» сегодня пусто. Переход на завтра показывает свою бронь и на таймлайне, и в «Мои брони». Создание, изменение и отмена не нужны

### Tests for User Story 1

- [X] T013 [US1] Написать падающие тесты в `components/schedule-state.test.ts`: `loading` не показывает пустые строки, `ready` держит обе комнаты, пустая строка и пустой раздел «Мои брони» не равны ошибке

### Implementation for User Story 1

- [X] T014 [P] [US1] Записать русские подписи календаря, «Мои брони», легенды таймлайна, загрузки, пустой комнаты, пустого раздела и ошибки загрузки в `components/copy.ts`
- [X] T015 [US1] Собрать состояния в `components/schedule-state.ts` по разделу состояний `data-model.md`: расписание `loading` | `error` | `ready`, строка `empty` | `occupied`, «Мои брони» `empty` | `ready`
- [X] T016 [P] [US1] Отдать день из `app/api/schedule/route.ts`: читать дату из `request.nextUrl`, не оборачивать в `use cache`
- [X] T017 [P] [US1] Реализовать `getSchedule` в `lib/api/http-client.ts` через `BookingApi` из `lib/api/client.ts`
- [X] T018 [US1] Собрать календарь, «Мои брони» и таймлайн в `components/schedule-screen.tsx` по `contracts/screen.md`. Строка показывает `data-model.md` `Комната.name`. Блок брони показывает `data-model.md` `Бронь.start`, `Бронь.end` и `Бронь.title`. В «Мои брони» попадают только записи с `data-model.md` `Бронь.ownerId` равным `self` на `data-model.md` `Бронь.date` выбранного дня. Ось 08:00–19:00 без новой библиотеки
- [X] T019 [US1] Подключить экран к `app/page.tsx` и передать HTTP-клиент из `lib/api/http-client.ts`. Сегодняшние часы брать на запросе, не при пререндере

**Checkpoint**: Просмотр дня работает отдельно. Пустая «Бета» остаётся строкой рядом с «Альфой»

---

## Phase 4: User Story 2 - Создание брони (Priority: P2)

**Goal**: «Забронировать» и свободный интервал на строке открывают окно. Прошедшую дату и уже показанную занятость выбрать нельзя. Остальные нарушения объясняются по-русски и всё равно решаются сервером

**Independent Test**: На завтрашней дате в «Альфа» создать допустимую бронь через окно и увидеть её на таймлайне и в «Мои брони». Закрытие окна без сохранения бронь не создаёт. Правка и отмена не нужны

### Implementation for User Story 2

- [X] T020 [US2] Добавить `createBooking` в `server/store.ts`. Владелец новой записи — `self` по `data-model.md` `Бронь.ownerId`
- [X] T021 [P] [US2] Принять `POST` в `app/api/bookings/route.ts` и вернуть коды из `contracts/booking-api.md`
- [X] T022 [P] [US2] Добавить `createBooking` в `lib/api/http-client.ts`
- [X] T023 [US2] Написать падающий тест состояния `submitting` и закрытого окна в `components/schedule-state.test.ts`, затем реализовать окно `closed` | `create` в `components/schedule-state.ts`
- [X] T024 [US2] Добавить окно создания в `components/schedule-screen.tsx` и русские причины в `components/copy.ts`: кнопка «Забронировать», выбор свободного интервала, длительности 30/60/90/120 минут, прошедшая дата без создания, показанное пересечение не записывается в поля, прочие нарушения остаются в полях

**Checkpoint**: Создание работает поверх просмотра. Повторная отправка во время `submitting` не уходит

---

## Phase 5: User Story 3 - Отказ из-за конфликта при сохранении (Priority: P2)

**Goal**: Сервер отклоняет интервал, который экран ещё показывал свободным. Окно остаётся открытым, сообщение называет комнату и время, таймлайн обновляется, черновик остаётся

**Independent Test**: Получить от `BookingApi` код `conflict` на сохранении и проверить сообщение, обновлённый таймлайн и те же поля окна. Успешная правка не нужна

### Tests for User Story 3

- [X] T025 [US3] Написать падающий тест в `components/schedule-state.test.ts`: `conflict` оставляет окно открытым и сохраняет черновик, иной отказ даёт повтор

### Implementation for User Story 3

- [X] T026 [US3] Добавить состояния `conflict` и ошибки сохранения в `components/schedule-state.ts` по разделу отправки `data-model.md`
- [X] T027 [US3] Показать конфликт и иной отказ в открытом окне `components/schedule-screen.tsx`, обновить таймлайн и собрать русскую фразу с комнатой и временем в `components/copy.ts`

**Checkpoint**: Отказ `conflict` не затирает комнату, дату, начало, окончание и название и не закрывает окно

---

## Phase 6: User Story 4 - Редактирование своей брони (Priority: P3)

**Goal**: Сотрудник открывает свою бронь с таймлайна и меняет её. Чужую изменить нельзя. Своя бронь не конфликтует сама с собой

**Independent Test**: Открыть начальную свою бронь на завтра, изменить время и название. У чужой брони выбор не открывает окно

### Implementation for User Story 4

- [X] T028 [US4] Добавить `updateBooking` в `server/store.ts`: чужой `data-model.md` `Бронь.ownerId` даёт `forbidden`, та же `data-model.md` `Бронь.id` не пересекается сама с собой
- [X] T029 [P] [US4] Принять `PATCH` в `app/api/bookings/[id]/route.ts` с `await ctx.params` и типом `RouteContext<'/api/bookings/[id]'>`
- [X] T030 [P] [US4] Добавить `updateBooking` в `lib/api/http-client.ts`
- [X] T031 [US4] Открывать окно `edit` из своей брони на таймлайне в `components/schedule-screen.tsx`. Чужую бронь по `data-model.md` `Бронь.ownerId` не открывать

**Checkpoint**: Правка своей будущей брони видна после повторного открытия даты. Чужую бронь экран не меняет

---

## Phase 7: User Story 5 - Отмена брони с подтверждением (Priority: P4)

**Goal**: Своя бронь удаляется только после подтверждения с комнатой, датой и временем. Отказ от вопроса ничего не меняет

**Independent Test**: Из окна своей брони открыть подтверждение, отказаться, затем подтвердить. У чужой брони действия отмены нет

### Implementation for User Story 5

- [X] T032 [US5] Добавить `deleteBooking` в `server/store.ts` с отказом `forbidden` для чужого `data-model.md` `Бронь.ownerId`
- [X] T033 [P] [US5] Принять `DELETE` в `app/api/bookings/[id]/route.ts`
- [X] T034 [P] [US5] Добавить `deleteBooking` в `lib/api/http-client.ts`
- [X] T035 [US5] Спросить подтверждение по-русски из окна своей брони в `components/schedule-screen.tsx` и `components/copy.ts`. Отказ и Escape оставляют бронь. Пока удаление `submitting`, второе подтверждение не уходит

**Checkpoint**: Подтверждённая отмена не возвращается при повторном открытии даты

---

## Phase 8: Контракт HTTP

**Purpose**: Граница HTTP совпадает с разделом «Контракт» в plan.md и с `contracts/booking-api.md`. Отдельного `GET /api/schedule` нет. Экран по `contracts/screen.md` не переверстывается.

**Independent Test**: `GET /api/bookings?date=YYYY-MM-DD` читает дату из `request.nextUrl`, не кэшируется и возвращает брони только этой даты. `POST /api/bookings` создаёт одну бронь, `PATCH /api/bookings/:id` меняет её, `DELETE /api/bookings/:id` удаляет. В теле `POST` и `PATCH` нет `id`. Пустая строка и строка из пробелов не становятся названием.

### Tests for the contract

- [X] T039 [P] Переписать падающие проверки в `lib/api/parse.test.ts`: тело без `id` — это `date`, `start`, `end` и необязательный `title`; пустое и пробельное название не сохраняется; `conflict` содержит `date`, `start`, `end`
- [X] T040 [P] Дописать падающую проверку чтения даты в `server/store.test.ts`: в списке только брони этой даты, новая запись получает `data-model.md` `Бронь.ownerId` равный `self`, пересечение считается внутри одной `data-model.md` `Бронь.roomId` и одной `data-model.md` `Бронь.date`

### Implementation for the contract

- [X] T041 Заменить `Booking` и `BookingApi` в `lib/api/client.ts` на контракт: `getBookings(date)`, `createBooking`, `updateBooking`, `deleteBooking`. В JSON брони только `id`, `date`, `start`, `end` и необязательный `title`. `id` назначает сервер и в тело не входит
- [X] T042 Привести разбор в `lib/api/parse.ts` к T041 для полей `data-model.md` `Бронь.date`, `Бронь.start`, `Бронь.end` и `Бронь.title`. Крайние пробелы названия снимать. Ошибку `conflict` читать как `date`, `start`, `end` из `contracts/booking-api.md`
- [X] T043 В `server/store.ts` заменить чтение дня списком броней даты. Запись хранит `data-model.md` `Бронь.id`, `Бронь.roomId`, `Бронь.ownerId`, `Бронь.date`, `Бронь.start`, `Бронь.end` и `Бронь.title`. В ответ сериализовать только контрактный `Booking`. Пересечение и `forbidden` по-прежнему смотрят `Бронь.roomId` и `Бронь.ownerId`. Новая бронь принадлежит `data-model.md` `Сотрудник.id` `self`. При `PATCH` оставлять уже записанный `Бронь.roomId`. При `POST` `createBooking` по-прежнему принимает `Бронь.roomId` аргументом хранилища: тело контракта его не содержит, обработчик сам комнату не подставляет
- [X] T044 Принять `GET` с `date` и `POST` в `app/api/bookings/route.ts`. `GET` читает `request.nextUrl` и не оборачивается в `use cache`. Удалить `app/api/schedule/route.ts`
- [X] T045 [P] Отдавать из `PATCH` и `DELETE` в `app/api/bookings/[id]/route.ts` контрактный `Booking` и `{ "ok": true }`. Контекст остаётся `RouteContext<'/api/bookings/[id]'>`, `params` — `Promise`
- [X] T046 Заменить `getSchedule` на `getBookings` в `lib/api/http-client.ts`
- [X] T047 Перевести загрузку дня в `components/schedule-screen.tsx` и `components/schedule-state.ts` на `getBookings`. Колонки оставить по `data-model.md` `Комната.id` и `Комната.name`: справочник комнат экран берёт не из брони. Блок на шкале показывает `data-model.md` `Бронь.start`, `Бронь.end` и `Бронь.title`. Черновик окна держит выбранную комнату локально и не кладёт её в JSON. Свою и чужую бронь различать текстом по `data-model.md` `Бронь.ownerId` экран может только для броней, открытых в этом сеансе: после `GET` владельца в ответе нет, чужая бронь на редактирование не открывается

**Checkpoint**: `pnpm test` зелёный, `/api/schedule` отсутствует, день экрана приходит из `GET /api/bookings?date=`

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Сверка токенов после новой вёрстки и полный прогон quickstart

- [X] T036 [P] Сверить `app/globals.css` с `ready.so-DESIGN.md` после таймлайна и окна: не добавлять цвета, размеры, отступы и радиусы вне этого файла
- [X] T037 [P] Включить `pnpm test` в `.github/workflows/ci.yml`
- [X] T038 Пройти команды и браузерные сценарии из `specs/001-book-meeting-rooms/quickstart.md`, включая ширину 360px
- [X] T048 Привести сценарии `specs/001-book-meeting-rooms/quickstart.md` к четырём комнатам, `GET /api/bookings?date=` и `contracts/screen.md`, затем пройти их, включая ширину 360px

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: сразу
- **Foundational (Phase 2)**: после Setup. Блокирует все истории
- **User Stories (Phase 3–7)**: после Phase 2. Общие файлы `components/schedule-screen.tsx`, `components/schedule-state.ts`, `components/copy.ts` меняются по порядку историй
- **Контракт HTTP (Phase 8)**: после историй. Меняет границу, на которой уже стоят US1–US5
- **Polish (Phase 9)**: после контракта HTTP

### User Story Dependencies

- **US1 (P1)**: после Phase 2. От других историй не зависит
- **US2 (P2)**: после US1, потому что окно живёт на том же экране
- **US3 (P2)**: после US2, потому что конфликт приходит ответом на сохранение из окна
- **US4 (P3)**: после US1. Начальной своей брони на завтра достаточно, создание из US2 не обязательно
- **US5 (P4)**: после US4, потому что подтверждение отмены открывается из окна своей брони

### Within Each User Story

- Падающий тест модуля — раньше реализации того же модуля
- Правило в `domain/booking.ts` — раньше записи в `server/store.ts`
- Метод хранилища — раньше маршрута, который его вызывает
- `lib/api/http-client.ts` и маршрут одной истории параллельны: разные файлы
- Экран — после состояния, текстов и клиента

### Parallel Opportunities

- T001 и T002 параллельны
- T003, T004 и T007 параллельны
- T009 и T011 параллельны
- T014, T016 и T017 параллельны после Phase 2
- T021 и T022 параллельны после T020
- T029 и T030 параллельны после T028
- T033 и T034 параллельны после T032
- T036 и T037 параллельны
- T039 и T040 параллельны
- T045 параллельна T044: разные файлы маршрутов, обе после T043
- T018, T024, T027, T031, T035 и T047 не параллельны: они правят `components/schedule-screen.tsx`

---

## Parallel Example: User Story 1

```bash
# После Phase 2, разные файлы:
# T014 components/copy.ts
# T016 app/api/schedule/route.ts — сделано; Phase 8 заменяет этот маршрут на app/api/bookings/route.ts
# T017 lib/api/http-client.ts

# T015 components/schedule-state.ts ждёт T013
# T018 components/schedule-screen.tsx ждёт T010, T012, T014, T015 и T017
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1 и Phase 2, включая `domain/month.ts` и свободные интервалы
2. Phase 3: календарь, «Мои брони» и таймлайн
3. Остановиться и проверить независимый тест US1

### Incremental Delivery

1. Основа → просмотр (MVP)
2. Окно создания
3. Конфликт при сохранении
4. Правка своей брони с таймлайна
5. Отмена с подтверждением
6. Phase 8: `GET /api/bookings?date=` и тип `Booking` без отдельного `/api/schedule`
7. Phase 9: quickstart по текущему экрану и контракту

### Parallel Team Strategy

После Phase 2 один человек ведёт экран по порядку US1 → US2 → US3 → US4 → US5. Маршруты создания, правки и отмены уже есть. Правки одного и того же файла экрана не делить.

---

## Notes

- `[P]` — другие файлы и нет ожидания незавершённой задачи
- Метка `[USn]` только у задач историй
- Компоновка экрана берётся из `contracts/screen.md`, токены — из `ready.so-DESIGN.md`
- Новые пакеты, включая библиотеку таймлайна, не добавлять
- T001–T050 выполнены. T049 оставляет черновик и показывает ошибку, если после конфликта шкала не обновилась
- В JSON брони только поля контракта. `data-model.md` `Бронь.roomId` и `Бронь.ownerId` остаются внутри `server/store.ts`

## Phase 10: Convergence

- [X] T049 Если после конфликта обновление таймлайна в `components/schedule-screen.tsx` не удалось, показать ошибку загрузки и повтор, не очищая черновик окна per spec: Edge Cases (partial)
- [X] T050 Зафиксировать текущую левую панель в `spec.md` и `contracts/screen.md`: без отдельного заголовка, сверху календарь, ниже «Мои брони» per plan: contracts/screen.md (missing)
