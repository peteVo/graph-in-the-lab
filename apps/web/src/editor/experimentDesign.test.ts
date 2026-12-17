import { expect, it } from "vitest";
import { levels, readDesign } from "./experimentDesign";

it("expands inclusive decimal grids without accumulating error", () => {
  expect(levels(" 0.1 : .3 : 0.1 ", true)).toEqual([0.1, 0.2, 0.3]);
  expect(levels("2:7:2")).toEqual([2, 4, 6]);
  expect(levels("0, 3, 5")).toEqual([0, 3, 5]);
});
it("refuses ambiguous, unbounded and duplicate levels", () => {
  for (const entry of [
    "",
    ",1",
    "2:1:1",
    "0:1:0",
    "0:1:0.00000001",
    "1:3",
    "1,1.0",
    "1.1",
    "5e6",
  ])
    expect(() => levels(entry)).toThrow();
  expect(() => levels("1.01", true)).toThrow();
});
it("maps a sampled design to explicit cells and levels", () => {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    name: "Example",
    nodes: "12",
    seed: "2",
    repetitions: "2",
    pairing: "paired",
    sample: "3",
    template: "sir",
    counts: "0,1",
    probabilities: "0:1:.5",
    family: "er",
    strategy: "degree",
  }))
    data.set(key, value);
  data.append("family", "ws");
  expect(readDesign(data)).toEqual({
    name: "Example",
    nodes: 12,
    master_seed: 2,
    repetitions: 2,
    pairing: "paired",
    sample_size: 3,
    families: ["er", "ws"],
    sweep: {
      model: "sir",
      counts: [0, 1],
      probabilities: [0, 0.5, 1],
      strategies: ["degree"],
    },
  });
});
