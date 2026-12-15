import { useEffect, useState } from "react";
import GraphWorkspace from "./editor/GraphWorkspace";
import {
  useWorkbenchTheme,
  type ThemePreference,
} from "./editor/useWorkbenchTheme";
import { workbenchText as text } from "./editor/workbenchStrings";

type Connection = "checking" | "ready" | "unavailable";

const messages: Record<Connection, string> = {
  checking: "Checking the local API…",
  ready: "Local API connected",
  unavailable: "Local API unavailable",
};

export default function App() {
  const [connection, setConnection] = useState<Connection>("checking");
  const [attempt, setAttempt] = useState(0);
  const { theme, preference, choose } = useWorkbenchTheme();

  useEffect(() => {
    const request = new AbortController();
    const signal = AbortSignal.any([
      request.signal,
      AbortSignal.timeout(5_000),
    ]);

    async function checkConnection() {
      try {
        const response = await fetch("/api/health", {
          signal,
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Health request failed");
        const health: unknown = await response.json();
        if (
          typeof health !== "object" ||
          health === null ||
          !("status" in health)
        ) {
          throw new Error("Invalid health response");
        }
        if (!request.signal.aborted) {
          setConnection(health.status === "ok" ? "ready" : "unavailable");
        }
      } catch {
        if (!request.signal.aborted) setConnection("unavailable");
      }
    }

    void checkConnection();
    return () => request.abort();
  }, [attempt]);

  function retry() {
    setConnection("checking");
    setAttempt((previous) => previous + 1);
  }

  return (
    <>
      <header className="lab-header">
        <h1>graph-in-the-lab</h1>
        <div className="lab-header-controls">
          <label className="theme-control">
            <span>{text.appearance}</span>
            <select
              value={preference}
              onChange={(event) =>
                choose(event.currentTarget.value as ThemePreference)
              }
            >
              <option value="system">{text.system}</option>
              <option value="light">{text.light}</option>
              <option value="dark">{text.dark}</option>
            </select>
          </label>
          <p className="connection" data-state={connection} role="status">
            {messages[connection]}
          </p>
        </div>
      </header>
      {connection === "ready" && <GraphWorkspace theme={theme} />}
      {connection === "unavailable" && (
        <main className="connection-help">
          <section aria-labelledby="connection-heading">
            <h2 id="connection-heading">Start the local API</h2>
            <p>
              Start the API with <code>npm run dev:api</code> and check the
              connection again.
            </p>
            <button type="button" className="primary" onClick={retry}>
              Check again
            </button>
          </section>
        </main>
      )}
    </>
  );
}
