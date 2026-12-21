// Injected only for --smoke with GRAPH_IN_THE_LAB_PROFILE=1.
window.gitlProfileLayouts = async () => {
  const wait = async (probe, label, timeout = 20000) => {
    const deadline = performance.now() + timeout;
    while (performance.now() < deadline) {
      const match = probe();
      if (match) return match;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw Error(`timeout waiting for ${label}`);
  };
  const button = async (name) => {
    const target = await wait(
      () =>
        [...document.querySelectorAll("button")].find(
          (item) =>
            item.innerText.trim().replace(/\s+/g, " ") === name &&
            !item.disabled,
        ),
      `button ${name}`,
    );
    target.click();
    return target;
  };
  const canvas = () => document.querySelector('[aria-label="Graph canvas"]');
  const readyCanvas = () => canvas()?.getAttribute("aria-busy") === "false";
  const twoFrames = () =>
    new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  const measure = async (action, ready) => {
    const start = performance.now();
    let previous = start;
    let frameCount = 0;
    let maxFrameGapMs = 0;
    let active = true;
    const frame = () => {
      const now = performance.now();
      frameCount++;
      maxFrameGapMs = Math.max(maxFrameGapMs, now - previous);
      previous = now;
      if (active) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    await action();
    await wait(ready, "canvas ready");
    await twoFrames();
    active = false;
    return {
      elapsedMs: Number((performance.now() - start).toFixed(2)),
      frames: frameCount,
      maxFrameGapMs: Number(maxFrameGapMs.toFixed(2)),
    };
  };
  const applyLayout = async (apply) => {
    const completed = new Promise((resolve, reject) => {
      let sawBusy = false;
      const timeout = setTimeout(() => {
        observer.disconnect();
        reject(Error("timeout waiting for layout button completion"));
      }, 20000);
      const observer = new MutationObserver(() => {
        if (apply.disabled) sawBusy = true;
        if (sawBusy && !apply.disabled) {
          clearTimeout(timeout);
          observer.disconnect();
          resolve();
        }
      });
      observer.observe(apply, {
        attributes: true,
        attributeFilter: ["disabled"],
      });
      apply.click();
    });
    await completed;
  };
  const emit = async (record) => {
    document.title = `GITL_PROFILE_JSON:${JSON.stringify(record)}`;
    await new Promise((resolve) => setTimeout(resolve, 150));
  };
  const fixtures = [
    { rows: 15, columns: 16, method: "force_directed", seed: 42 },
    { rows: 25, columns: 40, method: "hierarchical", seed: 42 },
    { rows: 100, columns: 100, method: "hierarchical", seed: 42 },
  ];

  // Match the exact node IDs, edge order and initial coordinates from the
  // Playwright layout fixtures. Save through the local API, then load in UI.
  for (const fixture of fixtures) {
    const name = `Layout Native fixture ${fixture.rows}x${fixture.columns}`;
    const nodes = Array.from(
      { length: fixture.rows * fixture.columns },
      (_, index) => ({ id: `n${index}` }),
    );
    const edges = nodes.flatMap(({ id }, index) =>
      [index % fixture.columns ? index - 1 : -1, index - fixture.columns]
        .filter((other) => other >= 0)
        .map((other) => ({
          id: `e${index}-${other}`,
          source: nodes[other].id,
          target: id,
        })),
    );
    const positions = Object.fromEntries(
      nodes.map(({ id }, index) => [
        id,
        { x: index % fixture.columns, y: Math.floor(index / fixture.columns) },
      ]),
    );
    const saved = await fetch("/api/graphs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, nodes, edges, positions }),
    });
    if (!saved.ok) throw Error(`could not save ${name}: HTTP ${saved.status}`);
  }

  // The baseline smoke layout is dirty. Return to Canvas and undo it before
  // touching saved graphs. A harmless add/save refreshes the UI project list.
  await button("Canvas");
  await button("Undo");
  await wait(
    () => !document.body.textContent.includes("Unsaved edits"),
    "baseline layout undo",
  );
  await button("Add node");
  await button("Save graph");
  await wait(
    () => document.body.textContent.includes("Layout Native fixture 100x100"),
    "synthetic saved graph list refresh",
  );

  for (const fixture of fixtures) {
    const name = `Layout Native fixture ${fixture.rows}x${fixture.columns}`;
    const load = await measure(
      async () => {
        const nav = document.querySelector('nav[aria-label="Saved graphs"]');
        if (!nav) throw Error("saved graph navigation missing");
        const savedGraph = await wait(
          () =>
            [...nav.querySelectorAll("button.library-graph")].find(
              (item) =>
                item.querySelector("span")?.textContent === name &&
                !item.disabled,
            ),
          `saved graph ${name}`,
        );
        savedGraph.click();
      },
      () =>
        readyCanvas() &&
        [...document.querySelectorAll("h1,h2,h3")].some(
          (heading) => heading.textContent.trim() === name,
        ),
    );
    if (!document.querySelector("#graph-exploration")) await button("Explore");
    const explore = await wait(
      () => document.querySelector("#graph-exploration"),
      "layout controls",
    );
    const method = explore.querySelector("select");
    if (!method) throw Error("layout method selector missing");
    method.value = fixture.method;
    method.dispatchEvent(new Event("change", { bubbles: true }));
    if (fixture.method === "force_directed") {
      await wait(
        () => explore.querySelector('input[type="number"]')?.value === "42",
        "force layout seed",
      );
    }
    const apply = await wait(
      () =>
        [...explore.querySelectorAll("button")].find(
          (item) =>
            item.textContent.trim() === "Apply layout" && !item.disabled,
        ),
      "apply layout button",
    );
    const layouts = [];
    for (let repetition = 1; repetition <= 2; repetition++) {
      layouts.push(
        await measure(
          () => applyLayout(apply),
          () =>
            readyCanvas() &&
            !apply.disabled &&
            document.body.textContent.includes("Unsaved edits"),
        ),
      );
      await button("Undo");
      await wait(
        () =>
          readyCanvas() && !document.body.textContent.includes("Unsaved edits"),
        `layout undo ${name}`,
      );
      await twoFrames();
    }
    await emit({
      fixture: `${fixture.rows}x${fixture.columns}`,
      nodes: fixture.rows * fixture.columns,
      edges:
        fixture.rows * (fixture.columns - 1) +
        (fixture.rows - 1) * fixture.columns,
      layout: fixture.method,
      seed: fixture.method === "force_directed" ? fixture.seed : 0,
      load,
      first: layouts[0],
      repeat: layouts[1],
    });
  }
};
