import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const api = "http://127.0.0.1:8001";
const packagedPort = process.env.GRAPH_IN_THE_LAB_PACKAGE_TEST_PORT;
if (packagedPort && !/^\d{1,5}$/.test(packagedPort))
  throw Error("Invalid test port");
const web = `http://127.0.0.1:${packagedPort || "5174"}`;
const database = join(
  tmpdir(),
  `graph-in-the-lab-test-${randomUUID()}.sqlite3`,
);

process.on("exit", () => {
  for (const suffix of ["", "-shm", "-wal"]) {
    try {
      rmSync(`${database}${suffix}`, { force: true });
    } catch (error) {
      process.stderr.write(
        `Could not remove temporary test database. ${String(error)}\n`,
      );
    }
  }
});

export default defineConfig({
  testDir: "./e2e",
  // Keep the software-rendered WebGL timing fixture isolated from other pages.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: web,
    browserName: "chromium",
    trace: "retain-on-failure",
    launchOptions: {
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    },
  },
  webServer: packagedPort
    ? []
    : [
        {
          command: "npm run preview:site",
          cwd: root,
          url: "http://127.0.0.1:5175",
        },
        {
          command: `uv run --locked ${process.env.GRAPH_IN_THE_LAB_TEST_ML === "1" ? "--extra ml " : ""}uvicorn backend.app:app --host 127.0.0.1 --port 8001`,
          cwd: root,
          env: { GRAPH_IN_THE_LAB_DATABASE: database },
          url: `${api}/api/health`,
        },
        {
          command:
            process.env.GRAPH_IN_THE_LAB_TEST_DEV === "1"
              ? "npm exec -- vite --port 5174"
              : "npm exec -- vite preview --port 5174",
          env: { GRAPH_IN_THE_LAB_API_PORT: "8001" },
          url: web,
        },
      ],
});
