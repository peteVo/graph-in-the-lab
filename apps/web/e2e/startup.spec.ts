import { expect, test } from "@playwright/test";

test("the built workbench connects to its loopback API", async ({
  page,
}, testInfo) => {
  const healthPromise = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/api/health",
  );
  await page.goto("/");

  const health = await healthPromise;
  expect(health.ok()).toBe(true);
  expect(await health.json()).toEqual({ status: "ok" });
  await expect(
    page.getByRole("heading", { name: "graph-in-the-lab" }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Local API connected");
  await expect(page.getByRole("button", { name: "Fit graph" })).toBeEnabled();
  const legend = page.getByRole("group", { name: "Sample node groups" });
  await expect(legend).toContainText("West");
  await expect(legend).toContainText("East");

  for (const [name, width, height] of [
    ["desktop", 1280, 720],
    ["mobile", 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(page.getByRole("status")).toBeVisible();
    const screenshot = await page.screenshot({
      path: testInfo.outputPath(`${name}.png`),
      fullPage: true,
    });
    await testInfo.attach(`startup-${name}`, {
      body: screenshot,
      contentType: "image/png",
    });
  }
});
