const FIRST_YEAR = 2022;

/** Completed seasons before the one being shown, oldest first. */
export function historyYears(shown: number): string[] {
  return Array.from({ length: shown - FIRST_YEAR }, (_, index) => String(FIRST_YEAR + index));
}
