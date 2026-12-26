import type {
  FailureDesign,
  DisruptionDesign,
  DisruptionReport,
  NestedDesign,
  NestedReport,
  FailureStudyOutput,
  GraphRevision,
  BaselineReport,
  CausalReport,
  CausalRequest,
  NavigationReport,
  NavigationRequest,
  TrainingJob,
  StartTrainingData,
  EmbeddingReport,
  EmbeddingRequest,
  DatasetRequest,
  MlPackages,
  FoodWebReport,
  RemovalQuery,
  PredatorQuery,
  PredatorReport,
  BalanceQuery,
  BalanceReport,
  CircuitQueryInput,
  CircuitReport,
  InteractionAnalysis,
  InteractionRequest,
  BiologyPreview,
  BiologyQuery,
  ExportExperimentData,
  ExperimentReport,
  ReportOptionsInput,
  ExperimentDesignInput,
  ExperimentEntry,
  ExperimentRecord,
  ExperimentPreview,
  ExperimentRequest,
  ControlSimulationData,
  SimulationFrame,
  SimulationRequest,
  SimulationRun,
  SimulationSummary,
  ComputeAlgorithmTraceData,
  ComputeAlgorithmTraceResponse,
  ComputeGraphAnalyticsData,
  ComputeGraphAnalyticsResponse,
  ComputeGraphStructureData,
  ComputeGraphStructureResponse,
  CreateGraphResponse,
  DraftDataOutput,
  ExportGraphFileData,
  ExportGraphFileResponse,
  GetGraphResponse,
  GetStructureCapabilitiesResponse,
  GetWorkspaceDraftResponse,
  ListProjectsResponse,
  ProjectDetails,
  SavedViewOutput,
  PreviewGeneratorData,
  PreviewGeneratorResponse,
  PreviewGraphFileData,
  PreviewGraphFileResponse,
  PreviewLayoutData,
  PreviewLayoutResponse,
} from "@graph-in-the-lab/contracts";
import type { Graph } from "./graph";

const graphsURL = "/api/graphs";
const projectsURL = "/api/projects";
export const projectBackupURL = `${projectsURL}/backup`;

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

export function cancelLayout(job: string) {
  return request<boolean>(`/api/layouts/preview/${job}`, {
    method: "DELETE",
    signal: AbortSignal.timeout(3000),
  });
}

export function requestLayout(model: PreviewLayoutData["body"], job: string) {
  return request<PreviewLayoutResponse>(`/api/layouts/preview?job=${job}`, {
    ...jsonOptions("POST", model),
    signal: AbortSignal.timeout(20_000),
  });
}

export function computeGraphAnalytics(
  model: ComputeGraphAnalyticsData["body"],
  signal: AbortSignal,
) {
  return request<ComputeGraphAnalyticsResponse>("/api/analytics/preview", {
    ...jsonOptions("POST", model),
    signal,
  });
}

export function computeAlgorithmTrace(
  model: ComputeAlgorithmTraceData["body"],
  signal: AbortSignal,
) {
  return request<ComputeAlgorithmTraceResponse>("/api/algorithms/trace", {
    ...jsonOptions("POST", model),
    signal,
  });
}

export function getStructureCapabilities(signal: AbortSignal) {
  return request<GetStructureCapabilitiesResponse>(
    "/api/structure/capabilities",
    { signal },
  );
}

export function computeGraphStructure(
  model: ComputeGraphStructureData["body"],
  signal: AbortSignal,
) {
  return request<ComputeGraphStructureResponse>("/api/structure/preview", {
    ...jsonOptions("POST", model),
    signal,
  });
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await checkedFetch(path, options);
  return (await response.json()) as T;
}

export class ApiFailure extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function checkedFetch(path: string, options?: RequestInit) {
  const response = await fetch(path, { ...options, cache: "no-store" });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => undefined);
    throw new ApiFailure(response.status, description(response, body));
  }
  return response;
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

export function listProjects(
  signal?: AbortSignal,
): Promise<ListProjectsResponse> {
  return request(projectsURL, { signal });
}

export function getGraph(id: string): Promise<GetGraphResponse> {
  return request(`${graphsURL}/${encodeURIComponent(id)}`);
}

export function getGraphRevision(
  id: string,
  revision: number,
  signal?: AbortSignal,
): Promise<GraphRevision> {
  return request(
    `${graphsURL}/${encodeURIComponent(id)}/revisions/${revision}`,
    { signal },
  );
}

export async function hideGraph(id: string, revision: number) {
  await checkedFetch(
    `${graphsURL}/${encodeURIComponent(id)}?expected_revision=${revision}`,
    { method: "DELETE" },
  );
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

function projectURL(id: string) {
  return `${projectsURL}/${encodeURIComponent(id)}`;
}

export function setProjectDescription(id: string, description: string) {
  return request<ProjectDetails>(
    projectURL(id),
    jsonOptions("PUT", { description }),
  );
}

export function getProjectViews(id: string, signal?: AbortSignal) {
  return request<SavedViewOutput[]>(`${projectURL(id)}/views`, { signal });
}

export function saveProjectView(id: string, view: SavedViewOutput) {
  return request<SavedViewOutput>(
    `${projectURL(id)}/views`,
    jsonOptions("PUT", view),
  );
}

export async function deleteProjectView(id: string, name: string) {
  await checkedFetch(
    `${projectURL(id)}/views?${new URLSearchParams({ name })}`,
    {
      method: "DELETE",
    },
  );
}

export async function getProjectBundle(id: string) {
  return (await checkedFetch(`${projectURL(id)}/bundle`)).text();
}

export function importProjectBundle(content: string) {
  return request<CreateGraphResponse>(`${projectsURL}/import`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: content,
  });
}

function draftURL(id: string) {
  return `${projectsURL}/workspace/drafts/${encodeURIComponent(id)}`;
}

export function readWorkspaceDraft(id: string, signal?: AbortSignal) {
  return request<GetWorkspaceDraftResponse>(draftURL(id), { signal });
}

export function writeWorkspaceDraft(
  id: string,
  version: number,
  data: DraftDataOutput | null,
) {
  return request<GetWorkspaceDraftResponse>(draftURL(id), {
    ...jsonOptions("PUT", { expected_version: version, data }),
    signal: AbortSignal.timeout(10_000),
  });
}

export function download(
  filename: string,
  mediaType: string,
  content: string | Blob,
) {
  const url = URL.createObjectURL(new Blob([content], { type: mediaType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const runsURL = "/api/simulations";
export type RunAction = ControlSimulationData["path"]["action"];

export function createSimulation(body: SimulationRequest, signal: AbortSignal) {
  return request<SimulationRun>(runsURL, {
    ...jsonOptions("POST", body),
    signal,
  });
}

export function recentSimulations(
  offset: number,
  limit: number,
  signal: AbortSignal,
) {
  return request<SimulationSummary[]>(
    `${runsURL}?offset=${offset}&limit=${limit}`,
    { signal },
  );
}

export function getSimulation(id: string, signal: AbortSignal) {
  return request<SimulationRun>(`${runsURL}/${encodeURIComponent(id)}`, {
    signal,
  });
}

export function simulationStatus(id: string, signal: AbortSignal) {
  return request<SimulationSummary>(
    `${runsURL}/${encodeURIComponent(id)}/status`,
    { signal },
  );
}

export function simulationFrames(
  id: string,
  start: number,
  signal: AbortSignal,
) {
  return request<SimulationFrame[]>(
    `${runsURL}/${encodeURIComponent(id)}/frames?start=${start}&limit=50`,
    { signal },
  );
}

export function controlSimulation(
  id: string,
  action: RunAction,
  signal: AbortSignal,
) {
  return request<SimulationSummary>(
    `${runsURL}/${encodeURIComponent(id)}/actions/${action}`,
    { method: "POST", signal },
  );
}

const experimentsURL = "/api/experiments";

// Preserve the server's JSON representation when saving a verified study.
// Parsing and re-encoding numbers in JavaScript can discard signed zero.
export function compareRepairs(
  design: DisruptionDesign,
  signal: AbortSignal,
): Promise<DisruptionReport> {
  return request(experimentsURL + "/failures/repairs", {
    ...jsonOptions("POST", design),
    signal,
  });
}

export function nestedRemoval(
  design: NestedDesign,
  signal: AbortSignal,
): Promise<NestedReport> {
  return request(experimentsURL + "/nested", {
    ...jsonOptions("POST", design),
    signal,
  });
}

export async function failureStudy(
  input: FailureDesign | File,
  signal: AbortSignal,
) {
  const opening = input instanceof File;
  const response = await checkedFetch(
    experimentsURL + (opening ? "/failures/verify" : "/failures/evaluate"),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: opening ? input : JSON.stringify(input),
      signal,
    },
  );
  const raw = await response.text();
  return { study: JSON.parse(raw) as FailureStudyOutput, raw };
}

export function previewExperiment(
  design: ExperimentDesignInput,
  signal: AbortSignal,
) {
  return request<ExperimentPreview>(experimentsURL + "/preview", {
    ...jsonOptions("POST", design),
    signal,
  });
}

export function createExperiment(body: ExperimentRequest, signal: AbortSignal) {
  return request<ExperimentRecord>(experimentsURL, {
    ...jsonOptions("POST", body),
    signal,
  });
}

export function recentExperiments(
  offset: number,
  limit: number,
  signal: AbortSignal,
) {
  return request<ExperimentEntry[]>(
    `${experimentsURL}?offset=${offset}&limit=${limit}`,
    { signal },
  );
}

export function getExperiment(id: string, signal: AbortSignal) {
  return request<ExperimentRecord>(
    `${experimentsURL}/${encodeURIComponent(id)}`,
    { signal },
  );
}

export function controlExperiment(
  id: string,
  action: RunAction,
  signal: AbortSignal,
) {
  return request<ExperimentRecord>(
    `${experimentsURL}/${encodeURIComponent(id)}/actions/${action}`,
    { method: "POST", signal },
  );
}

export function experimentReport(
  id: string,
  options: ReportOptionsInput,
  signal: AbortSignal,
) {
  return request<ExperimentReport>(
    `${experimentsURL}/${encodeURIComponent(id)}/report`,
    {
      ...jsonOptions("POST", options),
      signal,
    },
  );
}

export type ResearchFormat = ExportExperimentData["path"]["kind"];

export async function exportExperiment(
  id: string,
  kind: ResearchFormat,
  options: ReportOptionsInput,
  signal: AbortSignal,
) {
  const response = await checkedFetch(
    `${experimentsURL}/${encodeURIComponent(id)}/export/${kind}`,
    {
      ...jsonOptions("POST", options),
      signal,
    },
  );
  const file = await response.blob();
  const base = kind === "ipynb" || kind === "py" ? "reproduce" : "experiment";
  if (!signal.aborted) download(`${base}.${kind}`, file.type, file);
}

export function previewBiology(body: BiologyQuery, signal: AbortSignal) {
  return request<BiologyPreview>("/api/biology/preview", {
    ...jsonOptions("POST", body),
    signal,
  });
}

export function analyzeInteractions(
  body: InteractionRequest,
  signal: AbortSignal,
) {
  return request<InteractionAnalysis>("/api/biology/interactions", {
    ...jsonOptions("POST", body),
    signal,
  });
}

export function simulateCircuit(body: CircuitQueryInput, signal: AbortSignal) {
  return request<CircuitReport>("/api/biology/circuits", {
    ...jsonOptions("POST", body),
    signal,
  });
}

export function compareBalance(body: BalanceQuery, signal: AbortSignal) {
  return request<BalanceReport>("/api/biology/balance", {
    ...jsonOptions("POST", body),
    signal,
  });
}

export function compareRemovals(body: RemovalQuery, signal: AbortSignal) {
  return request<FoodWebReport>("/api/biology/food-web", {
    ...jsonOptions("POST", body),
    signal,
  });
}

export function comparePopulations(body: PredatorQuery, signal: AbortSignal) {
  return request<PredatorReport>("/api/biology/predator-prey", {
    ...jsonOptions("POST", body),
    signal,
  });
}

export function graphLearningPackages(signal: AbortSignal) {
  return request<MlPackages>("/api/ml/packages", { signal });
}

export function runBaselines(body: DatasetRequest, signal: AbortSignal) {
  return request<BaselineReport>("/api/ml/baselines", {
    ...jsonOptions("POST", body),
    signal,
  });
}

export function compareEmbeddings(body: EmbeddingRequest, signal: AbortSignal) {
  return request<EmbeddingReport>("/api/ml/embeddings", {
    ...jsonOptions("POST", body),
    signal,
  });
}

const trainingURL = "/api/ml/training";
export function currentTraining(signal: AbortSignal) {
  return request<TrainingJob | null>(trainingURL, { signal });
}
export function startTraining(body: StartTrainingData["body"]) {
  return request<TrainingJob>(trainingURL, jsonOptions("POST", body));
}
export function cancelTraining(id: string) {
  return request<TrainingJob>(trainingURL + "/" + encodeURIComponent(id), {
    method: "DELETE",
  });
}

export function learnNavigation(body: NavigationRequest, signal: AbortSignal) {
  return request<NavigationReport>("/api/ml/navigation", {
    ...jsonOptions("POST", body),
    signal,
  });
}

export function studyCausalGraph(body: CausalRequest, signal: AbortSignal) {
  return request<CausalReport>("/api/ml/causal", {
    ...jsonOptions("POST", body),
    signal,
  });
}
