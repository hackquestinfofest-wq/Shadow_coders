import { useCallback, useMemo } from "react";
import en from "../locales/en.json";
import hi from "../locales/hi.json";
import mr from "../locales/mr.json";
import kok from "../locales/kok.json";
import type { ShieldLanguage } from "../types/awareness";

type TranslationTree = Record<string, unknown>;

const LOCALE_MAP: Record<ShieldLanguage, TranslationTree> = {
  en,
  hi,
  mr,
  kok,
};

function getNestedValue(tree: TranslationTree, key: string): unknown {
  const parts = key.split(".");
  let current: unknown = tree;
  for (const part of parts) {
    if (!current || typeof current !== "object" || !(part in current)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

export function useAwarenessTranslation(language: ShieldLanguage) {
  const activeTree = LOCALE_MAP[language] || en;

  const t = useCallback(
    (key: string, fallback?: string): string => {
      const localVal = getNestedValue(activeTree, key);
      if (typeof localVal === "string") {
        return localVal;
      }
      const enVal = getNestedValue(en, key);
      if (typeof enVal === "string") {
        return enVal;
      }
      return fallback ?? key;
    },
    [activeTree]
  );

  const tList = useCallback(
    (key: string): string[] => {
      const localVal = getNestedValue(activeTree, key);
      if (Array.isArray(localVal)) {
        return localVal.map(String);
      }
      const enVal = getNestedValue(en, key);
      if (Array.isArray(enVal)) {
        return enVal.map(String);
      }
      return [];
    },
    [activeTree]
  );

  const hasEnglishFallbackContent = useMemo(
    () => language !== "en",
    [language]
  );

  return { t, tList, hasEnglishFallbackContent };
}
