import type { DatasetRequest, Baseline } from "@graph-in-the-lab/contracts";
import { useMessages } from "../locale";
import scienceMessages from "./scienceMessages";
const sources = {
  clustered: "Clustered blocks",
  cross_group: "Cross-group blocks",
  iris: "Iris · UCI",
  wine: "Wine · UCI",
};
export const names: Record<Baseline["method"], string> = {
  majority: "Training majority",
  neighbor_vote: "Neighbor vote",
  centroid: "Nearest centroid",
};

export type DatasetForm = Omit<DatasetRequest, "seed"> & { seed: string };
export const initialSource: DatasetForm = {
  dataset: "clustered",
  protocol: "inductive",
  seed: "7",
};

export default function DatasetFields({
  source,
  onChange,
}: {
  source: DatasetForm;
  onChange: (source: DatasetForm) => void;
}) {
  const { t } = useMessages(scienceMessages);
  return (
    <>
      <label className="edit-field">
        {t("Dataset")}
        <select
          value={source.dataset}
          onChange={(event) =>
            onChange({
              ...source,
              dataset: event.target.value as DatasetRequest["dataset"],
            })
          }
        >
          {Object.entries(sources).map(([id, name]) => (
            <option key={id} value={id}>
              {t(name)}
            </option>
          ))}
        </select>
      </label>
      <label className="edit-field">
        {t("Split protocol")}
        <select
          value={source.protocol}
          onChange={(event) =>
            onChange({
              ...source,
              protocol: event.target.value as DatasetRequest["protocol"],
            })
          }
        >
          <option value="inductive">{t("Inductive")}</option>
          <option value="transductive">{t("Transductive")}</option>
        </select>
      </label>
      <label className="edit-field">
        {t("Split seed")}
        <input
          name="seed"
          type="number"
          min={0}
          max={2147483647}
          value={source.seed}
          onChange={(event) =>
            onChange({ ...source, seed: event.target.value })
          }
          required
        />
      </label>
    </>
  );
}
