/** Suggested maximums in MXN; never offer more than the current inventory cap. */
export function budgetChoices(cap: number): number[] {
  const step = Math.min(10000, Math.max(1000, Math.floor(cap / 5000) * 1000));
  return [...new Set([1, 2, 3, 4, 5].map(i => Math.min(cap, i * step)))].filter(n => n >= 1000);
}
