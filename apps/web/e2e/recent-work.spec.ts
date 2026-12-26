import { expect, test } from "@playwright/test";
import type { GraphOutput } from "@graph-in-the-lab/contracts";

function graph(name: string): GraphOutput {
  return {
    schema_version: 1,
    name,
    settings: {
      directed: false,
      weighted: false,
      multigraph: false,
      allow_self_loops: false,
      weight_unit: null,
    },
    nodes: [
      { id: "a", label: "A", attributes: {} },
      { id: "b", label: "B", attributes: {} },
    ],
    edges: [
      { id: "ab", source: "a", target: "b", weight: null, attributes: {} },
    ],
    positions: { a: { x: 0, y: 0 }, b: { x: 1, y: 0 } },
    attributes: {},
  };
}

test("return to a saved project and resume paused experiment and simulation records", async ({
  page,
  request,
}) => {
  const first = await request.post("/api/graphs", {
    data: graph("Recent project A"),
  });
  const second = await request.post("/api/graphs", {
    data: graph("Recent project B"),
  });
  const projectA = (await first.json()) as { id: string };
  const projectB = (await second.json()) as { id: string };
  await request.get(`/api/graphs/${projectA.id}`);
  await request.get(`/api/graphs/${projectB.id}`);
  try {
    const design = {
      name: "Paused recent experiment",
      nodes: 6,
      master_seed: 9,
      repetitions: 2,
      pairing: "paired",
      families: ["er"],
      sample_size: null,
      sweep: { model: "robustness", strategies: ["random"], counts: [1] },
    };
    const preview = await request.post("/api/experiments/preview", {
      data: design,
    });
    const { plan_sha256 } = (await preview.json()) as { plan_sha256: string };
    const experiment = await request.post("/api/experiments", {
      data: { design, expected_sha256: plan_sha256, start_paused: true },
    });
    expect(experiment.status()).toBe(201);

    const simulation = await request.post("/api/simulations", {
      data: {
        start_paused: true,
        project: { id: projectA.id, revision: 1 },
        settings: {
          seed: 1,
          transitions: 20,
          mode: "step",
          process: { model: "token_walk", source: "a", tokens: 2 },
        },
      },
    });
    expect(simulation.status()).toBe(201);

    await page.goto("/");
    await page.getByRole("button", { name: "Recent project B Rev 1" }).click();
    await page.getByText("Recent work", { exact: true }).click();
    await expect(
      page.getByRole("button", { name: /Open project Recent project A/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: /Resume experiment Paused recent experiment/,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: /Resume simulation on Recent project A/,
      }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: /Open project Recent project A/ })
      .click();
    await expect(
      page.getByRole("heading", { name: "Recent project A" }),
    ).toBeVisible();
    await page
      .getByRole("button", {
        name: /Resume experiment Paused recent experiment/,
      })
      .click();
    await expect(
      page.getByRole("button", { name: "Resume batch" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: /Resume simulation on Recent project A/ })
      .click();
    await expect(
      page.getByRole("button", { name: "Resume job" }),
    ).toBeVisible();
  } finally {
    await request.delete(`/api/graphs/${projectA.id}`, {
      params: { expected_revision: 1 },
    });
    await request.delete(`/api/graphs/${projectB.id}`, {
      params: { expected_revision: 1 },
    });
  }
});
