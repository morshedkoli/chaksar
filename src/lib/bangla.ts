const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

/**
 * Render digits in Bengali numerals for display.
 *
 * Display only — form inputs, sorting and comparisons stay on Latin digits so
 * `Number()` and `localeCompare` keep working on the stored values.
 */
export function bn(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[0-9]/g, (digit) => BANGLA_DIGITS[Number(digit)]);
}
