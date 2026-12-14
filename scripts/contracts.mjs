import { createClient } from "@hey-api/openapi-ts";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("../", import.meta.url);
const check = process.argv.includes("--check");
const openapi = spawnSync(
  "uv",
  [
    "run",
    "--locked",
    "python",
    "-c",
    "import json; from backend.app import app; print(json.dumps(app.openapi(), indent=2, sort_keys=True))",
  ],
  { cwd: root, encoding: "utf8" },
);
if (openapi.status !== 0) {
  throw new Error(
    openapi.stderr || String(openapi.error || "Failed to export OpenAPI."),
  );
}

const spec = openapi.stdout.replaceAll("\r\n", "\n");
const temp = await mkdtemp(join(tmpdir(), "graph-in-the-lab-contracts-"));
try {
  await createClient({
    input: JSON.parse(spec),
    output: { path: temp },
    plugins: ["@hey-api/typescript"],
    logs: { level: "silent" },
  });
  const generated = (
    await readFile(join(temp, "types.gen.ts"), "utf8")
  ).replaceAll("\r\n", "\n");
  const files = { "openapi.json": spec, "types.gen.ts": generated };
  for (const [name, content] of Object.entries(files)) {
    const destination = new URL(`packages/contracts/${name}`, root);
    if (!check) {
      await writeFile(destination, content);
    } else if ((await readFile(destination, "utf8")) !== content) {
      console.error(`${name} is stale. Run npm run contracts.`);
      process.exitCode = 1;
    }
  }
} finally {
  await rm(temp, { recursive: true, force: true });
}
