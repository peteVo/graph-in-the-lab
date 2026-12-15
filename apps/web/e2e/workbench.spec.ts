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
  await name.fill("First workbench graph");
  await name.press("Enter");
  const add = guide.getByRole("button", { name: "Add node", exact: true });
  await add.press("Enter");
  await add.press("Enter");
  await guide
    .getByRole("button", { name: "Connect", exact: true })
    .press("Enter");
  const nodes = page.getByRole("table", { name: "Nodes" });
  await nodes.getByRole("button", { name: "Node 1" }).press("Enter");
  await nodes.getByRole("button", { name: "Node 2" }).press("Enter");
  await expect(
    page.getByRole("table", { name: "Edges" }).getByRole("row"),
  ).toHaveCount(2);
  await guide
    .getByRole("button", { name: "Save graph", exact: true })
    .press("Enter");
  await expect(
    page
      .getByRole("navigation", { name: "Saved graphs" })
      .getByRole("button", { name: /First workbench graph Rev 1/ }),
  ).toBeVisible();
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
