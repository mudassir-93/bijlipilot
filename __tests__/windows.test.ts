import { powerWindows } from "../lib/windows";

describe("powerWindows", () => {
  it("returns the gaps around an outage", () => {
    expect(powerWindows([{ start: "10:00", end: "17:00" }], "08:00", "22:00")).toEqual([
      { start: "08:00", end: "10:00" },
      { start: "17:00", end: "22:00" },
    ]);
  });
  it("returns nothing when an outage covers the whole day", () => {
    expect(powerWindows([{ start: "07:00", end: "23:00" }], "08:00", "22:00")).toEqual([]);
  });
  it("returns the whole range with no outages", () => {
    expect(powerWindows([], "08:00", "22:00")).toEqual([{ start: "08:00", end: "22:00" }]);
  });
});
