import assert from "node:assert/strict";
import { test } from "node:test";
import { HOLIDAYS } from "../src/holidays.js";
import { describe, parseDate, holidaysOf, addBusinessDays, businessDaysBetween, InputError } from "../src/calendar.js";

const sundays = (y) => { let n = 0; for (let d = Date.UTC(y, 0, 1); new Date(d).getUTCFullYear() === y; d += 864e5) if (new Date(d).getUTCDay() === 0) n++; return n; };
const offSunday = (y) => HOLIDAYS[y].filter(([d]) => new Date(d + "T00:00:00Z").getUTCDay() !== 0).length;

test("official totals: 관공서 공휴일 72 days in 2026 (incl. 노동절·제헌절·선거일) and 72 in 2027", () => {
  assert.equal(sundays(2026) + offSunday(2026), 72);
  assert.equal(sundays(2027) + offSunday(2027), 72);
});

test("2027: 5-day workers rest 119 days (월력요항)", () => {
  let n = 0;
  for (let d = Date.UTC(2027, 0, 1); new Date(d).getUTCFullYear() === 2027; d += 864e5) if (!describe(new Date(d)).is_business_day) n++;
  assert.equal(n, 119);
});

test("every substitute holiday falls on a weekday", () => {
  for (const y of [2026, 2027]) for (const [d, ko] of HOLIDAYS[y]) if (ko.startsWith("대체")) assert.ok(![0, 6].includes(new Date(d + "T00:00:00Z").getUTCDay()), d);
});

test("known weekdays", () => {
  assert.equal(describe(parseDate("2027-02-07")).weekday, "Sun");
  assert.equal(describe(parseDate("2027-09-15")).weekday, "Wed");
  assert.equal(describe(parseDate("2027-05-13")).weekday, "Thu");
  assert.equal(describe(parseDate("2026-06-03")).weekday, "Wed");
});

test("business day checks", () => {
  assert.equal(describe(parseDate("2027-02-09")).is_business_day, false);
  assert.equal(describe(parseDate("2027-02-10")).is_business_day, true);
  assert.equal(describe(parseDate("2027-06-07")).is_business_day, true); // 현충일 has no substitute
});

test("add business days skips Seollal block", () => {
  assert.equal(addBusinessDays("2027-02-05", 1).result.date, "2027-02-10");
  assert.equal(addBusinessDays("2027-02-10", -1).result.date, "2027-02-05");
  assert.equal(addBusinessDays("2027-02-05", 0).result.date, "2027-02-05");
});

test("business days between", () => {
  const r = businessDaysBetween("2027-02-01", "2027-02-12");
  assert.equal(r.business_days, 8); // Feb 1-5 (5) + Feb 10-12 (3); 6-7 weekend, 8-9 Seollal
  assert.deepEqual(r.weekday_holidays_in_range.map((h) => h.date), ["2027-02-08", "2027-02-09"]);
});

test("input validation", () => {
  assert.throws(() => parseDate("2027-02-30"), InputError);
  assert.throws(() => parseDate("2025-01-01"), InputError);
  assert.throws(() => holidaysOf("2030"), InputError);
  assert.throws(() => businessDaysBetween("2027-03-01", "2027-02-01"), InputError);
});

test("holidaysOf 2027", () => {
  const r = holidaysOf(2027);
  assert.equal(r.count, 24);
  assert.ok(r.note);
});
