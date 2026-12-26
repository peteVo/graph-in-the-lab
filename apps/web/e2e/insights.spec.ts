import { expect, test } from "@playwright/test";

test("explains endpoint units, run accounting and matched repeat differences", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Experiments").click();
  await page.getByLabel("Experiment name").fill("Matched insights");
  await page.getByLabel("Seed strategy").selectOption("paired");
  await page.getByLabel("Repetitions per cell").fill("2");
  await page.getByRole("checkbox", { name: "Erdős–Rényi" }).uncheck();
  await page.getByRole("checkbox", { name: "Watts–Strogatz" }).uncheck();
  await button("Preview design").click();
  await button("Queue experiment").click();
  await expect(
    page
      .getByRole("region", { name: "Experiment designer" })
      .getByRole("status"),
  ).toContainText("complete", { timeout: 60000 });
  await button("Compare results").click();

  const panel = page.getByRole("region", { name: "Comparative report" });
  await expect(panel).toContainText("fraction from 0 to 1");
  await expect(panel).toContainText(
    "largest connected component after removals, divided by the original node count",
  );
  await expect(panel).toContainText(
    /There are \d+ completed repetitions from \d+ planned runs/,
  );
  await expect(panel).toContainText(/\d+ of \d+ runs have endpoints/);
  const detail = panel.locator(".matched-differences summary").first();
  await detail.click();
  await expect(
    panel
      .getByRole("table", { name: "Matched repetition differences" })
      .first()
      .getByRole("row"),
  ).toHaveCount(3);
});
