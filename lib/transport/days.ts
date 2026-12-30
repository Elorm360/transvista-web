/** Weekdays from a form, 0 (Sunday) to 6. Null means every day. */
export function cleanDays(days: unknown): number[] | null {
  const picked = [...new Set(Array.isArray(days) ? days.map(Number) : [])].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  if (!picked.length) throw new Error("Tick at least one day.");
  return picked.length === 7 ? null : picked;
}
