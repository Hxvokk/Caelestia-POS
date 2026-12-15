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

/** Recognizes common uses or explicit descriptions without treating every message as a use. */
export function hasInitialLaptopUse(text: string): boolean {
  const value = normalize(text);
  return /\b(oficina|programacion|programar|videojuegos?|gaming|jugar|diseno|editar|edicion|renderizado|estudiar|estudios|clases|universidad|escuela|trabajo|trabajar|autocad|photoshop|blender|excel|word|videollamadas|navegar)\b/.test(value)
    || /\b(?:laptop|portatil|computadora|equipo)\b.{0,40}\bpara\s+\p{L}{3,}/u.test(value);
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

/** "$40,000": dollar sign first, comma separators from four digits up, cents only when they exist. */
export function formatAdvisorPrice(amount: number): string {
  const cents = Math.round(amount * 100);
  const whole = Math.floor(Math.abs(cents) / 100);
  const fraction = Math.abs(cents) % 100;
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${cents < 0 ? "-" : ""}$${grouped}${fraction === 0 ? "" : `.${String(fraction).padStart(2, "0")}`}`;
}

function parseAmount(raw: string): number | null {
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw)) return Number(raw.replace(/,/g, ""));
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(raw)) return Number(raw.replace(/\./g, "").replace(",", "."));
  if (/^\d+(\.\d+)?$/.test(raw)) return Number(raw);
  if (/^\d+,\d{1,2}$/.test(raw)) return Number(raw.replace(",", "."));
  return null;
}

/**
 * Rewrites money in assistant text as "$40,000". Only amounts with a "$", or followed by "pesos"/"MXN",
 * are touched, so specs (RTX 4050, 1000 GB), model codes and years stay as they are.
 */
export function normalizePricesInText(text: string): string {
  const money = (raw: string, thousands: boolean): string | null => {
    const value = parseAmount(raw);
    return value === null ? null : formatAdvisorPrice(thousands ? value * 1000 : value);
  };
  return text
    .replace(/\$\s*(\d[\d.,]*\d|\d)(\s*mil\b)?/gi, (all, raw: string, mil?: string) => money(raw, Boolean(mil)) ?? all)
    .replace(
      /(^|[^\w$.,])(\d[\d.,]*\d|\d)(\s*mil)?\s+(?:pesos|mxn)\b/gi,
      (all, prefix: string, raw: string, mil?: string) => {
        const formatted = money(raw, Boolean(mil));
        return formatted === null ? all : `${prefix}${formatted}`;
      },
    );
}

export type AnswerLine = { bullet: boolean; label: string | null; body: string };

/** Splits one answer line into an optional bullet, an optional short "Label:" to show in bold, and the rest. */
export function splitAnswerLine(line: string): AnswerLine {
  const bullet = line.startsWith("• ");
  const content = bullet ? line.slice(2) : line;
  const match = content.match(/^([\p{L}][\p{L} ]{1,26}:)(\s.*)?$/u);
  if (!match) return { bullet, label: null, body: content };
  return { bullet, label: match[1], body: match[2] ?? "" };
}
