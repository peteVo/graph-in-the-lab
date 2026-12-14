import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const expectedNode = readFileSync(
  new URL(".node-version", root),
  "utf8",
).trim();
const expectedPython = readFileSync(
  new URL(".python-version", root),
  "utf8",
).trim();
const project = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
const pythonProject = readFileSync(new URL("pyproject.toml", root), "utf8");
const expectedUv = pythonProject.match(/^required-version = "==([^"]+)"$/m)[1];

function check(name, actual, expected) {
  if (actual === expected) {
    console.log(`${name} ${actual}`);
    return;
  }
  console.error(
    `${name} ${expected} is required (found ${actual ?? "no usable installation"}).`,
  );
  process.exitCode = 1;
}

check("Node.js", process.versions.node, expectedNode);
check(
  "npm",
  process.env.npm_config_user_agent?.match(/^npm\/([^ ]+)/)?.[1],
  project.engines.npm,
);
const uv = spawnSync("uv", ["--version"], { encoding: "utf8", cwd: root });
const uvVersion = uv.stdout?.match(/^uv ([^ ]+)/)?.[1]?.trim();
check("uv", uvVersion, expectedUv);

if (uvVersion === expectedUv) {
  const python = spawnSync("uv", ["python", "find", expectedPython], {
    encoding: "utf8",
    cwd: root,
  });
  const interpreter = python.status === 0 && python.stdout.trim();
  const version = interpreter
    ? spawnSync(interpreter, ["--version"], { encoding: "utf8", cwd: root })
        .stdout
    : undefined;
  check("Python", version?.trim().replace(/^Python /, ""), expectedPython);
}
