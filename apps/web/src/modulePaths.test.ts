import { expect, test } from "vitest";

const sources = import.meta.glob("./**/*.{ts,tsx}");

test("extensionless imports have a single target on case-insensitive file systems", () => {
  const resolved = new Map<string, string>();
  for (const path of Object.keys(sources)) {
    const key = path.replace(/\.tsx?$/, "").toLowerCase();
    expect(resolved.get(key), path).toBeUndefined();
    resolved.set(key, path);
  }
  expect(resolved.size).toBeGreaterThan(0);
});
