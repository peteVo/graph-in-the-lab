// Runs only with --smoke against a temporary library.
window.addEventListener("DOMContentLoaded", async () => {
  const wait = async (probe, label) => {
    for (let n = 0; n < 300; n++) {
      const match = probe();
      if (match) return match;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw Error(label);
  };
  const button = async (name) => {
    const target = await wait(
      () =>
        [...document.querySelectorAll("button")].find(
          (item) => item.textContent.trim() === name && !item.disabled,
        ),
      name,
    );
    target.click();
  };
  try {
    await button("New graph");
    await button("Add node");
    await button("Save graph");
    const entry = await wait(
      () => document.querySelector("nav .library-graph:not(:disabled)"),
      "save",
    );
    await button("New graph");
    await wait(() => !entry.hasAttribute("aria-current"), "clear");
    entry.click();
    await wait(
      () => document.body.textContent.includes("Revision 1"),
      "reopen",
    );
    await button("Data table");
    await wait(() => document.querySelector(".table-select"), "node");
    await button("Explore");
    await button("Apply layout");
    await wait(
      () => document.body.textContent.includes("Unsaved edits"),
      "layout",
    );
    if (window.gitlProfileLayouts) {
      await window.gitlProfileLayouts();
    }
    document.title = "GITL_SMOKE_PASSED";
  } catch (error) {
    document.title = "GITL_SMOKE_FAILED " + String(error);
  }
});
