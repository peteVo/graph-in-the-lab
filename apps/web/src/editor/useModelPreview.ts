import { useEffect, useRef, useState } from "react";
import type { Graph } from "./graph";

export type ModelPanelProps = {
  onPreview: (graph: Graph | null) => void;
  onUse: () => void;
};

export function useModelPreview<Query, Report extends { graph: Graph }>(
  request: (query: Query, signal: AbortSignal) => Promise<Report>,
  onPreview: ModelPanelProps["onPreview"],
) {
  const [report, setReport] = useState<Report | null>(null);
  const [issue, setIssue] = useState("");
  const [pending, setPending] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  function clear() {
    active.current?.abort();
    setIssue("");
    setPending(false);
    if (report) {
      setReport(null);
      onPreview(null);
    }
  }
  async function run(query: Query) {
    clear();
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    try {
      const data = await request(query, controller.signal);
      if (!controller.signal.aborted) {
        setReport(data);
        onPreview(data.graph);
      }
    } catch (error) {
      if (!controller.signal.aborted)
        setIssue(
          error instanceof Error ? error.message : "The model could not run.",
        );
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }
  return { report, pending, issue, clear, run };
}
