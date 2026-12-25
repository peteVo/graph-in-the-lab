import { readFile } from "node:fs/promises";
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type {
  CreateGraphResponse,
  ExperimentPreview,
  PreviewGeneratorResponse,
} from "@graph-in-the-lab/contracts";

const languages = [
  {
    id: "en",
    family: "Graph family",
    preview: "Preview graph",
    density: "Density 35.7%",
    error: "8 nodes allow at most 28 edges.",
    analytics: "Analyze graph",
    download: "Download analysis JSON",
  },
  {
    id: "de",
    family: "Graphfamilie",
    preview: "Graphvorschau",
    density: "Dichte 35,7%",
    error: "Bei 8 Knoten sind höchstens 28 Kanten möglich.",
    analytics: "Graph analysieren",
    download: "Analyse-JSON herunterladen",
  },
  {
    id: "vi",
    family: "Họ đồ thị",
    preview: "Xem trước đồ thị",
    density: "Mật độ 35,7%",
    error: "Với 8 đỉnh, số cạnh tối đa là 28.",
    analytics: "Phân tích đồ thị",
    download: "Tải JSON phân tích",
  },
] as const;

test("language changes preserve seeded requests, saved project data and numerical exports", async ({
  page,
  request,
}, info) => {
  test.setTimeout(90000);
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const language = page.locator("header.lab-header select").first();
  await button("Generate").click();
  const panel = page.locator("#generator-panel");
  await panel.getByLabel("Graph family").selectOption("erdos-renyi-edges");
  await panel.getByLabel("Nodes", { exact: true }).fill("8");
  await panel.getByLabel("Seed", { exact: true }).fill("172");
  const edges = panel.getByLabel("Edges", { exact: true });
  await edges.fill("49");
  await button("Preview graph").click();
  for (const copy of languages) {
    await language.selectOption(copy.id);
    await expect(panel.getByRole("alert")).toHaveText(copy.error);
  }
  await panel.locator('[name="m"]').fill("10");
  let graph: PreviewGeneratorResponse | undefined;
  for (const copy of languages) {
    await language.selectOption(copy.id);
    await expect(page.locator("html")).toHaveAttribute("lang", copy.id);
    await expect(panel.getByLabel(copy.family)).toHaveValue(
      "erdos-renyi-edges",
    );
    const pending = page.waitForResponse((r) =>
      r.url().endsWith("/api/generators/preview"),
    );
    await button(copy.preview).press("Enter");
    const response = await pending;
    expect(response.request().postDataJSON()).toEqual({
      kind: "erdos-renyi-edges",
      n: 8,
      m: 10,
      seed: 172,
    });
    expect(response.ok()).toBe(true);
    const generated: PreviewGeneratorResponse = await response.json();
    graph ??= generated;
    expect(generated).toEqual(graph);
    await expect(panel.locator("output")).toHaveText(copy.density);
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    // The page must fit immediately, then the renderer must resize its layers.
    await expect
      .poll(() =>
        page.locator("div.sigma-stage").evaluate((stage) => {
          const layers = Array.from(stage.querySelectorAll("canvas"));
          return (
            layers.length > 0 &&
            layers.every((layer) => layer.clientWidth === stage.clientWidth)
          );
        }),
      )
      .toBe(true);
    await page.screenshot({
      path: info.outputPath("generator-" + copy.id + ".png"),
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 1366, height: 900 });
  await button("Dùng đồ thị này").click();
  const pending = page.waitForResponse(
    (r) => r.url().endsWith("/api/graphs") && r.request().method() === "POST",
  );
  await button("Lưu đồ thị").click();
  const response = await pending;
  expect(response.status()).toBe(201);
  const saved: CreateGraphResponse = await response.json();
  try {
    expect(saved.graph).toEqual(graph);
    await expect(
      page.getByText("Phiên bản 1", { exact: true }).first(),
    ).toBeVisible();
    await page.reload();
    await expect(language).toHaveValue("vi");
    await page
      .getByRole("navigation")
      .getByRole("button", { name: /Erdős–Rényi.*Phiên bản 1/ })
      .first()
      .click();
    await button("Phân tích").click();
    let exported: string | undefined;
    for (const copy of languages) {
      await language.selectOption(copy.id);
      const analysis = page.waitForResponse((r) =>
        r.url().endsWith("/api/analytics/preview"),
      );
      await button(copy.analytics).click({ timeout: 8000 });
      const result = await analysis;
      expect(result.ok()).toBe(true);
      expect(result.request().postDataJSON().graph).toEqual(graph);
      const file = page.waitForEvent("download");
      await button(copy.download).click();
      const json = await readFile(await (await file).path(), "utf8");
      exported ??= json;
      expect(json).toEqual(exported);
      const parsed = JSON.parse(json);
      expect(parsed.graph).toEqual(graph);
      expect(parsed.analytics.density).toBeCloseTo(10 / 28);
      await expect(page.locator("#graph-title")).toHaveText(saved.graph.name);
    }
  } finally {
    await request.delete("/api/graphs/" + saved.id, {
      params: { expected_revision: saved.revision },
    });
  }
});

test("translated commands keep keyboard focus, edits and undo history at narrow widths", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Add node", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("de");
  await page.keyboard.press("ControlOrMeta+k");
  const search = page.getByRole("combobox", { name: "Befehle suchen" });
  await expect(search).toBeFocused();
  await search.fill("Datentabelle");
  await search.press("Enter");
  await expect(
    page.locator(".graph-tables table").first().locator("tbody tr"),
  ).toHaveCount(9);
  await page
    .getByRole("combobox", { name: "Sprache", exact: true })
    .selectOption("vi");
  await page
    .getByRole("button", { name: "Hoàn tác", exact: true })
    .press("Enter");
  await expect(
    page.locator(".graph-tables table").first().locator("tbody tr"),
  ).toHaveCount(8);
  for (const id of ["vi", "de"]) {
    await page.locator("header.lab-header select").first().selectOption(id);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual(
      [],
    );
    await page.screenshot({
      path: info.outputPath("table-" + id + ".png"),
      fullPage: true,
    });
  }
});

test("the same paired experiment keeps every run and seed across languages", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Experiments").click();
  await page.getByLabel("Experiment name").fill("Đồ thị · Überprüfung");
  await page.getByLabel("Nodes removed").fill("4");
  await page.getByLabel("Master seed").fill("17");
  await page.getByLabel("Seed strategy").selectOption("paired");
  let first: ExperimentPreview | undefined;
  for (const [locale, preview, edit, runs] of [
    ["en", "Preview design", "Edit design", "Experiment runs"],
    ["de", "Entwurf anzeigen", "Entwurf bearbeiten", "Experimentläufe"],
    ["vi", "Xem trước thiết kế", "Sửa thiết kế", "Các lượt thí nghiệm"],
  ] as const) {
    await page.locator("header.lab-header select").first().selectOption(locale);
    const response = page.waitForResponse((r) =>
      r.url().endsWith("/api/experiments/preview"),
    );
    await button(preview).click();
    const result = await response;
    expect(result.ok()).toBe(true);
    const data: ExperimentPreview = await result.json();
    expect(data.plan.design).toMatchObject({
      name: "Đồ thị · Überprüfung",
      master_seed: 17,
      pairing: "paired",
    });
    first ??= data;
    expect(data.plan_sha256).toBe(first.plan_sha256);
    expect(data.plan).toEqual(first.plan);
    await expect(
      page.getByRole("table", { name: runs }).getByRole("row"),
    ).toHaveCount(13);
    await button(edit).click();
  }
});

test("switching language during replay keeps the trace cursor and node ID", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Examples", { exact: true }).click();
  await page.getByRole("button", { name: "Weighted routes" }).click();
  await page.getByRole("button", { name: "Algorithms", exact: true }).click();
  await page.getByRole("button", { name: "Run algorithm" }).click();
  await page.getByRole("button", { name: "Next step" }).click();
  for (const [id, message, line] of [
    [
      "de",
      "depot in die Warteschlange einfügen.",
      "Startknoten markieren und in die Warteschlange einfügen",
    ],
    [
      "vi",
      "Đưa depot vào hàng đợi.",
      "Đánh dấu và đưa đỉnh nguồn vào hàng đợi",
    ],
    ["en", "Enqueue depot.", "Mark and enqueue source"],
  ] as const) {
    await page.locator("header.lab-header select").first().selectOption(id);
    await expect(page.locator(".trace-explanation")).toHaveText(message);
    await expect(
      page.locator('.trace-pseudocode [aria-current="step"]'),
    ).toHaveText(line);
  }
});

test("CSV validation changes language without translating attribute names or column headers", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Graph files", exact: true }).click();
  const files = page.locator(".graph-files");
  await files.getByRole("combobox", { name: "Format" }).selectOption("csv");
  await files.locator('[name="paste"]').fill("source,target,Score\na,b,1");
  await files.getByText("Identifiers, positions and attributes").click();
  const attributes = files.locator('[name="edge_attributes"]');
  await attributes.fill("Language=Score\nLanguage=Score");
  await files.getByRole("button", { name: "Preview import" }).click();
  const language = page.locator("header.lab-header select").first();
  await language.selectOption("vi");
  await expect(files.getByRole("alert")).toHaveText(
    "Thuộc tính “Language” được ánh xạ nhiều lần.",
  );
  await expect(attributes).toHaveValue("Language=Score\nLanguage=Score");
  await language.selectOption("en");
  await attributes.fill("");
  await files.getByLabel("Target column").fill("Language");
  await files.getByRole("button", { name: "Preview import" }).click();
  await expect(
    files.getByRole("list", { name: "File diagnostics" }),
  ).toContainText("Required edge column(s) missing: Language.");
  await language.selectOption("de");
  await expect(files.locator(".file-diagnostics")).toContainText(
    "Erforderliche Kantenspalten fehlen: Language.",
  );
});
