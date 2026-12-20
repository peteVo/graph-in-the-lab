import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("download portable results, executable files, and publication figures from the selected analysis", async ({
  page,
}, testInfo) => {
  // The first figure on a clean Windows install builds Matplotlib's font
  // cache. This single journey also downloads seven other files.
  test.setTimeout(120000);
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Experiments").click();
  await page.getByLabel("Experiment name").fill("Reproduction test");
  await page.getByLabel("Repetitions per cell").fill("4");
  await button("Preview design").click();
  await button("Queue experiment").click();
  await expect(
    page
      .getByRole("region", { name: "Experiment designer" })
      .getByRole("status"),
  ).toContainText("24 of 24 complete", { timeout: 60000 });
  await button("Compare results").click();
  await page.getByLabel("Reference cell").selectOption("2");
  await page.getByLabel("95% interval").selectOption("1000");
  const panel = page.getByRole("region", { name: "Research export" });
  await expect(panel).toBeVisible();
  for (const kind of [
    "json",
    "csv",
    "svg",
    "png",
    "pdf",
    "py",
    "ipynb",
    "zip",
  ]) {
    await panel.getByLabel("Export format").selectOption(kind);
    const [response, file] = await Promise.all([
      page.waitForResponse((res) => res.url().endsWith(`/export/${kind}`)),
      page.waitForEvent("download"),
      button("Download").click(),
    ]);
    expect(response.status()).toBe(200);
    const name = file.suggestedFilename();
    expect(name).toMatch(new RegExp("\\." + kind + "$"));
    const path = testInfo.outputPath(name);
    await file.saveAs(path);
    const contents = await readFile(path);
    expect(contents.length).toBeGreaterThan(500);
    if (kind === "json")
      expect(JSON.parse(contents.toString())).toMatchObject({
        report: { options: { reference: 2, resamples: 1000 } },
        experiment: { plan: { design: { name: "Reproduction test" } } },
      });
    if (kind === "csv")
      expect(contents.toString().trim().split("\n")).toHaveLength(25);
    if (kind === "png")
      await testInfo.attach("figure", { path, contentType: "image/png" });
    if (kind === "zip") expect(contents.subarray(0, 2).toString()).toBe("PK");
  }
});
