import { format } from "date-fns";
import { expect, it } from "vitest";
import { fromAmsterdamPickerDate, parseAmsterdamDateTime, toAmsterdamPickerDate } from "@/utils/date-formatter";

it.each([
  ["2026-01-21T12:30", "2026-01-21T11:30:00.000Z"],
  ["2026-06-21T12:30", "2026-06-21T10:30:00.000Z"],
  ["2026-10-25T02:30", "2026-10-25T00:30:00.000Z"],
])("converts %s between Dutch local time and UTC", (localTime, utcTime) => {
  const pickerDate = toAmsterdamPickerDate(new Date(utcTime));
  expect(format(pickerDate, "yyyy-MM-dd'T'HH:mm")).toBe(localTime);
  expect(fromAmsterdamPickerDate(pickerDate)?.toISOString()).toBe(utcTime);
});

it.each(["", "2026-02-31T12:30", "2026-03-29T02:30"])("rejects invalid or skipped local time %s", (localTime) => {
  expect(parseAmsterdamDateTime(localTime)).toBeNull();
});
