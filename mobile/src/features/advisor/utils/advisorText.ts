// Pure text helpers for the advisor chat. They only read what the customer typed; nothing is sent anywhere.

export type BudgetReading = {
  /** The single budget found in the text, in pesos, or null when there is none. */
  amount: number | null;
  /** True when the text has several different amounts, so the app should ask which one is the budget. */
  ambiguous: boolean;
};

// A number followed by one of these is a spec (16 GB, 15.6 pulgadas), not money.
const SPEC_UNIT_AFTER = /^\s*(gb|tb|mb|hz|ghz|mhz|pulgadas?|pulg\b|in\b|"|”|nits|mah|wh|nucleos|núcleos|cores|hilos|rpm|px|fps|kg)/i;
const AMOUNT = /(\$\s*)?(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(mil\b|k\b|pesos?\b|mxn\b|mx\b)?/gi;
const MIN_BUDGET = 1000;

function toNumber(raw: string): number {
  if (/^\d{1,3}([.,]\d{3})+$/.test(raw)) return Number(raw.replace(/[.,]/g, ""));
  return Number(raw.replace(",", "."));
}

/** Finds the budget in a free-text message: "70,000 pesos", "$70000", "70 mil", "70k". */
export function parseBudget(text: string): BudgetReading {
  const found = new Set<number>();
  for (const match of text.matchAll(AMOUNT)) {
    const hasDollar = Boolean(match[1]);
    const word = match[3]?.toLowerCase();
    const after = text.slice((match.index ?? 0) + match[0].length);
    if (!hasDollar && !word && SPEC_UNIT_AFTER.test(after)) continue;

    let value = toNumber(match[2]);
    if (!Number.isFinite(value)) continue;
    if (word === "mil" || word === "k") value *= 1000;
    // Bare years (2024) are not budgets.
    if (!hasDollar && !word && value >= 1990 && value <= 2035) continue;
    if (value >= MIN_BUDGET) found.add(Math.round(value));
  }
  if (found.size === 1) return { amount: [...found][0], ambiguous: false };
  return { amount: null, ambiguous: found.size > 1 };
}

/** True when, besides numbers and money words, the message says something about what the laptop is for. */
export function hasUseDescription(text: string): boolean {
  const withoutMoney = text
    .replace(AMOUNT, " ")
    .replace(/\b(presupuesto|tengo|mi|es|de|pesos|mxn|aproximadamente|maximo|máximo)\b/gi, " ");
  return (withoutMoney.match(/\p{L}/gu) ?? []).length >= 8;
}

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

const BRAND_ALIASES: Record<string, string[]> = {
  apple: ["apple", "macbook", "mac"],
};

/** Brand names from the catalog that the customer mentioned (accents and case ignored). */
export function mentionedBrands(text: string, brandNames: string[]): string[] {
  const haystack = ` ${normalize(text)} `;
  return brandNames.filter((brand) => {
    const key = normalize(brand);
    return (BRAND_ALIASES[key] ?? [key]).some((alias) => new RegExp(`[^a-z0-9]${alias}[^a-z0-9]`).test(haystack));
  });
}
