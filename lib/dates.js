const DAY_MS = 86400000;

/** Shift an ISO date by whole days, in UTC so no timezone can move the day. */
export function addDays(date, days) {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Days covered by an inclusive range, so 10-01 to 10-01 is one day. */
export function spanInDays(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
}
