import { addHours, differenceInMilliseconds, format, isValid, parseISO, subMilliseconds } from "date-fns";

const defaultOptions = { year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" };
const amsterdamFormatter = new Intl.DateTimeFormat("nl-NL", {
  timeZone: "Europe/Amsterdam",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const localDateTimeFormat = "yyyy-MM-dd'T'HH:mm";

/**
 * Formats a given date string into a localized date and time string.
 *
 * This function takes a date string, creates a Date object, and formats it into a string
 * representing the date and time in the Dutch (Netherlands) locale. The formatting options
 * include the year, month, day, hour, and minute.
 *
 * Note: if dateString is null we return "-"
 *
 * @param {string} dateString - The date string to be formatted.
 * @param customOptions - optional options object for deviating formatting.
 * @returns {string} A formatted date and time string in the "nl-NL" locale.
 */
export function formatDateValue(dateString, customOptions = null) {
  if (!dateString) {
    return "-";
  }

  const date = new Date(dateString);
  const options = customOptions ? customOptions : defaultOptions;

  return date.toLocaleDateString("nl-NL", options);
}

/**
 * Returns a date string representing the current date with the specified delimiter.
 *
 * @param {string} delimiter - The delimiter used to separate date components in the date string. Default is "-".
 * @returns {string} The date string in the format "YYYY-MM-DD" with the specified delimiter.
 */
export function getDateString(delimiter = "_") {
  // Get the current date
  const currentDate = new Date();

  // Extract the year, month, and day components
  const year = currentDate.getFullYear();
  const month = String(currentDate.getMonth() + 1).padStart(2, "0"); // Month is zero-indexed, so we add 1
  const day = String(currentDate.getDate()).padStart(2, "0");

  // Construct the date string with the specified delimiter
  return `${year}${delimiter}${month}${delimiter}${day}`;
}

/**
 * Converts a date string or Date object to YYYY-MM-DD format for HTML date inputs.
 *
 * @param {string|Date|null|undefined} dateValue - The date value to format (ISO string, Date object, null, or undefined)
 * @returns {string} Date string in YYYY-MM-DD format, or empty string if input is null/undefined
 */
export function formatDateForInput(dateValue) {
  if (!dateValue) {
    return "";
  }

  // If it's already a string, try to parse it as Date
  // If it's a Date object, use it directly
  const date = dateValue instanceof Date ? dateValue : new Date(dateValue);

  // Check if the date is valid
  if (isNaN(date.getTime())) {
    return "";
  }

  // Use local date methods to avoid timezone conversion issues
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Formats a date as a local time in the Netherlands, without a time zone offset.
 *
 * @param {Date} date - The date to format.
 * @returns {string} The local time in YYYY-MM-DDTHH:mm format.
 */
const formatAmsterdamDateTime = (date) => {
  const { year, month, day, hour, minute } = Object.fromEntries(
    amsterdamFormatter.formatToParts(date).map(({ type, value }) => [type, value]),
  );
  return `${year.padStart(4, "0")}-${month}-${day}T${hour}:${minute}`;
};

/**
 * Finds the date that matches a local time in the Netherlands.
 *
 * @remarks
 * When the clocks go back and a time occurs twice, use the first one.
 *
 * @param {string} value - The local date and time in YYYY-MM-DDTHH:mm format.
 * @returns {Date | null} The date, or `null` if the time is invalid or skipped when the clocks go forward.
 */
export const parseAmsterdamDateTime = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    return null;
  }
  const utc = parseISO(`${value}Z`);
  if (!isValid(utc)) {
    return null;
  }

  // Check the offset before and after the date in case the clocks change.
  for (const hours of [-24, 24]) {
    const reference = addHours(utc, hours);
    const amsterdamAsUtc = parseISO(`${formatAmsterdamDateTime(reference)}Z`);
    const candidate = subMilliseconds(utc, differenceInMilliseconds(amsterdamAsUtc, reference));
    if (isValid(candidate) && formatAmsterdamDateTime(candidate) === value) {
      return candidate;
    }
  }
  return null;
};

/**
 * Copies the date and time in the Netherlands to the local fields used by the date picker.
 *
 * @param {Date} [date] - The date to show. Defaults to the current time.
 */
export const toAmsterdamPickerDate = (date = new Date()) => parseISO(formatAmsterdamDateTime(date));

/**
 * Reads the picker fields as a local time in the Netherlands.
 *
 * @param {Date} date - The date from the picker.
 * @returns {Date | null} The matching date, or `null` if that local time does not exist.
 * @returns {Date | null}
 */
export const fromAmsterdamPickerDate = (date) => parseAmsterdamDateTime(format(date, localDateTimeFormat));
