import { describe, expect, it } from "vitest";
import { getEventDetail, rivieraEvents } from "@/content/riviera-events";
import { getCalendarData, eventCalendarFile } from "@/lib/event-calendar";
import { getEventJsonLdDates } from "@/lib/event-structured-data";
import { eventJsonLd, renderJsonLd } from "@/lib/structured-data";

const base = getEventDetail("bakian-chante-aznavour-menton-2026-12-12")!;
const locales = ["en", "fr", "it", "uk"] as const;
describe("Event schema dates", () => {
  it("retains the confirmed closing date when the performance has no verified closing hour", () => {
    for (const locale of locales) {
      expect(getEventJsonLdDates(base, getCalendarData(base, locale))).toEqual({ startDate: "2026-12-12", endDate: "2026-12-12" });
      // The independent calendar export must still avoid an invented finish time.
      expect(eventCalendarFile(base, locale)).not.toContain("DTEND");
    }
  });
  it("uses verified clock times with winter/summer offsets and overnight dates", () => {
    for (const [startDate, endDate, offset] of [["2026-12-12", "2026-12-13", "+01:00"], ["2027-07-12", "2027-07-13", "+02:00"]]) {
      const event = { ...base, startDate, endDate, schedule: { ...base.schedule!, startTime: "23:00", endTime: "01:00" } };
      expect(getEventJsonLdDates(event)).toEqual({ startDate: `${startDate}T23:00:00.000${offset}`, endDate: `${endDate}T01:00:00.000${offset}` });
    }
  });
  it("does not leak the exclusive iCalendar end into a multi-day schema", () => {
    const event = { ...base, schedule: undefined, startDate: "2026-12-12", endDate: "2026-12-14" };
    expect(getEventJsonLdDates(event)).toEqual({ startDate: "2026-12-12", endDate: "2026-12-14" });
    expect(eventCalendarFile(event, "en")).toContain("DTEND;VALUE=DATE:20261215");
  });
  it("omits unknown or invalid end dates instead of manufacturing midnight or a duration", () => {
    for (const endDate of [undefined, "", "2026-02-30", "2026-12-11"]) {
      const dates = getEventJsonLdDates({ ...base, endDate });
      expect(dates).not.toHaveProperty("endDate");
    }
    expect(getEventJsonLdDates({ ...base, endDate: undefined })).toEqual({ startDate: "2026-12-12T20:00:00.000+01:00" });
    expect(getEventJsonLdDates({ ...base, schedule: undefined, endDate: undefined })).toEqual({ startDate: "2026-12-12" });
  });
  it("preserves known dates for multi-session events without selecting one performance", () => {
    const event = getEventDetail("stand-up-monaco-2026-11-09")!;
    expect(getEventJsonLdDates(event)).toEqual({ startDate: "2026-11-09", endDate: "2026-11-09" });
  });
  it("serializes all confirmed catalogue events consistently across four locales", () => {
    for (const event of rivieraEvents.filter(e => e.dateStatus === "confirmed" && e.startDate)) {
      for (const locale of locales) {
        const dates = getEventJsonLdDates(event, getCalendarData(event, locale));
        const json = JSON.parse(renderJsonLd(eventJsonLd({ ...dates, name: event.title, description: event.shortDescription[locale], url: `https://azurmenton.com/${locale}/events/${event.slug}`, locationName: event.location })).__html);
        if (event.endDate) {
          expect(json.endDate?.slice(0, 10), event.slug).toBe(event.endDate);
          expect(json.endDate.length > 10, event.slug).toBe(json.startDate.length > 10);
        }
      }
    }
  });
});
