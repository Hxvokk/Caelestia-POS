export type SortOrder = "none" | "asc" | "desc";
export type Option = { value: string; label: string };

/** "$10,000": dollar sign first and commas from four digits up (list values are always whole pesos). */
function formatPesos(value: number): string {
  return `$${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

const DEFAULT_PRICES = [5000, 100000];
const MAX_OPTIONS = 60;

/** Rounded price steps ("$10,000") that cover the catalog's range, so the lists never offer a price no model has. */
export function priceOptions(prices: number[]): Option[] {
  const valid = prices.filter((price) => Number.isFinite(price) && price > 0);
  const [lowest, highest] = valid.length > 0 ? [Math.min(...valid), Math.max(...valid)] : DEFAULT_PRICES;
  let step = highest - lowest > 150000 ? 10000 : 5000;
  while ((Math.ceil(highest / step) * step - Math.floor(lowest / step) * step) / step + 1 > MAX_OPTIONS) step *= 2;
  const options: Option[] = [];
  for (let value = Math.max(Math.floor(lowest / step) * step, step); value <= Math.ceil(highest / step) * step; value += step) {
    options.push({ value: String(value), label: formatPesos(value) });
  }
  return options;
}

/** "16 GB o más" for each memory size that exists in the inventory (RAM or unified memory). */
export function memoryOptions(sizes: (number | null | undefined)[]): Option[] {
  const unique = [...new Set(sizes.filter((size): size is number => typeof size === "number" && size > 0))].sort((a, b) => a - b);
  return unique.map((size) => ({ value: String(size), label: `${size} GB o más` }));
}

export function sortByPrice<T extends { price: number }>(models: T[], order: SortOrder): T[] {
  if (order === "none") return [...models];
  const sign = order === "asc" ? 1 : -1;
  return [...models].sort((a, b) => sign * (a.price - b.price));
}

/** First tap sorts ascending; afterwards it only toggles, like the sales history button. */
export function nextSortOrder(order: SortOrder): SortOrder {
  return order === "asc" ? "desc" : "asc";
}
