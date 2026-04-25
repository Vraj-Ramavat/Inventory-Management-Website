import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Clears Radix UI (and similar) scroll lock / pointer-events from document.body.
 * Call after closing a dialog before navigation, or when the page is left unclickable after a dialog closes.
 * See: https://github.com/radix-ui/primitives/issues/3797
 */
export function clearBodyScrollLock(): void {
  if (typeof document === "undefined") return
  document.body.style.overflow = ""
  document.body.style.pointerEvents = ""
  document.body.removeAttribute("data-scroll-locked")
}

const APP_TIMEZONE = process.env.NEXT_PUBLIC_APP_TIMEZONE || "Asia/Kolkata"
const APP_LOCALE = "en-IN"

/**
 * Format a date-like value in the configured app timezone (defaults to Asia/Kolkata).
 */
export function formatDateTimeInAppTimezone(
  value: Date | string | number,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ""

  return date.toLocaleString(APP_LOCALE, {
    timeZone: APP_TIMEZONE,
    ...options,
  })
}
