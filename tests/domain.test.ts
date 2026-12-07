import { describe, it, expect } from "vitest";
import { plan, totalMinutes, range, csvCell } from "../lib/core";
import { status } from "../lib/report";
describe("work date and elapsed time", () => {
  it("starts a new local date east of UTC", () =>
    expect(
      plan(
        new Date("2026-04-02T20:00Z"),
        "Asia/Jakarta",
        "09:00",
        "17:00",
        false,
      ).workDate,
    ).toBe("2026-04-03"));
  it("assigns a post-midnight arrival to the prior overnight shift", () => {
    const p = plan(
      new Date("2026-10-01T02:00Z"),
      "UTC",
      "22:00",
      "06:00",
      false,
    );
    expect(p.workDate).toBe("2026-09-30");
    expect(totalMinutes(p.plannedStart!, p.plannedEnd!, 30)).toBe(450);
  });
  it("counts elapsed hours across spring DST", () => {
    const p = plan(
      new Date("2026-03-08T04:00Z"),
      "America/New_York",
      "22:00",
      "06:00",
      false,
    );
    expect(totalMinutes(p.plannedStart!, p.plannedEnd!, 0)).toBe(420);
  });
  it("preserves an open session and floors short shifts at zero", () => {
    const a = new Date();
    expect(totalMinutes(a, null, 0)).toBeNull();
    expect(totalMinutes(a, a, 60)).toBe(0);
  });
  it("supports flexible schedules", () =>
    expect(
      plan(new Date(), "UTC", "09:00", "17:00", true).plannedEnd,
    ).toBeNull());
  it("uses ISO weeks and leap months", () => {
    expect(range("UTC", "week", "2026-12-06").from).toBe("2026-11-30");
    expect(range("UTC", "month", "2028-02-11").until).toBe("2028-02-29");
  });
  it("escapes CSV formulas, commas and quotes", () => {
    expect(csvCell("  =42")).toBe('"\'  =42"');
    expect(csvCell('x,"y"')).toBe('"x,""y"""');
  });
  it("flags late arrival and early departure", () => {
    const date = (h: number) => new Date(Date.UTC(2026, 0, 1, h));
    expect(
      status({
        planned_start: date(9),
        entered: date(10),
        departed: date(16),
        planned_end: date(17),
        grace: 5,
        break_minutes: 30,
      } as Parameters<typeof status>[0]),
    ).toEqual({ late: true, early: true, minutes: 330 });
  });
});
