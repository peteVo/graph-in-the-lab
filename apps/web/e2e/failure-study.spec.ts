import { readFile } from "node:fs/promises";
import type { FailureStudyOutput } from "@graph-in-the-lab/contracts";
import { expect, test } from "@playwright/test";
import { exampleGraph } from "../src/editor/example";

test("compare all failures across revisions and replay a portable study", async ({
  page,
  request,
}, info) => {
  const graph = { ...exampleGraph(), name: "Failure comparison fixture" };
  const creation = await request.post("/api/graphs", { data: graph });
  expect(creation.status()).toBe(201);
  const { id } = (await creation.json()) as { id: string };
  const path = "/api/graphs/" + id;
  const edited = {
    ...graph,
    edges: [
      ...graph.edges,
      {
        id: "ash-pine",
        source: "ash",
        target: "pine",
        weight: null,
        attributes: {},
      },
    ],
  };
  const update = await request.put(path, {
    data: { expected_revision: 1, graph: edited },
  });
  expect(update.ok()).toBe(true);
  try {
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const study = page.locator(".failure-study");
    await page.setViewportSize({ width: 1440, height: 980 });
    await page.goto("/");
    await button(graph.name + " Rev 2").click();
    await expect(page.getByText("Revision 2", { exact: true })).toBeVisible();
    await button("Experiments").click();
    await button("Saved networks").click();
    await page.getByLabel("Source revision").fill("1");
    await page.getByLabel("Compare another revision or graph").check();
    await page.getByLabel("Comparison graph").selectOption(id);
    await page
      .getByLabel("Prediction or note")
      .fill("A second crossing should protect both sides.");
    await button("Compare removals").click();
    await expect(study).toContainText("1 of 11 removals");
    await expect(study).toContainText("0 of 12 removals");
    const first = study.locator(".failure-case").first();
    await expect(first).toContainText("Reachable pairs 12");
    await expect(first.locator("tr[data-selected=true]")).toContainText("4/8");
    await expect(first.locator("line[stroke-dasharray]")).toHaveCount(1);
    await expect(study.locator("tr[data-selected=true]").last()).toContainText(
      "maple-cedar",
    );
    await first.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: info.outputPath("comparison.png"),
      fullPage: true,
    });
    await first.getByRole("button", { name: /ash-maple/ }).click();
    await expect(first).toContainText("Components 1 · Reachable pairs 28");
    await first.getByLabel("Only removals").check();
    await expect(first.getByRole("row")).toHaveCount(2);
    const pending = page.waitForEvent("download");
    await button("Download study JSON").click();
    const raw = await readFile(await (await pending).path(), "utf8");
    const data = JSON.parse(raw) as FailureStudyOutput;
    expect(data.snapshots[0].report.graph_id).toBe(id);
    expect(data.snapshots[1].report.revision).toBe(2);
    for (const locale of ["de", "vi", "en"]) {
      await page
        .locator("header.lab-header select")
        .first()
        .selectOption(locale);
      await expect(study).toContainText(data.note);
      await expect(first.getByRole("row")).toHaveCount(2);
    }
    await page.getByLabel("Remove one at a time").selectOption("node");
    await expect(first).toHaveCount(0);
    await button("Compare removals").click();
    await expect(first).toContainText("2 of 8 removals");
    await expect(first.locator("tr[data-selected=true]")).toContainText("4/7");
    await expect(first.locator("svg path")).toHaveCount(1);
    await page.reload();
    await button("Experiments").click();
    await button("Saved networks").click();
    await study
      .locator("summary")
      .filter({ hasText: "Open and verify a study" })
      .click();
    const upload = (json: string) =>
      study.getByLabel("Study JSON file").setInputFiles({
        name: "study.json",
        mimeType: "application/json",
        buffer: Buffer.from(json),
      });
    await upload(raw);
    await expect(study.getByRole("status")).toContainText("Study verified");
    await expect(study).toContainText(data.note);
    await page.setViewportSize({ width: 390, height: 844 });
    await first.scrollIntoViewIfNeeded();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(390);
    await page.screenshot({
      path: info.outputPath("mobile.png"),
      fullPage: true,
    });
    data.snapshots[0].report.cases[0].metrics.largest = 0;
    await upload(JSON.stringify(data));
    await expect(study.getByRole("alert")).toContainText(
      "individual removal results do not match",
    );
    await expect(first).toHaveCount(0);
    expect(await (await request.get(path)).json()).toEqual(await update.json());
  } finally {
    await request.delete(path, { params: { expected_revision: 2 } });
  }
});

test("test a one-link prediction, then keep the proposed edit in a separate project", async ({
  page,
  request,
}) => {
  const graph = { ...exampleGraph(), name: "Repair exercise" };
  const created = await request.post("/api/graphs", { data: graph });
  const original = await created.json();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await button("Repair exercise Rev 1").click();
  await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();
  await button("Experiments").click();
  await button("Saved networks").click();
  await button("Compare removals").click();
  await page.getByText("One-link challenge", { exact: true }).click();
  const panel = page.locator(".link-challenge");
  await panel
    .getByLabel("New connection")
    .selectOption({ label: "Ash (ash) – Pine (pine)" });
  await panel.getByLabel("Predict how many bridges will remain").fill("0");
  await button("Check prediction").click();
  await expect(panel.getByRole("status")).toContainText(
    "Bridges before 1 · Predicted 0 · After 0",
  );
  await expect(panel.getByRole("row")).toHaveCount(18);
  await expect(button("Open proposed graph as a draft")).toBeDisabled();
  await panel
    .getByLabel("What risk remains")
    .fill("Both crossings could fail.");
  await button("Open proposed graph as a draft").click();
  await expect(
    page.getByRole("heading", { name: "One extra link · Repair exercise" }),
  ).toBeVisible();
  const response = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      new URL(r.url()).pathname === "/api/graphs",
  );
  await button("Save graph").click();
  const branch = await (await response).json();
  expect(branch.id).not.toBe(original.id);
  expect(branch.graph.edges).toHaveLength(12);
  expect(branch.graph.attributes.scenario_rationale).toContain(
    "Both crossings could fail.",
  );
  expect(branch.graph.attributes.scenario_parent_project_id).toBe(original.id);
  expect(
    await (await request.get("/api/graphs/" + original.id)).json(),
  ).toEqual(original);
  for (const id of [branch.id, original.id])
    await request.delete("/api/graphs/" + id, {
      params: { expected_revision: 1 },
    });
});

test("keep node matches explicit across independent projects and cancel stale work", async ({
  page,
  request,
}) => {
  const add = async (name: string, ids: string[]) => {
    const result = await request.post("/api/graphs", {
      data: {
        name,
        nodes: ids.map((id) => ({ id })),
        edges: ids
          .slice(1)
          .map((id, i) => ({ id: "e" + i, source: ids[i], target: id })),
      },
    });
    expect(result.ok()).toBe(true);
    return (await result.json()).id as string;
  };
  const first = await add("Three stops", ["a", "b", "c"]);
  const second = await add("Four stops", ["x", "a", "b", "c"]);
  try {
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await page.goto("/");
    await button("Three stops Rev 1").click();
    await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();
    await button("Experiments").click();
    await button("Saved networks").click();
    await page.getByLabel("Compare another revision or graph").check();
    await page.getByLabel("Comparison graph").selectOption(second);
    await page.getByLabel("Remove one at a time").selectOption("node");
    let resume!: () => void;
    const paused = new Promise<void>((resolve) => {
      resume = resolve;
    });
    const route = "**/api/experiments/failures/evaluate";
    await page.route(
      route,
      async (request) => {
        await paused;
        await request.continue();
      },
      { times: 1 },
    );
    await button("Compare removals").click();
    await button("Cancel comparison").click();
    resume();
    await expect(page.locator(".failure-case")).toHaveCount(0);
    await button("Compare removals").click();
    const panel = page.locator(".topology-comparison");
    await expect(panel).toContainText("Change 16.67 percentage points");
    await panel.locator("summary").click();
    await expect(panel.getByRole("table")).toHaveCount(0);
    await panel.getByLabel("First network node").selectOption("b");
    await panel.getByLabel("Second network node").selectOption("x");
    await button("Match pair").click();
    const table = panel.getByRole("table");
    await expect(table).toContainText("b ↔ x");
    await expect(table).toContainText("41.67");
    await expect(
      panel.getByLabel("First network node").locator("option[value=b]"),
    ).toHaveCount(0);
    const pending = page.waitForEvent("download");
    await button("Download node matches").click();
    const mapping = JSON.parse(
      await readFile(await (await pending).path(), "utf8"),
    );
    expect(mapping.pairs).toEqual([{ first: "b", second: "x" }]);
    expect(mapping.study_sha256).toMatch(/^[a-f0-9]{64}$/);
    await button("Unmatch").click();
    await expect(table).toHaveCount(0);
  } finally {
    for (const id of [first, second])
      await request.delete("/api/graphs/" + id, {
        params: { expected_revision: 1 },
      });
  }
});
