/**
 * Formatting helpers for compact numeric and tabular output.
 *
 * Provides currency, percentage, age, padding, table, and plural helpers.
 * Used by board rendering and audit reporting.
 *
 * @module lib/format
 */

/**
 * Format a number as compact USD currency.
 *
 * Values at or above 1e9, 1e6, or 1e3 use b/m/k suffixes with two decimals;
 * smaller values render as an integer with no decimals. Always prefixed with '$'.
 *
 * @param n - The numeric value to format.
 * @returns The compact dollar string.
 */
export function usd(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}b`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}m`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(2)}k`;
  return `$${Math.round(n)}`;
}

/**
 * Format a nullable number as a signed percentage.
 *
 * Null inputs render as 'n/a'; otherwise the value is shown with an explicit
 * sign, one decimal place, and a trailing percent sign.
 *
 * @param n - The numeric value or null.
 * @returns The percentage string.
 */
export function pct(n: number | null): string {
  if (n === null) return 'n/a';
  const sign = n >= 0 ? '+' : '-';
  return `${sign}${Math.abs(n).toFixed(1)}%`;
}

/**
 * Format a nullable age in days as a human-readable phrase.
 *
 * Null renders as 'unknown age'; one day renders singular; other values plural.
 *
 * @param n - The age in days or null.
 * @returns The age phrase.
 */
export function days(n: number | null): string {
  if (n === null) return 'unknown age';
  if (n === 1) return '1 day';
  return `${n} days`;
}

/**
 * Pad a string on the right with spaces to reach width w.
 *
 * Never truncates; strings already at or beyond w are returned unchanged.
 *
 * @param s - The string to pad.
 * @param w - The target width.
 * @returns The padded string.
 */
export function padRight(s: string, w: number): string {
  if (s.length >= w) return s;
  return s + ' '.repeat(w - s.length);
}

/**
 * Pad a string on the left with spaces to reach width w.
 *
 * Never truncates; strings already at or beyond w are returned unchanged.
 *
 * @param s - The string to pad.
 * @param w - The target width.
 * @returns The padded string.
 */
export function padLeft(s: string, w: number): string {
  if (s.length >= w) return s;
  return ' '.repeat(w - s.length) + s;
}

/**
 * Render a fixed-width table from rows of string cells.
 *
 * Column widths come from the widest cell in each column. Cells are aligned
 * per the aligns array and joined with two-space gaps. A header underline of
 * dashes is inserted after the first row.
 *
 * @param rows - Rows of cell strings.
 * @param aligns - Per-column alignment, 'l' or 'r'.
 * @returns The rendered table string.
 */
export function table(rows: string[][], aligns: ('l' | 'r')[]): string {
  if (rows.length === 0) return '';
  const colCount = rows.reduce((m, r) => Math.max(m, r.length), 0);
  const widths: number[] = Array.from({ length: colCount }, () => 0);
  for (const row of rows) {
    for (let c = 0; c < colCount; c++) {
      const cell = row[c] ?? '';
      if (cell.length > widths[c]) widths[c] = cell.length;
    }
  }
  const renderRow = (row: string[]): string =>
    widths
      .map((w, c) => {
        const cell = row[c] ?? '';
        return aligns[c] === 'r' ? padLeft(cell, w) : padRight(cell, w);
      })
      .join('  ');
  const lines: string[] = [];
  lines.push(renderRow(rows[0]));
  lines.push(widths.map((w) => '-'.repeat(w)).join('  '));
  for (let i = 1; i < rows.length; i++) lines.push(renderRow(rows[i]));
  return lines.join('\n');
}

/**
 * Return the singular or plural word based on count.
 *
 * Returns `one` when n equals 1, otherwise returns `many`.
 *
 * @param n - The count.
 * @param one - The singular word.
 * @param many - The plural word.
 * @returns The chosen word.
 */
export function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

if (process.argv[1] && process.argv[1].endsWith('format.ts')) {
  const rows = [
    ['Name', 'Value'],
    ['alpha', '12'],
    ['beta', '345'],
  ];
  console.log(table(rows, ['l', 'r']));
}
