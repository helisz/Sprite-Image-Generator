import { useCallback } from "react"
import { useSpriteStore } from "@/store/useSpriteStore"
import {
  formatMessage,
  translations,
  type TranslationKey,
} from "./translations"

export function useI18n() {
  const locale = useSpriteStore((s) => s.locale)
  const setLocale = useSpriteStore((s) => s.setLocale)

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) => {
      const dict = translations[locale] ?? translations["zh-CN"]
      return formatMessage(dict[key], params)
    },
    [locale]
  )

  return { t, locale, setLocale }
}
