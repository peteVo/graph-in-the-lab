import { useState } from "react";
import { nodePosition, type Graph, type Selection } from "./graph";

type Props = {
  graph: Graph;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  readOnly?: boolean;
};

const coordinate = new Intl.NumberFormat("en", { maximumFractionDigits: 3 });
const rowsPerPage = 50;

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
  const { page, pages } = props.range;
  if (pages <= 1) return null;
  return (
    <div
      className="table-pages"
      role="group"
      aria-label={`${props.title} table pages`}
    >
      <button
        type="button"
        disabled={page === 0}
        onClick={() => props.onChange(page - 1)}
      >
        Previous
      </button>
      <span aria-live="polite">
        Page {page + 1} of {pages}
      </span>
      <button
        type="button"
        disabled={page + 1 === pages}
        onClick={() => props.onChange(page + 1)}
      >
        Next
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
  const [nodePage, setNodePage] = useState(0);
  const [edgePage, setEdgePage] = useState(0);
  const nodes = pageOf(nodePage, graph.nodes.length);
  const edges = pageOf(edgePage, graph.edges.length);
  const nodeNames = new Map(
    graph.nodes.map((node) => [node.id, node.label ?? node.id]),
  );
  return (
    <div className="graph-tables">
      <div className="table-section">
        <h3 id="nodes-table-heading">Nodes</h3>
        {graph.nodes.length > 0 ? (
          <div className="table-scroll">
            <table aria-labelledby="nodes-table-heading">
              <thead>
                <tr>
                  <th scope="col">Label</th>
                  <th scope="col">ID</th>
                  <th scope="col">X</th>
                  <th scope="col">Y</th>
                </tr>
              </thead>
              <tbody>
                {graph.nodes
                  .slice(nodes.start, nodes.end)
                  .map((node, index) => {
                    const position = nodePosition(
                      graph,
                      node,
                      nodes.start + index,
                    );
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
              ? "This graph has no nodes."
              : "Use Add node to start the graph."}
          </p>
        )}
        <TablePages title="Nodes" range={nodes} onChange={setNodePage} />
      </div>
      <div className="table-section">
        <h3 id="edges-table-heading">Edges</h3>
        {graph.edges.length > 0 ? (
          <div className="table-scroll">
            <table aria-labelledby="edges-table-heading">
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">
                    {graph.settings.directed ? "Source" : "Endpoint A"}
                  </th>
                  <th scope="col">
                    {graph.settings.directed ? "Target" : "Endpoint B"}
                  </th>
                  {graph.settings.weighted && <th scope="col">Weight</th>}
                </tr>
              </thead>
              <tbody>
                {graph.edges.slice(edges.start, edges.end).map((edge) => {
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
                        <td className="numeric">{edge.weight}</td>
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
              ? "This graph has no edges."
              : "Use Connect to add an edge between nodes."}
          </p>
        )}
        <TablePages title="Edges" range={edges} onChange={setEdgePage} />
      </div>
    </div>
  );
}
