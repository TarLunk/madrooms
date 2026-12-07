# Contract: Booking API

Клиентский интерфейс `BookingApi` в `lib/api/client.ts`. Экран вызывает только его. `fetch` живёт в `lib/api/http-client.ts`.

Обработчики Next.js Route Handlers:

- `app/api/bookings/route.ts` — `GET` и `POST`
- `app/api/bookings/[id]/route.ts` — `PATCH` и `DELETE`

`params` у динамического маршрута — `Promise`. Контекст типизируется `RouteContext<'/api/bookings/[id]'>`. `GET` читает дату из `request.nextUrl` и не кэшируется.

Время правил сервер берёт из внедрённых часов, не из тела запроса.

## Контракт

```http
GET /api/bookings?date=YYYY-MM-DD
POST /api/bookings
PATCH /api/bookings/:id
DELETE /api/bookings/:id
```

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

`GET` возвращает брони этой даты. У брони с комнатой в ответе есть `roomId` и `ownerId`: шкала кладёт блок в колонку комнаты и открывает только `self`. `POST` и `PATCH` принимают `Booking` без `id` и с `roomId` выбранной комнаты. `POST` без `roomId` отклоняется как `validation` с `reason: "malformed"`. В `PATCH` без `roomId` комната брони остаётся прежней. `DELETE` удаляет бронь `:id`.

`title` на входе: отсутствует, `null`, `""` и строка из пробелов не сохраняются. Иная строка хранится со снятыми крайними пробелами.

## Ошибки

Тело:

```json
{ "error": { "code": "conflict", "date": "2026-12-08", "start": "10:00", "end": "11:30" } }
```

| code | HTTP | Когда | Поля |
| --- | --- | --- | --- |
| `conflict` | 409 | Интервал пересекается с другой бронью той же даты, включая гонку, когда экран ещё не показывал эту бронь | `date`, `start`, `end` отклонённого интервала |
| `validation` | 400 | Вне 09:00–18:00, начало не раньше конца, длительность вне 30–120 минут, прошедшая дата, начало раньше текущей минуты, кривые `date` или `HH:mm` | `reason`: `outside_day` \| `order` \| `duration` \| `past_date` \| `past_start` \| `malformed` |
| `forbidden` | 403 | Изменение или удаление чужой брони | — |
| `not_found` | 404 | Нет брони | — |
| `unavailable` | 500 | Сбой, который не является отказом правил | — |

Разбор ответа начинается с `unknown`. Неизвестное тело становится `unavailable`, а не исключением разбора. Код `conflict` обновляет таймлайн и сохраняет черновик в открытом окне. Остальные коды показывают отказ и повтор, черновик не очищается.

Русские фразы собирает экран из кода и полей. Сервер не является источником окончательного текста.
