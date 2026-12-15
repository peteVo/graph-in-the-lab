import type { DraftDataOutput, DraftRecord } from "@graph-in-the-lab/contracts";
import { useEffect, useRef, useState } from "react";
import { writeWorkspaceDraft } from "./api";

const storageKey = "graph-in-the-lab.workspace-draft";

export function workspaceDraftId() {
  const existing = localStorage.getItem(storageKey);
  if (existing) return existing;
  const id = crypto.randomUUID();
  localStorage.setItem(storageKey, id);
  return id;
}

export type DraftSession = { id: string; record: DraftRecord };

function sameDraft(a: DraftDataOutput | null, b: DraftDataOutput | null) {
  return (
    a === b ||
    (a?.graph === b?.graph &&
      a?.project_id === b?.project_id &&
      a?.base_revision === b?.base_revision)
  );
}

export function useWorkspaceAutosave(
  session: DraftSession | null,
  data: DraftDataOutput | null,
) {
  const writer = useRef<{
    session: DraftSession;
    version: number;
    data: DraftDataOutput | null;
  }>(null);
  const queue = useRef(Promise.resolve());
  const [result, setResult] = useState<{
    session: DraftSession;
    data: DraftDataOutput | null;
    error: string | null;
  }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!session) return;
    if (writer.current?.session !== session) {
      writer.current = { session, ...session.record };
    }
    const cursor = writer.current;
    let replaced = false;
    const timer = window.setTimeout(
      () => {
        queue.current = queue.current.then(async () => {
          if (replaced || sameDraft(cursor.data, data)) return;
          try {
            const record = await writeWorkspaceDraft(
              session.id,
              cursor.version,
              data,
            );
            cursor.version = record.version;
            cursor.data = data;
            setResult({ session, data, error: null });
          } catch (error) {
            setResult({
              session,
              data: cursor.data,
              error:
                error instanceof Error
                  ? error.message
                  : "Could not autosave this draft.",
            });
          }
        });
      },
      data ? 400 : 0,
    );
    return () => {
      replaced = true;
      window.clearTimeout(timer);
    };
  }, [session, data, attempt]);

  const persisted =
    result?.session === session ? result?.data : session?.record.data;
  const stored = Boolean(session && sameDraft(persisted ?? null, data));
  useEffect(() => {
    if (stored || (!data && !session)) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [data, session, stored]);

  return {
    stored,
    issue: result?.session === session ? result?.error : null,
    retry: () => setAttempt((previous) => previous + 1),
  };
}
