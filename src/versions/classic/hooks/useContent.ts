import { useMemo } from "react";
import { getContent, type Content } from "../../../content";
import { useLanguage } from "../../../features/i18n";

/** Content resolved for the active language. Stable between renders of the same language. */
export function useContent(): Content {
  const { lang } = useLanguage();
  return useMemo(() => getContent(lang), [lang]);
}
