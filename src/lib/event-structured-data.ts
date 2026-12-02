import { DateTime } from "luxon";
import type { RivieraEvent } from "@/content/riviera-events";
import { getCalendarData } from "@/lib/event-calendar";

/** Schema dates are inclusive, unlike an all-day iCalendar DTEND. */
export function getEventJsonLdDates(event: RivieraEvent, calendar = getCalendarData(event, "en")) {
  const end = event.endDate && /^\d{4}-\d{2}-\d{2}$/.test(event.endDate)
    ? DateTime.fromISO(event.endDate, { zone: "Europe/Paris" }) : null;
  const knownEnd = end?.isValid && end.toISODate() === event.endDate && event.startDate && event.endDate! >= event.startDate
    ? event.endDate : undefined;

  if (calendar?.timed && calendar.end) {
    return { startDate: calendar.start.toISO()!, endDate: calendar.end.toISO()! };
  }
  if (knownEnd) {
    // A verified closing day is still known when the closing hour is not.
    // Keep both fields at date precision, as Google recommends; invent no time.
    return { startDate: event.startDate!, endDate: knownEnd };
  }
  return { startDate: calendar?.timed ? calendar.start.toISO()! : event.startDate! };
}
