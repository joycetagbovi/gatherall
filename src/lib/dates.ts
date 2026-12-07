import { AppError } from "./errors";

export function localDate(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}
export function localInstant(value: string, timezone: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new AppError("Enter a valid date and time.");
  const target = Date.parse(`${value}:00Z`);
  if (!Number.isFinite(target)) throw new AppError("Enter a valid date and time.");
  const matches = new Set<number>();
  for (const hours of [-24, 0, 24]) {
    const sample = new Date(target + hours * 3600000);
    const local = Date.parse(`${localDate(sample, timezone)}:00Z`);
    const result = target - (local - sample.getTime());
    if (localDate(new Date(result), timezone) === value) matches.add(result);
  }
  if (matches.size !== 1) throw new AppError("This time is skipped or repeated in the selected timezone. Choose another time.");
  return new Date([...matches][0]);
}
export function formatDate(date: Date, timeZone: string, withTime = true) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone, dateStyle: "medium", ...(withTime ? { timeStyle: "short" } : {}),
  }).format(date);
}
