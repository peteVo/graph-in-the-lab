import { expect, test } from "@playwright/test";

test("compare hop and distance paths, seek, and replay the recorded algorithm", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page.getByText("Examples", { exact: true }).click();
  await page.getByRole("button", { name: "Weighted routes" }).click();
  await page.getByRole("button", { name: "Algorithms", exact: true }).click();
  const panel = page.getByRole("region", { name: "Animated algorithms" });
  const target = panel.getByRole("combobox", { name: "Target node" });
  await target.selectOption("station");
  await panel.getByRole("button", { name: "Run algorithm" }).click();
  const seek = panel.getByRole("slider", { name: "Seek animation step" });
  await expect(seek).toHaveValue("0");
  await panel.getByRole("button", { name: "Next step" }).press("Enter");
  await expect(
    panel.getByText("Enqueue depot.", { exact: true }),
  ).toBeVisible();
  const details = page.getByRole("complementary", { name: "Trace details" });
  await expect(details.locator('[aria-current="step"]')).toHaveText(
    "Mark and enqueue source",
  );
  await seek.press("End");
  const result = details.getByRole("region", { name: "Result" });
  await expect(result).toContainText("Path depot → station");
  await seek.press("Home");
  await expect(result).toHaveCount(0);

  await panel
    .getByRole("combobox", { name: "Algorithm", exact: true })
    .selectOption("dijkstra");
  await target.selectOption("station");
  await panel.getByRole("button", { name: "Run algorithm" }).click();
  await panel
    .getByRole("combobox", { name: "Playback speed" })
    .selectOption("0.5");
  await panel.getByRole("button", { name: "Play", exact: true }).click();
  await panel.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(
    panel.getByRole("button", { name: "Play", exact: true }),
  ).toBeEnabled();
  await panel
    .getByRole("combobox", { name: "Playback speed" })
    .selectOption("4");
  await panel.getByRole("button", { name: "Play", exact: true }).click();
  await expect(result).toContainText("5 km");
  await expect(result).toContainText("Path depot → bridge → station");
  const image = await page.screenshot({
    path: testInfo.outputPath("algorithms-weighted-path.png"),
    fullPage: true,
  });
  await testInfo.attach("algorithms-weighted-path", {
    body: image,
    contentType: "image/png",
  });
  await panel.getByRole("button", { name: "Close algorithms" }).click();
  await expect(
    page.getByRole("button", { name: "Algorithms", exact: true }),
  ).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Add node", exact: true }),
  ).toBeEnabled();
});
