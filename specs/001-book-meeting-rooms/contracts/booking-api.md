# Contract: Booking API

Клиентский интерфейс `BookingApi` в `lib/api/client.ts`. Экран вызывает только его. `fetch` живёт в `lib/api/http-client.ts`.

Обработчики Next.js Route Handlers:

- `app/api/schedule/route.ts`
- `app/api/bookings/route.ts`
- `app/api/bookings/[id]/route.ts`

`params` у динамического маршрута — `Promise`. Контекст типизируется `RouteContext<'/api/bookings/[id]'>`. `GET` расписания читает дату из `request.nextUrl` и не кэшируется.

Время правил сервер берёт из внедрённых часов, не из тела запроса.

## Типы

```ts
type RoomId = "alpha" | "beta";
type EmployeeId = "self" | "other";

type Booking = {
  id: string;
  roomId: RoomId;
  date: string;
  start: string;
  end: string;
  title: string | null;
  ownerId: EmployeeId;
};

type BookingInput = {
  roomId: RoomId;
  date: string;
  start: string;
  end: string;
  title: string | null;
};

type Schedule = {
  date: string;
  currentEmployeeId: "self";
  rooms: { id: RoomId; name: string; bookings: Booking[] }[];
};
```

`title` на входе: отсутствует, `null`, `""` и строка из пробелов становятся `null`. Иная строка сохраняется без обрезки смысла, крайние пробелы снимаются.

## Методы

| Метод интерфейса | HTTP | Успех |
| --- | --- | --- |
| `getSchedule(date)` | `GET /api/schedule?date=YYYY-MM-DD` | 200 `Schedule` |
| `createBooking(input)` | `POST /api/bookings` | 201 `Booking` |
| `updateBooking(id, input)` | `PATCH /api/bookings/:id` | 200 `Booking` |
| `deleteBooking(id)` | `DELETE /api/bookings/:id` | 200 `{ "ok": true }` |

Тело `POST` и `PATCH` — `BookingInput`. `ownerId` в теле игнорируется, если его прислали: владелец создаваемой брони всегда `self`.

## Ошибки

Тело:

```json
{ "error": { "code": "conflict", "roomId": "alpha", "roomName": "Альфа", "start": "10:00", "end": "11:30" } }
```

| code | HTTP | Когда | Поля |
| --- | --- | --- | --- |
| `conflict` | 409 | Интервал пересекается с другой бронью той же комнаты и даты, включая гонку, когда экран ещё не показывал эту бронь | `roomId`, `roomName`, `start`, `end` отклонённого интервала |
| `validation` | 400 | Вне 09:00–18:00, начало не раньше конца, длительность вне 30–120 минут, прошедшая дата, начало раньше текущей минуты, кривые `date` или `HH:MM` | `reason`: `outside_day` \| `order` \| `duration` \| `past_date` \| `past_start` \| `malformed` |
| `forbidden` | 403 | Изменение или отмена брони не `self` | — |
| `not_found` | 404 | Нет брони или нет комнаты | — |
| `unavailable` | 500 | Сбой, который не является отказом правил | — |

Разбор ответа начинается с `unknown`. Неизвестное тело становится `unavailable`, а не исключением разбора. Код `conflict` обновляет таймлайн и сохраняет черновик в открытом окне. Остальные коды показывают отказ и повтор, черновик не очищается. HTTP-контракт из-за новой компоновки экрана не меняется.

Русские фразы собирает экран из кода и полей. Сервер не является источником окончательного текста.
