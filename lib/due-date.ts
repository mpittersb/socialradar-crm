import {
  differenceInCalendarDays,
  formatDistanceStrict,
  startOfToday,
} from "date-fns";
import { es } from "date-fns/locale";

export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export function dueDateColorClass(dueDate: string | null | undefined) {
  if (!dueDate) return "";
  const today = todayIso();
  if (dueDate <= today) return "text-destructive font-medium";
  const soon = new Date();
  soon.setDate(soon.getDate() + 3);
  const soonIso = `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, "0")}-${String(
    soon.getDate()
  ).padStart(2, "0")}`;
  if (dueDate <= soonIso) return "text-amber-600 dark:text-amber-500 font-medium";
  return "";
}

// "Hoy", "Ayer", "Mañana", "hace 3 días", "dentro de 2 meses"... for a
// yyyy-MM-dd date, compared by calendar day.
export function relativeDay(iso: string) {
  const date = new Date(`${iso}T00:00:00`);
  const today = startOfToday();
  const diff = differenceInCalendarDays(date, today);
  if (diff === 0) return "Hoy";
  if (diff === -1) return "Ayer";
  if (diff === 1) return "Mañana";
  return formatDistanceStrict(date, today, { addSuffix: true, locale: es });
}
