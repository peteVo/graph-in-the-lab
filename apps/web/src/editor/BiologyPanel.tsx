import { useState } from "react";
import BiologySources from "./BiologySources";
import FoodWebs from "./FoodWebs";
import PathwayBalance from "./PathwayBalance";
import BooleanCircuits from "./BooleanCircuits";
import type { Graph } from "./graph";
import { useMessages } from "../locale";
import scienceMessages from "./scienceMessages";

const titles = {
  sources: "Biology sources",
  circuits: "Boolean circuits",
  balance: "Pathway balance",
  ecology: "Food webs",
};

export default function BiologyPanel({
  graph,
  onPreview,
  onUse,
  onClose,
}: {
  graph: Graph;
  onPreview: (graph: Graph | null, groups?: string[][]) => void;
  onUse: () => void;
  onClose: () => void;
}) {
  const { t } = useMessages(scienceMessages);
  const localizedTitles = {
    sources: t(titles.sources),
    circuits: t(titles.circuits),
    balance: t(titles.balance),
    ecology: t(titles.ecology),
  };
  const [mode, setMode] = useState<keyof typeof titles>("sources");
  return (
    <section
      id="biology-sources"
      className="generator-panel biology-sources"
      aria-label={localizedTitles[mode]}
    >
      <header className="project-header">
        <div
          className="view-tools"
          role="group"
          aria-label={t("Biology tools")}
        >
          {(Object.keys(titles) as (keyof typeof titles)[]).map((key) => (
            <button
              type="button"
              key={key}
              aria-pressed={mode === key}
              onClick={() => {
                if (mode !== key) {
                  onPreview(null);
                  setMode(key);
                }
              }}
            >
              {localizedTitles[key]}
            </button>
          ))}
        </div>
        <button type="button" onClick={onClose}>
          {t("Close biology")}
        </button>
      </header>
      {mode === "sources" && (
        <BiologySources graph={graph} onPreview={onPreview} onUse={onUse} />
      )}
      {mode === "circuits" && (
        <BooleanCircuits onPreview={onPreview} onUse={onUse} />
      )}
      {mode === "balance" && (
        <PathwayBalance onPreview={onPreview} onUse={onUse} />
      )}
      {mode === "ecology" && <FoodWebs onPreview={onPreview} onUse={onUse} />}
    </section>
  );
}
