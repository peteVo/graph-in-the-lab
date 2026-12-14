import { nodePosition, type Graph, type Selection } from "./graph";

type Props = {
  graph: Graph;
  selection: Selection;
  onSelect: (selection: Selection) => void;
};

const coordinate = new Intl.NumberFormat("en", { maximumFractionDigits: 3 });

export default function GraphTables({ graph, selection, onSelect }: Props) {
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
                {graph.nodes.map((node, index) => {
                  const position = nodePosition(graph, node, index);
                  const selected =
                    selection?.kind === "node" && selection.id === node.id;
                  return (
                    <tr key={node.id} data-selected={selected}>
                      <th scope="row">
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
          <p>Use Add node to start the graph.</p>
        )}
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
                {graph.edges.map((edge) => {
                  const selected =
                    selection?.kind === "edge" && selection.id === edge.id;
                  return (
                    <tr key={edge.id} data-selected={selected}>
                      <th scope="row">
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
          <p>Use Connect to add an edge between nodes.</p>
        )}
      </div>
    </div>
  );
}
