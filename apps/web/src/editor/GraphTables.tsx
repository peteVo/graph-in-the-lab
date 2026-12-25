import { useMessages } from "../locale";
import { graphMessages } from "./graphMessages";
import { useState } from "react";
import { nodePosition, type Graph, type Selection } from "./graph";

type Props = {
  graph: Graph;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  readOnly?: boolean;
};

const rowsPerPage = 50;

type Sort = { key: string; direction: "ascending" | "descending" } | null;

function sortRows<T>(
  rows: T[],
  sort: Sort,
  read: (row: T, key: string) => string | number,
) {
  if (!sort) return rows;
  return [...rows].sort((a, b) => {
    const left = read(a, sort.key);
    const right = read(b, sort.key);
    const comparison =
      typeof left === "number" && typeof right === "number"
        ? left - right
        : String(left).localeCompare(String(right));
    return sort.direction === "ascending" ? comparison : -comparison;
  });
}

function SortHeader({
  label,
  field,
  sort,
  onSort,
}: {
  label: string;
  field: string;
  sort: Sort;
  onSort: (sort: Sort) => void;
}) {
  const { t } = useMessages(graphMessages);
  const direction = sort?.key === field ? sort.direction : undefined;
  return (
    <th scope="col" aria-sort={direction}>
      <button
        type="button"
        className="table-sort"
        onClick={() =>
          onSort({
            key: field,
            direction: direction === "ascending" ? "descending" : "ascending",
          })
        }
      >
        {t(label)}
      </button>
    </th>
  );
}

function pageOf(index: number, count: number) {
  const pages = Math.ceil(count / rowsPerPage);
  const page = Math.min(index, Math.max(0, pages - 1));
  return {
    page,
    pages,
    start: page * rowsPerPage,
    end: (page + 1) * rowsPerPage,
  };
}

function TablePages(props: {
  title: string;
  range: ReturnType<typeof pageOf>;
  onChange: (page: number) => void;
}) {
  const { t, number } = useMessages(graphMessages);
  const { page, pages } = props.range;
  if (pages <= 1) return null;
  return (
    <div
      className="table-pages"
      role="group"
      aria-label={t("{title} table pages", { title: props.title })}
    >
      <button
        type="button"
        disabled={page === 0}
        onClick={() => props.onChange(page - 1)}
      >
        {t("Previous")}
      </button>
      <span aria-live="polite">
        {t("Page {page} of {pages}", {
          page: number(page + 1),
          pages: number(pages),
        })}
      </span>
      <button
        type="button"
        disabled={page + 1 === pages}
        onClick={() => props.onChange(page + 1)}
      >
        {t("Next")}
      </button>
    </div>
  );
}

export default function GraphTables({
  graph,
  selection,
  onSelect,
  readOnly,
}: Props) {
  const { t, locale, number } = useMessages(graphMessages);
  const coordinate = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 3,
  });
  const [nodePage, setNodePage] = useState(0);
  const [edgePage, setEdgePage] = useState(0);
  const [nodeSort, setNodeSort] = useState<Sort>(null);
  const [edgeSort, setEdgeSort] = useState<Sort>(null);
  const nodes = pageOf(nodePage, graph.nodes.length);
  const edges = pageOf(edgePage, graph.edges.length);
  const nodeNames = new Map(
    graph.nodes.map((node) => [node.id, node.label ?? node.id]),
  );
  const nodeRows = sortRows(
    graph.nodes.map((node, index) => ({
      node,
      position: nodePosition(graph, node, index),
    })),
    nodeSort,
    ({ node, position }, key) => {
      if (key === "x" || key === "y") return position[key];
      return key === "label" ? (node.label ?? node.id) : node.id;
    },
  );
  const edgeRows = sortRows(graph.edges, edgeSort, (edge, key) => {
    if (key === "source" || key === "target")
      return nodeNames.get(edge[key]) ?? edge[key];
    return key === "weight" ? (edge.weight ?? 0) : edge.id;
  });
  const sortNodes = (sort: Sort) => {
    setNodeSort(sort);
    setNodePage(0);
  };
  const sortEdges = (sort: Sort) => {
    setEdgeSort(sort);
    setEdgePage(0);
  };
  return (
    <div className="graph-tables">
      <div className="table-section">
        <h3 id="nodes-table-heading">{t("Nodes")}</h3>
        {graph.nodes.length > 0 ? (
          <div className="table-scroll">
            <table aria-labelledby="nodes-table-heading">
              <thead>
                <tr>
                  <SortHeader
                    label="Label"
                    field="label"
                    sort={nodeSort}
                    onSort={sortNodes}
                  />
                  <SortHeader
                    label="ID"
                    field="id"
                    sort={nodeSort}
                    onSort={sortNodes}
                  />
                  <SortHeader
                    label="X"
                    field="x"
                    sort={nodeSort}
                    onSort={sortNodes}
                  />
                  <SortHeader
                    label="Y"
                    field="y"
                    sort={nodeSort}
                    onSort={sortNodes}
                  />
                </tr>
              </thead>
              <tbody>
                {nodeRows
                  .slice(nodes.start, nodes.end)
                  .map(({ node, position }) => {
                    const selected =
                      selection?.kind === "node" && selection.id === node.id;
                    return (
                      <tr key={node.id} data-selected={selected}>
                        <th scope="row">
                          {readOnly ? (
                            node.label || node.id
                          ) : (
                            <button
                              type="button"
                              className="table-select"
                              aria-pressed={selected}
                              onClick={() =>
                                onSelect({ kind: "node", id: node.id })
                              }
                            >
                              {node.label || node.id}
                            </button>
                          )}
                        </th>
                        <td className="entity-id">{node.id}</td>
                        <td className="numeric">
                          {coordinate.format(position.x)}
                        </td>
                        <td className="numeric">
                          {coordinate.format(position.y)}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        ) : (
          <p>
            {readOnly
              ? t("This graph has no nodes.")
              : t("Use Add node to start the graph.")}
          </p>
        )}
        <TablePages title={t("Nodes")} range={nodes} onChange={setNodePage} />
      </div>
      <div className="table-section">
        <h3 id="edges-table-heading">{t("Edges")}</h3>
        {graph.edges.length > 0 ? (
          <div className="table-scroll">
            <table aria-labelledby="edges-table-heading">
              <thead>
                <tr>
                  <SortHeader
                    label="ID"
                    field="id"
                    sort={edgeSort}
                    onSort={sortEdges}
                  />
                  <SortHeader
                    label={t(graph.settings.directed ? "Source" : "Endpoint A")}
                    field="source"
                    sort={edgeSort}
                    onSort={sortEdges}
                  />
                  <SortHeader
                    label={t(graph.settings.directed ? "Target" : "Endpoint B")}
                    field="target"
                    sort={edgeSort}
                    onSort={sortEdges}
                  />
                  {graph.settings.weighted && (
                    <SortHeader
                      label="Weight"
                      field="weight"
                      sort={edgeSort}
                      onSort={sortEdges}
                    />
                  )}
                </tr>
              </thead>
              <tbody>
                {edgeRows.slice(edges.start, edges.end).map((edge) => {
                  const selected =
                    selection?.kind === "edge" && selection.id === edge.id;
                  return (
                    <tr key={edge.id} data-selected={selected}>
                      <th scope="row">
                        {readOnly ? (
                          edge.id
                        ) : (
                          <button
                            type="button"
                            className="table-select entity-id"
                            aria-pressed={selected}
                            onClick={() =>
                              onSelect({ kind: "edge", id: edge.id })
                            }
                          >
                            {edge.id}
                          </button>
                        )}
                      </th>
                      <td>{nodeNames.get(edge.source)}</td>
                      <td>{nodeNames.get(edge.target)}</td>
                      {graph.settings.weighted && (
                        <td className="numeric">
                          {edge.weight === null ? "—" : number(edge.weight)}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p>
            {readOnly
              ? t("This graph has no edges.")
              : t("Use Connect to add an edge between nodes.")}
          </p>
        )}
        <TablePages title={t("Edges")} range={edges} onChange={setEdgePage} />
      </div>
    </div>
  );
}
