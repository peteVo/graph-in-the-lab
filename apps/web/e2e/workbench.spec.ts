import { expect, test } from "@playwright/test";

function contrast(first: string, second: string) {
  function luminance(hex: string) {
    const full =
      hex.length === 4
        ? `#${[...hex.slice(1)].map((c) => c.repeat(2)).join("")}`
        : hex;
    const linear = [1, 3, 5].map((index) => {
      const channel = Number.parseInt(full.slice(index, index + 2), 16) / 255;
      return channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  }
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test("use the command palette and onboarding to save a first graph", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  const commands = page.getByRole("button", { name: "Commands", exact: true });
  await expect(
    page.getByRole("button", { name: "New graph", exact: true }),
  ).toBeEnabled();
  await commands.focus();
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  const search = palette.getByRole("combobox", { name: "Search commands" });
  await expect(search).toBeFocused();
  await search.fill("graph");
  const current = await search.getAttribute("aria-activedescendant");
  await search.press("ArrowDown");
  await expect(search).not.toHaveAttribute(
    "aria-activedescendant",
    current ?? "",
  );
  await page.keyboard.press("Escape");
  await expect(palette).toHaveCount(0);
  await expect(commands).toBeFocused();

  await page.keyboard.press("ControlOrMeta+k");
  await search.fill("workbench help");
  await search.press("Enter");
  const guide = page.getByRole("region", { name: "Workbench help" });
  await expect(guide).toBeVisible();
  await expect(
    guide.getByRole("heading", { name: "Workbench help" }),
  ).toBeFocused();
  await expect(
    guide.getByRole("button", { name: "New graph" }),
  ).toBeInViewport();
  const screenshot = await page.screenshot({
    path: testInfo.outputPath("workbench-guide.png"),
    fullPage: true,
  });
  await testInfo.attach("workbench-guide", {
    body: screenshot,
    contentType: "image/png",
  });
  await guide
    .getByRole("button", { name: "New graph", exact: true })
    .press("Enter");
  await expect(
    page.getByRole("heading", { name: "Untitled graph" }),
  ).toBeVisible();
  const name = page.getByRole("textbox", { name: "Graph name" });
  const project = `First workbench graph ${testInfo.repeatEachIndex + 1}`;
  await name.fill(project);
  await name.press("Enter");
  await page.getByRole("checkbox", { name: "Directed edges" }).check();
  const add = guide.getByRole("button", { name: "Add node", exact: true });
  await add.press("Enter");
  await add.press("Enter");
  await guide
    .getByRole("button", { name: "Connect", exact: true })
    .press("Enter");
  const nodes = page.getByRole("table", { name: "Nodes" });
  await nodes.getByRole("button", { name: "Node 1" }).press("Enter");
  const edges = page.getByRole("table", { name: "Edges" });
  await expect(edges).toHaveCount(0);
  await nodes.getByRole("button", { name: "Node 2" }).press("Enter");
  await expect(edges.getByRole("cell")).toHaveText(["Node 1", "Node 2"]);
  await guide
    .getByRole("button", { name: "Save graph", exact: true })
    .press("Enter");
  const saved = page
    .getByRole("navigation", { name: "Saved graphs" })
    .getByRole("button", { name: `${project} Rev 1`, exact: true });
  await expect(saved).toBeVisible();
  await expect(
    guide.getByRole("heading", { name: "Graph saved" }),
  ).toBeVisible();
  await expect(
    guide.getByRole("button", { name: "Open experiments" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  const designer = page.getByRole("region", { name: "Experiment designer" });
  await expect(designer).toContainText("Experiments generate new networks");
  await page.getByRole("button", { name: "Close experiments" }).press("Enter");
  await page.reload();
  await saved.press("Enter");
  await expect(page.getByRole("heading", { name: project })).toBeVisible();
  // The graph title arrives before the library refresh enables view changes.
  const table = page.getByRole("button", { name: "Data table" });
  await expect(table).toBeEnabled();
  await table.press("Enter");
  await expect(table).toHaveAttribute("aria-pressed", "true");
  await expect(edges.getByRole("cell")).toHaveText(["Node 1", "Node 2"]);
});

test("the first graph guide and long project lists stay usable on small screens", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/projects", (route) => route.fulfill({ json: [] }), {
    times: 1,
  });
  await page.goto("/");
  await page.getByRole("button", { name: "First graph guide" }).press("Enter");
  await expect(
    page.getByRole("heading", { name: "Workbench help" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Close", exact: true }).press("Enter");
  await expect(
    page.getByRole("button", { name: "Help", exact: true }),
  ).toBeFocused();
  for (let i = 1; i <= 12; i++) {
    const saved = await request.post("/api/graphs", {
      data: { name: `Mobile study ${i} – repeated network` },
    });
    expect(saved.status()).toBe(201);
  }
  await page.reload();
  const nav = page.getByRole("navigation", { name: "Saved graphs" });
  const toggle = nav.getByRole("button", { name: /Saved graphs \(/ });
  const project = nav.getByRole("button", {
    name: /Mobile study 1 – repeated network/,
  });
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 780 });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(project).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Generate", exact: true }),
    ).toBeInViewport();
    await toggle.press("Enter");
    await expect(project).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await toggle.press("Enter");
  }
  await toggle.press("Enter");
  await project.press("Enter");
  await expect(
    page.getByRole("heading", { name: /Mobile study 1 – repeated network/ }),
  ).toBeVisible();
  await expect(toggle).toBeFocused();
  await expect(project).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(project).toHaveAttribute("aria-current", "page");
  await expect(toggle).toBeHidden();
});

test("themes keep contrast, persist, and render offline examples on mobile", async ({
  page,
}, testInfo) => {
  await page.route(/https?:\/\//, async (route) => {
    const { hostname } = new URL(route.request().url());
    if (hostname === "127.0.0.1" || hostname === "localhost")
      await route.continue();
    else await route.abort();
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-theme", "dark");
  const selector = page.getByRole("combobox", { name: "Theme", exact: true });
  for (const scheme of ["light", "dark"] as const) {
    await selector.selectOption(scheme);
    await expect(root).toHaveAttribute("data-theme", scheme);
    const colors = await root.evaluate((element) => {
      const style = getComputedStyle(element);
      return Object.fromEntries(
        [
          "ink",
          "paper",
          "panel",
          "secondary",
          "accent",
          "on-accent",
          "focus",
          "control-line",
          "canvas-background",
        ].map((key) => [key, style.getPropertyValue(`--${key}`).trim()]),
      );
    });
    expect(contrast(colors.ink, colors.paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.secondary, colors.panel)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrast(colors.accent, colors["on-accent"])).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(
      contrast(colors.focus, colors["canvas-background"]),
    ).toBeGreaterThanOrEqual(3);
    expect(
      contrast(colors["control-line"], colors.panel),
    ).toBeGreaterThanOrEqual(3);
  }
  await page.reload();
  await expect(selector).toHaveValue("dark");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText("Examples", { exact: true }).click();
  await page.getByRole("button", { name: "Weighted routes" }).click();
  await expect(
    page.getByRole("heading", { name: "Weighted routes" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Fit graph" })).toBeEnabled();
  const graphSettings = page.getByRole("checkbox", { name: "Edge weights" });
  await expect(graphSettings).toBeChecked();
  await expect(
    page.getByText("Synthetic example", { exact: true }),
  ).toBeVisible();
  expect(
    await root.evaluate((element) => element.scrollWidth),
  ).toBeLessThanOrEqual(390);
  const screenshot = await page.screenshot({
    path: testInfo.outputPath("workbench-dark-mobile.png"),
    fullPage: true,
  });
  await testInfo.attach("workbench-dark-mobile", {
    body: screenshot,
    contentType: "image/png",
  });
});
