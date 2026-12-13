/**
 * Money. Amounts are stored as whole minor units ("cents"), and a group picks
 * one currency for everything on its board. Only currencies with two decimal
 * places are offered, so "times 100" is always right.
 */

export interface Currency {
  code: string;
  symbol: string;
  name: string;
  /** One-tap amounts for a chip-in, in whole units. */
  quick: [number, number, number];
}

export const CURRENCIES: Currency[] = [
  { code: "USD", symbol: "$", name: "US dollar", quick: [10, 20, 50] },
  { code: "INR", symbol: "₹", name: "Indian rupee", quick: [100, 200, 500] },
  { code: "EUR", symbol: "€", name: "Euro", quick: [10, 20, 50] },
  { code: "GBP", symbol: "£", name: "British pound", quick: [10, 20, 50] },
  { code: "AED", symbol: "AED ", name: "UAE dirham", quick: [20, 50, 100] },
  { code: "SGD", symbol: "S$", name: "Singapore dollar", quick: [10, 20, 50] },
  { code: "AUD", symbol: "A$", name: "Australian dollar", quick: [10, 20, 50] },
  { code: "CAD", symbol: "C$", name: "Canadian dollar", quick: [10, 20, 50] },
];

export const DEFAULT_CURRENCY = "USD";

export function currencyOf(code: string | undefined): Currency {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function isCurrency(code: unknown): code is string {
  return typeof code === "string" && CURRENCIES.some((c) => c.code === code);
}

/** "₹450", "$12.50". Whole amounts drop the decimals. Rupees group the Indian way. */
export function money(cents: number, code?: string): string {
  const currency = currencyOf(code);
  const whole = cents % 100 === 0;
  const digits = (cents / 100).toLocaleString(currency.code === "INR" ? "en-IN" : "en-US", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${currency.symbol}${digits}`;
}

const BY_REGION: Record<string, string> = {
  IN: "INR",
  GB: "GBP",
  AE: "AED",
  SG: "SGD",
  AU: "AUD",
  CA: "CAD",
  US: "USD",
};
const EURO = new Set(["DE", "FR", "ES", "IT", "NL", "IE", "PT", "BE", "AT", "FI", "GR"]);

/** A sensible first guess from the browser's language, e.g. "en-IN" gives rupees. */
export function guessCurrency(locale: string | undefined): string {
  const region = locale?.split("-")[1]?.toUpperCase();
  if (!region) return DEFAULT_CURRENCY;
  return BY_REGION[region] ?? (EURO.has(region) ? "EUR" : DEFAULT_CURRENCY);
}

const SIGN = /(?:₹|€|£)\s?/g;
const CODE_BEFORE = /\b(?:rs\.?|inr|aed|usd|eur|gbp)\s?(?=\d)/gi;
const WORD_AFTER = /\b(\d+(?:[.,]\d{1,2})?)\s?(?:rupees?|rs\.?|inr|euros?|pounds?|dirhams?|dollars?|bucks)\b/gi;

/** Every way people write an amount becomes "$12", which is what the planner's rules read. */
export function plainAmounts(text: string): string {
  return text
    .replace(SIGN, "$")
    .replace(CODE_BEFORE, "$")
    .replace(WORD_AFTER, (_match, amount: string) => `$${amount}`);
}

/** A UPI ID looks like name@bank. */
export const UPI_ID = /^[a-zA-Z0-9._-]{2,80}@[a-zA-Z][a-zA-Z0-9.-]{1,40}$/;

/**
 * A UPI payment request: the link a UPI app opens, and what a UPI QR code
 * holds. Nothing is paid by opening it. The app shows the details and the
 * person confirms there.
 */
export function upiLink(to: { upi: string; name: string }, cents: number, note: string): string {
  const params = new URLSearchParams({
    pa: to.upi,
    pn: to.name,
    am: (cents / 100).toFixed(2),
    cu: "INR",
    tn: note.slice(0, 60),
  });
  return `upi://pay?${params.toString()}`;
}
