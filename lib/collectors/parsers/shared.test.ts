import { describe, expect, it } from "vitest";
import { eventDates } from "./shared";

describe("eventDates", () => {
  it("does not treat a month and year heading as a concrete day", () => {
    expect(eventDates("July 2026 Event and Calendar")).toEqual({
      eventStart: null,
      eventEnd: null,
    });
  });

  it("parses and validates an English date range", () => {
    expect(eventDates("July 7–27, 2026")).toEqual({
      eventStart: "2026-07-07",
      eventEnd: "2026-07-27",
    });
  });
});
