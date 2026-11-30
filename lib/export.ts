/**
 * CSV / JSON export helpers for a board summary.
 *
 * Rows are flat, spreadsheet-friendly records. The CSV writer quotes any
 * field that contains a comma and doubles internal quotes, per RFC 4180.
 */

export interface CsvRow {
  slug: string;
  name: string;
  category: string;
  tvl_usd: number;
  change_7d: string;
  implied_value_usd: number;
  age_days: string;
  rank: number;
}

/**
 * Serialize rows to CSV text.
 *
 * Emits a header line followed by one line per row. Fields containing commas
 * are wrapped in double quotes, with internal quotes doubled.
 */
export function toCsv(rows: CsvRow[]): string {
  const header =
    "slug,name,category,tvl_usd,change_7d,implied_value_usd,age_days,rank";
  const lines = rows.map((r) => {
    const fields = [
      r.slug,
      r.name,
      r.category,
      String(r.tvl_usd),
      r.change_7d,
      String(r.implied_value_usd),
      r.age_days,
      String(r.rank),
    ];
    return fields.map(escapeField).join(",");
  });
  return [header, ...lines].join("\n") + "\n";
}

/**
 * Serialize rows to JSON text.
 *
 * Uses 2-space indentation when `pretty` is true, otherwise compact output.
 * A trailing newline is always appended.
 */
export function toJson(rows: CsvRow[], pretty: boolean): string {
  const body = JSON.stringify(rows, null, pretty ? 2 : undefined);
  return body + "\n";
}

/**
 * Parse CSV text back into rows.
 *
 * Inverse of {@link toCsv} for plain rows without embedded commas. The header
 * line is skipped. Numeric fields are parsed with `Number()`.
 */
export function parseCsv(text: string): CsvRow[] {
  const lines = text.split("\n").filter((l) => l.length > 0);
  const out: CsvRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(",");
    out.push({
      slug: parts[0],
      name: parts[1],
      category: parts[2],
      tvl_usd: Number(parts[3]),
      change_7d: parts[4],
      implied_value_usd: Number(parts[5]),
      age_days: parts[6],
      rank: Number(parts[7]),
    });
  }
  return out;
}

/**
 * Build a {@link CsvRow} from a protocol-shaped record.
 *
 * Null `category` becomes an empty string, null `change_7d` becomes an empty
 * string, and null `age_days` becomes an empty string. Numeric fields pass
 * through unchanged.
 */
export function rowFromProtocol(p: {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  change_7d: number | null;
  implied_value_usd: number;
  age_days: number | null;
  rank: number;
}): CsvRow {
  return {
    slug: p.slug,
    name: p.name,
    category: p.category ?? "",
    tvl_usd: p.tvl_usd,
    change_7d: p.change_7d === null ? "" : String(p.change_7d),
    implied_value_usd: p.implied_value_usd,
    age_days: p.age_days === null ? "" : String(p.age_days),
    rank: p.rank,
  };
}

function escapeField(value: string): string {
  if (value.includes(",")) {
    return '"' + value.replace(/"/g, '""') + '"';
  }
  return value;
}

const sample: CsvRow[] = [
  {
    slug: "alpha",
    name: "Alpha, Inc",
    category: "dex",
    tvl_usd: 1000,
    change_7d: "1.5",
    implied_value_usd: 2000,
    age_days: "30",
    rank: 1,
  },
  {
    slug: "beta",
    name: "Beta",
    category: "lending",
    tvl_usd: 500,
    change_7d: "-0.5",
    implied_value_usd: 800,
    age_days: "10",
    rank: 2,
  },
];

if (typeof require !== "undefined" && require.main === module) {
  process.stdout.write(toCsv(sample));
}