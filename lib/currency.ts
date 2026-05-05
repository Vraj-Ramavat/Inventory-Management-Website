export function formatCurrency(
  value: number | null | undefined,
  opts?: { locale?: string; currency?: string; maximumFractionDigits?: number }
): string {
  const locale = opts?.locale ?? "en-IN";
  const currency = opts?.currency ?? "INR";
  const maximumFractionDigits = opts?.maximumFractionDigits ?? 2;
  const v = Number(value ?? 0);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits,
  }).format(v);
}

export const CURRENCY_SYMBOL = "₹";
