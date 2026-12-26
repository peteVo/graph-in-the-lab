import { useMessages } from "../locale";
import { shareMessages } from "./shareMessages";

export type ShareContentsKind = "revision" | "project" | "research" | "backup";

const content: Record<ShareContentsKind, [string, string, string]> = {
  revision: [
    "Saving a revision",
    "Stores this graph snapshot in the local library with its nodes, edges, labels, attributes, settings and positions.",
    "No file is downloaded or uploaded. This revision does not include saved views, drafts, simulation runs, experiments or other projects.",
  ],
  project: [
    "Exporting a project bundle",
    "Downloads this project's description, every saved graph revision and its saved views.",
    "It excludes drafts, simulation runs, experiments and other projects. Graph labels and attributes may contain private information. The file stays on this device unless you share it.",
  ],
  research: [
    "Exporting a research ZIP",
    "Includes this experiment's plan, runs, outcomes and comparison, plus CSV and JSON, figures, Python and notebook reproduction files, pinned requirements, checksums and portable projects for its generated graphs.",
    "It excludes saved library projects, drafts, views and other experiments. The experiment name, seeds, results and generated graphs are in the file. The app does not run its code. Inspect it before running or sharing.",
  ],
  backup: [
    "Downloading a library backup",
    "Downloads a copy of the complete local database with visible and hidden projects, all revisions, saved views, drafts, simulation runs and frames, experiments and the latest training record.",
    "It excludes the app installation and files outside the database. It may contain private graph content and training data. Keep the backup private.",
  ],
};

export default function ShareContents({ kind }: { kind: ShareContentsKind }) {
  const { t } = useMessages(shareMessages);
  const [title, includes, excludes] = content[kind];
  return (
    <details
      className="share-contents"
      data-share-contents={kind}
      aria-label={t(title)}
    >
      <summary>{t("Contents and privacy")}</summary>
      <h4>{t(title)}</h4>
      <p>{t(includes)}</p>
      <p>{t(excludes)}</p>
    </details>
  );
}
