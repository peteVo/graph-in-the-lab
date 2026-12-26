import { recentMessages } from "./editor/recentMessages";
import { selectionMessages } from "./editor/selectionMessages";
import { mergeMessages } from "./editor/mergeMessages";
import { linkedMessages } from "./editor/linkedMessages";
import { readinessMessages } from "./editor/readinessMessages";
import { nestedMessages } from "./editor/nestedMessages";
import { recoveryMessages } from "./editor/recoveryMessages";
import { challengeMessages } from "./editor/challengeMessages";
import { shareMessages } from "./editor/shareMessages";
import repeatMessages from "./editor/repeatMessages";
import { failureMessages } from "./editor/failureMessages";
import { revisionMessages } from "./editor/revisionMessages";
import resultMessages from "./editor/resultMessages";
import { traceMessages, traceText } from "./editor/traceMessages";
import { modelMessages } from "./editor/modelMessages";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import {
  messagesFor,
  LanguageProvider,
  useLanguage,
  type Catalog,
} from "./locale";
import { validationMessages } from "./validation";
import { workbenchText } from "./editor/workbenchStrings";
import { shellMessages } from "./editor/shellMessages";
import { graphMessages } from "./editor/graphMessages";
import simulationMessages from "./editor/simulationMessages";
import scienceMessages from "./editor/scienceMessages";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

test("translated templates retain every interpolation and the workbench keys", () => {
  const keys = (text: string) =>
    Array.from(text.matchAll(/\{(\w+)\}/g), (m) => m[1]).sort();
  for (const name of Object.values(workbenchText))
    expect(Object.hasOwn(shellMessages, name), name).toBe(true);
  for (const catalog of [
    shellMessages,
    modelMessages,
    recentMessages,
    linkedMessages,
    mergeMessages,
    selectionMessages,
    readinessMessages,
    nestedMessages,
    recoveryMessages,
    challengeMessages,
    shareMessages,
    repeatMessages,
    failureMessages,
    revisionMessages,
    resultMessages,
    traceMessages,
    graphMessages,
    simulationMessages,
    scienceMessages,
    validationMessages,
  ] satisfies Catalog[]) {
    for (const [source, pair] of Object.entries(catalog)) {
      expect(pair, source).toHaveLength(2);
      for (const translation of pair) {
        expect(translation.trim(), source).not.toEqual("");
        expect(keys(translation), source).toEqual(keys(source));
      }
    }
  }
});

test("only presentation changes, with safe fallback for missing keys and literal substitutions", () => {
  const catalog = { "Name {value}": ["Name {value}", "Tên {value}"] } as const;
  const { t, number } = messagesFor("vi", catalog);
  expect(t("Name {value}", { value: "$& {value} <x>" })).toBe(
    "Tên $& {value} <x>",
  );
  expect(t("constructor")).toBe("constructor");
  expect(t("New diagnostic 4.9")).toBe("New diagnostic 4.9");
  expect(t("8 nodes allow at most 28 edges.")).toBe(
    "Với 8 đỉnh, số cạnh tối đa là 28.",
  );
  expect(number(0.125, 3)).toBe("0,125");
  expect(messagesFor("de", catalog).number(-0.15, 3)).toBe("-0,150");
  expect(messagesFor("en", catalog).number(0.125, 3)).toBe("0.125");
});

function Probe() {
  const { locale, choose } = useLanguage();
  return <button onClick={() => choose("vi")}>{locale}</button>;
}
test("a stale locale falls back to English and blocked storage does not prevent changes", () => {
  localStorage.setItem("graph-in-the-lab.language", "xx");
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw Error("blocked");
  });
  render(
    <LanguageProvider>
      <Probe />
    </LanguageProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "en" }));
  expect(document.documentElement.lang).toBe("vi");
  expect(screen.getByRole("button", { name: "vi" })).toBeTruthy();
});

test("trace explanations keep punctuated graph IDs and unexpected details intact", () => {
  const { t } = messagesFor("de", traceMessages);
  expect(traceText("Path found from visit.a:1 to Y-2_.", t)).toBe(
    "Pfad von visit.a:1 nach Y-2_ gefunden.",
  );
  expect(traceText("Enqueue a. Additional detail.", t)).toBe(
    "Enqueue a. Additional detail.",
  );
});

test("precision, trailing zeros and exponents survive decimal localization", () => {
  for (const locale of ["en", "de", "vi"] as const) {
    const { number } = messagesFor(locale, {});
    const decimal = locale === "en" ? "." : ",";
    expect(number(4 / 70, 4, "significant")).toBe("0" + decimal + "05714");
    expect(number(10, 4, "significant")).toBe("10" + decimal + "00");
    expect(number(1.25e-12, 2, "exponential")).toBe("1" + decimal + "25e-12");
    expect(number(0.125, 2)).toBe("0" + decimal + "13");
    expect(number(1e-12)).toBe("1e-12");
  }
});
