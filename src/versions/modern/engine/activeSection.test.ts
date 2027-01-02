import { describe, expect, it } from "vite-plus/test";
import { activeSectionIndex, type SectionMetrics } from "./scene";

const VH = 900;
const sections: SectionMetrics[] = [
  { id: "top", top: 0, height: 900, progress: "exit" },
  { id: "how", top: 900, height: 4140, progress: "pinned" },
  { id: "projects", top: 5040, height: 900, progress: "enter" },
  { id: "experience", top: 5940, height: 630, progress: "enter" },
  { id: "skills", top: 6570, height: 630, progress: "enter" },
];

describe("activeSectionIndex", () => {
  it("is the hero at the top and -1 before any section exists", () => {
    expect(activeSectionIndex(sections, 0, VH)).toBe(0);
    expect(activeSectionIndex([], 0, VH)).toBe(-1);
  });

  it("switches when the next section's top crosses 40% of the viewport", () => {
    // projects top is 5040: it becomes current when scrollY + 360 >= 5040.
    expect(activeSectionIndex(sections, 4679, VH)).toBe(1);
    expect(activeSectionIndex(sections, 4680, VH)).toBe(2);
  });

  it("keeps the pinned section current for its whole scrub", () => {
    for (const y of [900, 2000, 3500, 4600]) expect(activeSectionIndex(sections, y, VH)).toBe(1);
  });

  it("lands on short sections after an anchor jump to their top", () => {
    expect(activeSectionIndex(sections, 5940, VH)).toBe(3);
    expect(activeSectionIndex(sections, 6570, VH)).toBe(4);
  });
});
