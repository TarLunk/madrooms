import type { Reason } from "../domain/booking";

export const copy = {
  title: "MadRooms",
  date: "Дата",
  rooms: "Комнаты",
  selected: "Выбрана",
  loading: "Загружаем расписание",
  loadError: "Не удалось загрузить расписание",
  retry: "Повторить",
  create: "Новая бронь",
  edit: "Изменить бронь",
  pastDate: "Создать бронь на эту дату нельзя",
  room: "Комната",
  start: "Начало",
  end: "Окончание",
  noStartSlots: "Для начала нет доступных вариантов.",
  noEndSlots: "Для окончания нет доступных вариантов.",
  titleField: "Название",
  optional: "необязательно",
  save: "Сохранить",
  saving: "Отправляем",
  change: "Изменить",
  cancelBooking: "Отменить бронь",
  deleteBooking: "Удалить бронь",
  confirmTitle: "Отменить бронь?",
  keep: "Оставить",
  confirm: "Отменить",
  yours: "Ваша бронь",
  others: "Чужая бронь",
  mineMark: "Моя бронь",
  noTitle: "Без названия",
  closeEdit: "К новой брони",
  book: "Забронировать",
  mine: "Мои брони",
  mineEmpty: "Своих броней на эту дату нет",
  legendFree: "Свободно",
  legendBusy: "Занято",
  prevDay: "Предыдущий день",
  nextDay: "Следующий день",
  today: "Сегодня",
  prevMonth: "Предыдущий месяц",
  nextMonth: "Следующий месяц",
  hidePanel: "Скрыть панель",
  showPanel: "Показать панель",
  cancel: "Отмена",
  close: "Закрыть",
  nowMark: "Сейчас",
  occupancy: "Занятость",
  duration: "Длительность",
  weekdays: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
  durations: [
    { minutes: 30, label: "30 мин" },
    { minutes: 60, label: "60 мин" },
    { minutes: 90, label: "90 мин" },
    { minutes: 120, label: "2 ч" },
  ],
  reasons: {
    outside_day: "Время должно быть внутри рабочего дня с 09:00 до 18:00.",
    order: "Начало должно быть раньше окончания.",
    duration: "Длительность брони от 30 минут до 2 часов.",
    past_date: "Прошедшую дату забронировать нельзя.",
    past_start: "Это начало уже прошло.",
    malformed: "Проверьте дату и время.",
    overlap: "Это время уже занято.",
  } satisfies Record<Reason, string>,
};

export function overlapMessage(
  bookings: { title?: string | null; start: string; end: string }[],
): string {
  const named = bookings.map((booking) => {
    const title = booking.title?.trim() ? booking.title.trim() : copy.noTitle;
    return `«${title}» (${booking.start}–${booking.end})`;
  });
  if (named.length === 0) return copy.reasons.overlap;
  if (named.length === 1) return `Пересекается с бронью ${named[0]}.`;
  const last = named[named.length - 1];
  return `Пересекается с бронями ${named.slice(0, -1).join(", ")} и ${last}.`;
}

export function conflictMessage(roomName: string, start: string, end: string): string {
  return `Комната ${roomName} не приняла время ${start}–${end}: оно уже занято.`;
}

export function confirmMessage(
  roomName: string,
  date: string,
  start: string,
  end: string,
): string {
  return `Отменить бронь комнаты ${roomName} ${date} с ${start} до ${end}?`;
}

export function saveError(): string {
  return "Не удалось сохранить. Повторите попытку.";
}

export function deleteError(): string {
  return "Не удалось отменить бронь. Повторите попытку.";
}

export function freeNow(free: number, total: number): string {
  return `Сейчас свободно ${free} из ${total}`;
}

export function freeRooms(free: number, total: number): string {
  return `Без броней ${free} из ${total}`;
}

export function freePhrase(start: string, end: string): string {
  return `Комната свободна с ${start} до ${end}.`;
}

export function slotLabel(start: string, end: string): string {
  return `Свободно ${start}–${end}`;
}
