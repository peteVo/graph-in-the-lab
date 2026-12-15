import type {
  CreateGraphResponse,
  ExportGraphFileData,
  ExportGraphFileResponse,
  GetGraphResponse,
  ListGraphsResponse,
  PreviewGeneratorData,
  PreviewGeneratorResponse,
  PreviewGraphFileData,
  PreviewGraphFileResponse,
  PreviewLayoutData,
  PreviewLayoutResponse,
} from "@graph-in-the-lab/contracts";
import type { Graph } from "./graph";

const graphsURL = "/api/graphs";

function description(response: Response, body: unknown): string {
  if (typeof body === "object" && body !== null && "detail" in body) {
    if (typeof body.detail === "string") return body.detail;
    if (Array.isArray(body.detail) && body.detail.length > 0) {
      const issue = body.detail[0] as unknown;
      if (typeof issue === "object" && issue !== null && "msg" in issue) {
        if (typeof issue.msg === "string")
          return issue.msg.replace(/^Value error, /, "");
      }
    }
  }
  return `The local API returned HTTP ${response.status}.`;
}

export function requestLayout(model: PreviewLayoutData["body"]) {
  return request<PreviewLayoutResponse>("/api/layouts/preview", {
    ...jsonOptions("POST", model),
    signal: AbortSignal.timeout(20_000),
  });
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, { ...options, cache: "no-store" });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => undefined);
    throw new Error(description(response, body));
  }
  return (await response.json()) as T;
}

function jsonOptions(method: "POST" | "PUT", body: object): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export function previewGraphFile(
  model: PreviewGraphFileData["body"],
  signal: AbortSignal,
) {
  return request<PreviewGraphFileResponse>("/api/graph-io/preview", {
    ...jsonOptions("POST", model),
    signal,
  });
}

export function prepareGraphExport(
  model: ExportGraphFileData["body"],
  signal: AbortSignal,
) {
  return request<ExportGraphFileResponse>("/api/graph-io/export", {
    ...jsonOptions("POST", model),
    signal,
  });
}

export function previewGenerator(
  model: PreviewGeneratorData["body"],
  signal: AbortSignal,
) {
  return request<PreviewGeneratorResponse>("/api/generators/preview", {
    ...jsonOptions("POST", model),
    signal,
  });
}

export function listGraphs(signal?: AbortSignal): Promise<ListGraphsResponse> {
  return request(graphsURL, { signal });
}

export function getGraph(id: string): Promise<GetGraphResponse> {
  return request(`${graphsURL}/${encodeURIComponent(id)}`);
}

export function saveGraph(
  graph: Graph,
  current: { id: string; revision: number } | null,
) {
  if (!current)
    return request<CreateGraphResponse>(graphsURL, jsonOptions("POST", graph));
  return request<CreateGraphResponse>(
    `${graphsURL}/${encodeURIComponent(current.id)}`,
    jsonOptions("PUT", { expected_revision: current.revision, graph }),
  );
}
