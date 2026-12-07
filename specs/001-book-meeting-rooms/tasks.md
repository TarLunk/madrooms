---
description: "Task list for meeting-room booking"
---

# Tasks: Бронирование переговорных

**Input**: Design documents from `/specs/001-book-meeting-rooms/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Автотесты включены, потому что конституция требует покрытие граничных случаев чистой логики. Это не TDD по запросу спецификации. Где задача помечена как тест, её пишут раньше реализации того же модуля, и она падает, пока модуля нет.

**Organization**: Задачи сгруппированы по пользовательским историям. Истории можно проверять отдельно после общей основы.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Можно делать параллельно (другие файлы, нет зависимости от незавершённых задач)
- **[Story]**: История (US1–US5). У настройки, основы и полировки метки истории нет

## Path Conventions

Корень репозитория, как в plan.md: `app/`, `components/`, `domain/`, `server/`, `lib/api/`.

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Скрипт проверки и визуальные токены до функциональных задач

- [ ] T001 Добавить скрипт `test` (`node --experimental-strip-types --test`) в `package.json` для `domain/**/*.test.ts`, `server/**/*.test.ts`, `lib/api/**/*.test.ts` и `components/**/*.test.ts`
- [ ] T002 [P] Подключить токены `ready.so-DESIGN.md` в `app/globals.css` и запасные шрифты Outfit и Public Sans через `next/font/google` в `app/layout.tsx`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Правила брони, разбор границы и чтение расписания. Без этой фазы истории не начинаются

**⚠️ CRITICAL**: Ни одна пользовательская история не начинается, пока эта фаза не завершена

- [ ] T003 [P] Написать падающие тесты границ интервала в `domain/booking.test.ts`
- [ ] T004 [P] Написать падающие тесты разбора тела и ответа в `lib/api/parse.test.ts`
- [ ] T005 Реализовать правила интервала в `domain/booking.ts` для полей `data-model.md` `Бронь.date`, `Бронь.start`, `Бронь.end`, `Бронь.title` и `Бронь.roomId`; при изменении исключать `Бронь.id` из проверки пересечения. Часы только аргументом `now`
- [ ] T006 Реализовать типы `BookingApi` в `lib/api/client.ts` и разбор `unknown` в `lib/api/parse.ts` по `contracts/booking-api.md`, включая поля `data-model.md` `Бронь.roomId`, `Бронь.date`, `Бронь.start`, `Бронь.end` и `Бронь.title`
- [ ] T007 [P] Написать падающие тесты начальных данных и чтения дня в `server/store.test.ts`
- [ ] T008 Реализовать часы, начальные данные и `getSchedule` в `server/store.ts` по полям `data-model.md` `Комната.id`, `Комната.name`, `Сотрудник.id`, `Бронь.ownerId` и `Бронь.id`. Поле `data-model.md` `Сотрудник.name` не хранить и не отдавать как обязательную подпись

**Checkpoint**: Домен, разбор и чтение дня проходят `pnpm test`. Экрана ещё нет

---

## Phase 3: User Story 1 - Просмотр комнат и броней на дату (Priority: P1) 🎯 MVP

**Goal**: Сотрудник открывает сегодня, выбирает дату и комнату и видит брони. Загрузка, пустой день и ошибка различимы

**Independent Test**: Открыть расписание с начальными бронями, сменить дату и комнату. Создание, изменение и отмена не нужны

### Tests for User Story 1

- [ ] T009 [P] [US1] Написать падающие тесты состояний загрузки, пустого дня и ошибки в `components/schedule-state.test.ts`

### Implementation for User Story 1

- [ ] T010 [P] [US1] Записать русские подписи просмотра, загрузки, пустого дня и ошибки загрузки в `components/copy.ts`
- [ ] T011 [US1] Собрать состояния расписания в `components/schedule-state.ts` по разделу состояний `data-model.md`: `loading`, `error`, `empty`, `ready`
- [ ] T012 [P] [US1] Отдать день из `app/api/schedule/route.ts`: читать дату из `request.nextUrl`, не оборачивать в `use cache`
- [ ] T013 [P] [US1] Реализовать `getSchedule` в `lib/api/http-client.ts` через `BookingApi` из `lib/api/client.ts`
- [ ] T014 [US1] Собрать просмотр даты, списка комнат и выбранной комнаты в `components/schedule-screen.tsx` по `contracts/screen.md`
- [ ] T015 [US1] Подключить экран к `app/page.tsx` и передать HTTP-клиент из `lib/api/http-client.ts`

**Checkpoint**: Просмотр дня работает отдельно. Пустая «Бета» на сегодня не выглядит как ошибка

---

## Phase 4: User Story 2 - Создание брони (Priority: P2)

**Goal**: Сотрудник создаёт бронь на свободное допустимое время. Прошедшую дату и уже показанную занятость выбрать нельзя. Остальные нарушения объясняются по-русски и всё равно решаются сервером

**Independent Test**: На завтрашней дате в «Альфа» создать допустимую бронь и увидеть её в списке. Правка и отмена не нужны

### Implementation for User Story 2

- [ ] T016 [US2] Добавить `createBooking` в `server/store.ts`. Владелец новой записи — `self` по `data-model.md` `Бронь.ownerId`
- [ ] T017 [P] [US2] Принять `POST` в `app/api/bookings/route.ts` и вернуть коды из `contracts/booking-api.md`
- [ ] T018 [P] [US2] Добавить `createBooking` в `lib/api/http-client.ts`
- [ ] T019 [US2] Написать падающий тест состояния `submitting` в `components/schedule-state.test.ts`, затем реализовать его в `components/schedule-state.ts`
- [ ] T020 [US2] Добавить форму создания в `components/schedule-screen.tsx` и русские причины в `components/copy.ts`: прошедшая дата и показанное пересечение не выбираются, прочие нарушения остаются в полях

**Checkpoint**: Создание работает поверх просмотра. Повторная отправка во время `submitting` не уходит

---

## Phase 5: User Story 3 - Отказ из-за конфликта при сохранении (Priority: P2)

**Goal**: Сервер отклоняет интервал, который экран ещё показывал свободным. Сообщение называет комнату и время, список обновляется, черновик остаётся

**Independent Test**: Получить от `BookingApi` код `conflict` на сохранении и проверить сообщение, обновлённый список и те же поля. Успешная правка не нужна

### Tests for User Story 3

- [ ] T021 [US3] Написать падающий тест в `components/schedule-state.test.ts`: `conflict` сохраняет черновик и запрашивает повторную загрузку, иной отказ даёт повтор

### Implementation for User Story 3

- [ ] T022 [US3] Добавить состояния `conflict` и ошибки сохранения в `components/schedule-state.ts`
- [ ] T023 [US3] Показать конфликт и иной отказ в `components/schedule-screen.tsx` и собрать русскую фразу с комнатой и временем в `components/copy.ts`

**Checkpoint**: Отказ `conflict` не затирает комнату, дату, начало, окончание и название

---

## Phase 6: User Story 4 - Редактирование своей брони (Priority: P3)

**Goal**: Сотрудник меняет свою бронь. Чужую изменить нельзя. Своя бронь не конфликтует сама с собой

**Independent Test**: Изменить начальную свою бронь на завтра и убедиться, что у чужой брони нет действия «изменить»

### Implementation for User Story 4

- [ ] T024 [US4] Добавить `updateBooking` в `server/store.ts`: чужой `Бронь.ownerId` даёт `forbidden`, та же `Бронь.id` не пересекается сама с собой
- [ ] T025 [P] [US4] Принять `PATCH` в `app/api/bookings/[id]/route.ts` с `await ctx.params` и типом `RouteContext<'/api/bookings/[id]'>`
- [ ] T026 [P] [US4] Добавить `updateBooking` в `lib/api/http-client.ts`
- [ ] T027 [US4] Добавить изменение своей брони в `components/schedule-screen.tsx` и не показывать его для чужой брони

**Checkpoint**: Правка своей будущей брони видна после повторного открытия даты. Чужую бронь экран не меняет

---

## Phase 7: User Story 5 - Отмена брони с подтверждением (Priority: P4)

**Goal**: Своя бронь удаляется только после подтверждения с комнатой, датой и временем. Отказ от вопроса ничего не меняет

**Independent Test**: Открыть подтверждение, отказаться, затем подтвердить. У чужой брони действия отмены нет

### Implementation for User Story 5

- [ ] T028 [US5] Добавить `deleteBooking` в `server/store.ts` с отказом `forbidden` для чужого `data-model.md` `Бронь.ownerId`
- [ ] T029 [P] [US5] Принять `DELETE` в `app/api/bookings/[id]/route.ts`
- [ ] T030 [P] [US5] Добавить `deleteBooking` в `lib/api/http-client.ts`
- [ ] T031 [US5] Спросить подтверждение по-русски в `components/schedule-screen.tsx` и `components/copy.ts`. Отказ оставляет бронь. Пока удаление `submitting`, второе подтверждение не уходит

**Checkpoint**: Подтверждённая отмена не возвращается при повторном открытии даты

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Сверка токенов, CI и полный прогон quickstart

- [ ] T032 [P] Сверить `app/globals.css` с `ready.so-DESIGN.md`: не добавлять цвета, размеры, отступы и радиусы вне этого файла
- [ ] T033 [P] Включить `pnpm test` в `.github/workflows/ci.yml`
- [ ] T034 Пройти команды и браузерные сценарии из `specs/001-book-meeting-rooms/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: сразу
- **Foundational (Phase 2)**: после Setup. Блокирует все истории
- **User Stories (Phase 3–7)**: после Phase 2. Общие файлы `components/schedule-screen.tsx`, `components/copy.ts` и `server/store.ts` меняются по порядку историй
- **Polish (Phase 8)**: после нужных историй

### User Story Dependencies

- **US1 (P1)**: после Phase 2. От других историй не зависит
- **US2 (P2)**: после US1, потому что форма живёт на том же экране
- **US3 (P2)**: после US2, потому что конфликт приходит ответом на сохранение
- **US4 (P3)**: после US1. Начальной своей брони на завтра достаточно, создание из US2 не обязательно
- **US5 (P4)**: после US1. Подтверждение отмены не требует правки из US4

### Within Each User Story

- Падающий тест модуля — раньше реализации того же модуля
- Правило в `domain/booking.ts` — раньше записи в `server/store.ts`
- Метод хранилища — раньше маршрута, который его вызывает
- `lib/api/http-client.ts` и маршрут одной истории параллельны: разные файлы
- Экран — после состояния, текстов и клиента

### Parallel Opportunities

- T001 и T002 параллельны
- T003, T004 и T007 параллельны
- T012 и T013 параллельны после Phase 2
- T017 и T018 параллельны после T016
- T025 и T026 параллельны после T024
- T029 и T030 параллельны после T028
- T032 и T033 параллельны
- US4 и US5 не параллельны с US2 и US3: они правят `components/schedule-screen.tsx`

---

## Parallel Example: User Story 1

```bash
# После Phase 2, разные файлы:
# T010 components/copy.ts
# T012 app/api/schedule/route.ts
# T013 lib/api/http-client.ts

# T011 components/schedule-state.ts ждёт T009
# T014 components/schedule-screen.tsx ждёт T010, T011 и T013
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1 и Phase 2
2. Phase 3: просмотр дня
3. Остановиться и проверить независимый тест US1

### Incremental Delivery

1. Основа → просмотр (MVP)
2. Создание
3. Конфликт при сохранении
4. Правка своей брони
5. Отмена с подтверждением
6. Phase 8: quickstart

### Parallel Team Strategy

После Phase 2 один человек ведёт экран по порядку US1 → US2 → US3. Второй в это время может готовить маршруты US4 и US5 только после того, как экран US1 уже показывает свои и чужие брони. Правки одного и того же файла не делить.

---

## Notes

- `[P]` — другие файлы и нет ожидания незавершённой задачи
- Метка `[USn]` только у задач историй
- Компоновка экрана берётся из `contracts/screen.md`, токены — из `ready.so-DESIGN.md`
- Новые пакеты не добавлять
