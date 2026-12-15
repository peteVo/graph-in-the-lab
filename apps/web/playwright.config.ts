import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const api = "http://127.0.0.1:8001";
const web = "http://127.0.0.1:5174";

export default defineConfig({
  testDir: "./e2e",
  workers: 2,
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
  webServer: [
    {
      command:
        "uv run --locked uvicorn backend.app:app --host 127.0.0.1 --port 8001",
      cwd: root,
      url: `${api}/api/health`,
    },
    {
      command: "npm exec -- vite preview --port 5174",
      env: { GRAPH_IN_THE_LAB_API_PORT: "8001" },
      url: web,
    },
  ],
});
