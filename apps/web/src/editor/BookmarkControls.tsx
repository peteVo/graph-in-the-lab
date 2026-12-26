import { useMessages } from "../locale";
import { shellMessages } from "./shellMessages";
import type { Graph, Selection } from "./graph";
import type { ViewStateOutput } from "@graph-in-the-lab/contracts";
export type MarkState = Pick<ViewStateOutput, "bookmark" | "pins">;
export default function BookmarkControls({
  visible,
  selection,
  revision,
  dirty,
  state,
  onChange,
  disabled,
}: {
  visible: Graph;
  selection: Selection;
  revision: number;
  dirty: boolean;
  state: MarkState;
  onChange: (next: MarkState) => void;
  disabled: boolean;
}) {
  const { t } = useMessages(shellMessages);
  const { bookmark, pins } = state;
  const tooLarge = visible.nodes.length > 500 || visible.edges.length > 500;
  const node = selection?.kind === "node" ? selection.id : null;
  const pinned = node && pins.includes(node);
  function mark(nodes: string[], edges: string[]) {
    onChange({ pins, bookmark: { revision, nodes, edges, note: "" } });
  }
  return (
    <details className="run-details">
      <summary>{t("Bookmarks and landmarks")}</summary>
      <fieldset disabled={disabled} className="mark-controls">
        <p>
          {t(
            "Save the current view to keep these IDs, pins and notes in the project.",
          )}
        </p>
        {bookmark ? (
          <>
            <p>
              {t("Revision {n} · {nodes} nodes · {edges} edges", {
                n: bookmark.revision,
                nodes: bookmark.nodes.length,
                edges: bookmark.edges.length,
              })}
            </p>
            <label className="edit-field">
              {t("Selection note")}
              <textarea
                rows={2}
                maxLength={2000}
                value={bookmark.note}
                onChange={(event) =>
                  onChange({
                    pins,
                    bookmark: { ...bookmark, note: event.currentTarget.value },
                  })
                }
              />
            </label>
            <button
              type="button"
              onClick={() => onChange({ pins, bookmark: null })}
            >
              {t("Clear bookmark")}
            </button>
          </>
        ) : (
          <>
            <div className="project-actions">
              {selection && (
                <button
                  type="button"
                  disabled={dirty}
                  onClick={() =>
                    mark(node ? [node] : [], node ? [] : [selection.id])
                  }
                >
                  {t("Bookmark {id}", { id: selection.id })}
                </button>
              )}
              <button
                type="button"
                disabled={dirty || tooLarge || !visible.nodes.length}
                onClick={() =>
                  mark(
                    visible.nodes.map((n) => n.id),
                    visible.edges.map((e) => e.id),
                  )
                }
              >
                {t("Bookmark visible graph")}
              </button>
            </div>
            {dirty && (
              <p>{t("Save edits before bookmarking this revision.")}</p>
            )}
            {tooLarge && (
              <p>{t("Filter to at most 500 nodes and 500 edges.")}</p>
            )}
          </>
        )}
        <p>
          {t(
            "Layouts restore each pinned position after calculation. Select a node to pin it.",
          )}
        </p>
        <div className="project-actions">
          {node && (
            <button
              type="button"
              disabled={!pinned && pins.length >= 500}
              onClick={() =>
                onChange({
                  bookmark,
                  pins: pinned
                    ? pins.filter((id) => id !== node)
                    : [...pins, node],
                })
              }
            >
              {t(pinned ? "Unpin {id}" : "Pin {id}", { id: node })}
            </button>
          )}
          {pins.length > 0 && (
            <button
              type="button"
              onClick={() => onChange({ bookmark, pins: [] })}
            >
              {t("Clear pins ({n})", { n: pins.length })}
            </button>
          )}
        </div>
        {pins.length === 500 && <p>{t("The limit is 500 pins.")}</p>}
      </fieldset>
    </details>
  );
}
