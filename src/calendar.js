import { HOLIDAYS, NOTES } from "./holidays.js";

export const YEARS = Object.keys(HOLIDAYS).map(Number);
const MAP = new Map();
for (const y of YEARS) for (const [d, ko, en] of HOLIDAYS[y]) MAP.set(d, { date: d, name_ko: ko, name_en: en });

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const RE = /^\d{4}-\d{2}-\d{2}$/;

export class InputError extends Error {}

// Dates are handled as UTC midnight so the server timezone never shifts them.
export function parseDate(s, field = "date") {
  if (typeof s !== "string" || !RE.test(s)) throw new InputError(`${field} must be YYYY-MM-DD`);
  const t = Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const d = new Date(t);
  if (fmt(d) !== s) throw new InputError(`${field} is not a real date`);
  if (!YEARS.includes(d.getUTCFullYear())) throw new InputError(`${field} year must be one of ${YEARS.join(", ")}`);
  return d;
}
export const fmt = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);

export function describe(d) {
  const s = fmt(d), dow = d.getUTCDay(), h = MAP.get(s) || null;
  const weekend = dow === 0 || dow === 6;
  return { date: s, weekday: WD[dow], is_weekend: weekend, holiday: h, is_business_day: !weekend && !h };
}

export function holidaysOf(year) {
  const y = Number(year);
  if (!YEARS.includes(y)) throw new InputError(`year must be one of ${YEARS.join(", ")}`);
  return {
    year: y,
    count: HOLIDAYS[y].length,
    holidays: HOLIDAYS[y].map(([d]) => ({ ...MAP.get(d), weekday: WD[new Date(d + "T00:00:00Z").getUTCDay()] })),
    note: NOTES[y] || null,
  };
}

export function addBusinessDays(start, n) {
  const d0 = parseDate(start, "date");
  const k = Number(n);
  if (!Number.isInteger(k) || Math.abs(k) > 250) throw new InputError("days must be an integer between -250 and 250");
  let d = d0, left = Math.abs(k);
  const step = k >= 0 ? 1 : -1;
  while (left > 0) {
    d = addDays(d, step);
    if (!YEARS.includes(d.getUTCFullYear())) throw new InputError("result falls outside supported years");
    if (describe(d).is_business_day) left--;
  }
  return { start: fmt(d0), days: k, result: describe(d) };
}

// Business days in [start, end] inclusive.
export function businessDaysBetween(start, end) {
  const a = parseDate(start, "start"), b = parseDate(end, "end");
  if (b < a) throw new InputError("end must be on or after start");
  let count = 0;
  const skipped = [];
  for (let d = a; d <= b; d = addDays(d, 1)) {
    const x = describe(d);
    if (x.is_business_day) count++;
    else if (x.holiday && !x.is_weekend) skipped.push(x.holiday);
  }
  return { start: fmt(a), end: fmt(b), inclusive: true, business_days: count, weekday_holidays_in_range: skipped };
}
