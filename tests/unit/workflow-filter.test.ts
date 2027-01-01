import { describe, expect, it } from "vitest";
import { activeFilter, filterByStatus, statusCounts } from "../../src/lib/client";

const flows = [
  { id: "w4", status: "ACTIVE" },
  { id: "w3", status: "COMPLETED" },
  { id: "w2", status: "APPROVAL_REQUIRED" },
  { id: "w1", status: "COMPLETED" },
];

describe("workflow list filter", () => {
  it("counts statuses in newest-first order", () => {
    expect(statusCounts(flows)).toEqual([
      { status: "ACTIVE", count: 1 },
      { status: "COMPLETED", count: 2 },
      { status: "APPROVAL_REQUIRED", count: 1 },
    ]);
    expect(statusCounts([])).toEqual([]);
  });

  it("keeps every workflow for ALL and only matching ones otherwise", () => {
    expect(filterByStatus(flows, "ALL")).toBe(flows);
    expect(filterByStatus(flows, "COMPLETED").map((w) => w.id)).toEqual(["w3", "w1"]);
    expect(filterByStatus(flows, "FAILED")).toEqual([]);
  });

  it("falls back to ALL when no workflow has the chosen status any more", () => {
    expect(activeFilter(flows, "COMPLETED")).toBe("COMPLETED");
    expect(activeFilter(flows, "FAILED")).toBe("ALL");
    expect(activeFilter(flows, "ALL")).toBe("ALL");
  });
});
