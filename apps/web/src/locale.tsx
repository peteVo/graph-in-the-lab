import { validationText } from "./validation";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export const languages = {
  en: "English",
  de: "Deutsch",
  vi: "Tiếng Việt",
} as const;
export type Locale = keyof typeof languages;
export type Catalog = Readonly<Record<string, readonly [string, string]>>;
const storageKey = "graph-in-the-lab.language";
const LocaleContext = createContext<{
  locale: Locale;
  choose: (locale: Locale) => void;
}>({ locale: "en", choose: () => {} });
export function useLanguage() {
  return useContext(LocaleContext);
}
function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === "de" || saved === "vi") return saved;
  } catch {
    /* Storage is optional in private windows. */
  }
  return "en";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState(initialLocale);
  const value = useMemo(
    () => ({
      locale,
      choose(next: Locale) {
        setLocale(next);
        try {
          localStorage.setItem(storageKey, next);
        } catch {
          /* Use the session preference. */
        }
      },
    }),
    [locale],
  );
  useLayoutEffect(() => {
    const root = document.documentElement;
    const previous = root.lang;
    root.lang = locale;
    return () => {
      root.lang = previous;
    };
  }, [locale]);
  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function messagesFor(locale: Locale, catalog: Catalog) {
  // Keep the precision and exponent chosen by each scientific view. Only
  // localize the decimal separator, leaving IDs and numeric inputs untouched.
  const decimal =
    new Intl.NumberFormat(locale)
      .formatToParts(1.1)
      .find((part) => part.type === "decimal")?.value ?? ".";
  function number(
    value: number,
    digits?: number,
    notation: "fixed" | "significant" | "exponential" = "fixed",
  ) {
    const rendered =
      digits === undefined
        ? String(value)
        : notation === "significant"
          ? value.toPrecision(digits)
          : notation === "exponential"
            ? value.toExponential(digits)
            : value.toFixed(digits);
    return decimal === "." ? rendered : rendered.replace(".", decimal);
  }
  function t(
    english: string,
    substitutions?: Readonly<Record<string, string | number>>,
  ): string {
    const index = locale === "de" ? 0 : 1;
    const translation =
      locale === "en"
        ? english
        : Object.hasOwn(catalog, english)
          ? catalog[english][index] || english
          : validationText(english, index);
    if (!substitutions) return translation;
    return translation.replace(/\{(\w+)\}/g, (token: string, key: string) =>
      Object.hasOwn(substitutions, key) ? String(substitutions[key]) : token,
    );
  }
  return { locale, t, number };
}

export function useMessages(catalog: Catalog) {
  const { locale } = useLanguage();
  return useMemo(() => messagesFor(locale, catalog), [locale, catalog]);
}

export type DisplayNumber = ReturnType<typeof messagesFor>["number"];
