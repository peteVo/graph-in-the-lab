import type { TraceStep } from "@graph-in-the-lab/contracts";
import { expect, test } from "vitest";
import { algorithmAppearance, replayAlgorithm } from "./algorithmReplay";

test("seeking reconstructs trace state without retaining marks from later steps", () => {
  const steps: TraceStep[] = [
    {
      line: 0,
      message: "Discover b",
      nodes: ["b"],
      edges: ["ab"],
      value: null,
      marks: [{ entity: "node", id: "b", state: "frontier", color: null }],
    },
    {
      line: 1,
      message: "Choose ab",
      nodes: ["a", "b"],
      edges: ["ab"],
      value: 1,
      marks: [
        { entity: "node", id: "b", state: "selected", color: null },
        { entity: "edge", id: "ab", state: "selected", color: null },
      ],
    },
  ];
  const complete = replayAlgorithm(steps, 2);
  expect(complete.nodes.get("b")?.state).toBe("selected");
  expect(algorithmAppearance(complete, "dark").edgeColors?.has("ab")).toBe(
    true,
  );
  const previous = replayAlgorithm(steps, 1);
  expect(previous.nodes.get("b")?.state).toBe("frontier");
  expect(previous.edges.size).toBe(0);
  expect(replayAlgorithm(steps, 0).step).toBeUndefined();
});
