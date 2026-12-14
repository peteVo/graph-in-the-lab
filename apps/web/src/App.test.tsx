import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import App from "./App";

vi.mock("./editor/GraphCanvas", () => ({ default: () => null }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("reports a successful connection to the local API", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ status: "ok" }))
    .mockImplementation(() => Promise.resolve(Response.json([])));
  vi.stubGlobal("fetch", fetch);
  render(<App />);

  const status = within(screen.getByRole("status"));
  expect(status.getByText("Checking the local API…")).toBeTruthy();
  expect(await status.findByText("Local API connected")).toBeTruthy();
  expect(fetch).toHaveBeenCalledWith(
    "/api/health",
    expect.objectContaining({ cache: "no-store" }),
  );
});

test("reports an unavailable API and lets the user retry", async () => {
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new TypeError("Connection failed"))
    .mockResolvedValueOnce(Response.json({ status: "ok" }))
    .mockImplementation(() => Promise.resolve(Response.json([])));
  vi.stubGlobal("fetch", fetch);
  render(<App />);

  const status = within(screen.getByRole("status"));
  expect(await status.findByText("Local API unavailable")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Check again" }));
  expect(await status.findByText("Local API connected")).toBeTruthy();
});
