/**
 * Board audit checks for internal consistency before publishing.
 *
 * Validates ranking order, slug uniqueness, and positive valuations.
 * Reports issues and aggregate counts for generated board rows.
 *
 * @module lib/audit
 */

/**
 * One row of a generated board.
 *
 * @property rank - Expected 1-based rank position.
 * @property slug - Unique protocol slug.
 * @property tvl_usd - Total value locked in USD.
 * @property implied_value_usd - Implied valuation in USD.
 * @property age_days - Age in days, or null if unknown.
 */
export interface AuditRow {
  rank: number;
  slug: string;
  tvl_usd: number;
  implied_value_usd: number;
  age_days: number | null;
}

/**
 * A single audit finding.
 *
 * @property code - Machine-readable issue code.
 * @property slug - Slug of the offending row.
 * @property detail - Human-readable explanation.
 */
export interface AuditIssue {
  code: string;
  slug: string;
  detail: string;
}

/**
 * Aggregate audit outcome.
 *
 * @property ok - True when no issues were found.
 * @property issues - List of findings.
 * @property counts - Aggregate counts for rows, dupes, unranked, negative, aged.
 */
export interface AuditResult {
  ok: boolean;
  issues: AuditIssue[];
  counts: {
    rows: number;
    dupes: number;
    unranked: number;
    negative: number;
    aged: number;
  };
}

/**
 * Audit board rows for internal consistency.
 *
 * Checks duplicate slugs, rank gaps, non-positive implied and TVL values,
 * and negative ages. Returns issues and aggregate counts.
 *
 * @param rows - Board rows to audit.
 * @returns The audit result with ok, issues, and counts.
 */
export function auditRows(rows: AuditRow[]): AuditResult {
  const issues: AuditIssue[] = [];
  const seen = new Set<string>();
  let dupes = 0;
  let unranked = 0;
  let negative = 0;
  let aged = 0;

  rows.forEach((row, i) => {
    if (seen.has(row.slug)) {
      dupes++;
      issues.push({ code: 'duplicate-slug', slug: row.slug, detail: `duplicate slug ${row.slug}` });
    } else {
      seen.add(row.slug);
    }

    if (row.rank !== i + 1) {
      unranked++;
      issues.push({ code: 'rank-gap', slug: row.slug, detail: `expected rank ${i + 1}, got ${row.rank}` });
    }

    if (row.implied_value_usd <= 0) {
      issues.push({ code: 'non-positive-implied', slug: row.slug, detail: `implied_value_usd ${row.implied_value_usd}` });
    }

    if (row.tvl_usd <= 0) {
      issues.push({ code: 'non-positive-tvl', slug: row.slug, detail: `tvl_usd ${row.tvl_usd}` });
    }

    if (row.age_days !== null) {
      aged++;
      if (row.age_days < 0) {
        negative++;
        issues.push({ code: 'negative-age', slug: row.slug, detail: `age_days ${row.age_days}` });
      }
    }
  });

  return {
    ok: issues.length === 0,
    issues,
    counts: { rows: rows.length, dupes, unranked, negative, aged },
  };
}

/**
 * Render audit issues as newline-joined lines.
 *
 * Returns 'no issues' when empty; otherwise one '<code> <slug>: <detail>'
 * line per issue.
 *
 * @param r - The audit result.
 * @returns The rendered issue string.
 */
export function describeIssues(r: AuditResult): string {
  if (r.issues.length === 0) return 'no issues';
  return r.issues.map((i) => `${i.code} ${i.slug}: ${i.detail}`).join('\n');
}

if (process.argv[1] && process.argv[1].endsWith('audit.ts')) {
  const sample: AuditRow[] = [
    { rank: 1, slug: 'alpha', tvl_usd: 100, implied_value_usd: 200, age_days: 30 },
    { rank: 2, slug: 'beta', tvl_usd: 50, implied_value_usd: 80, age_days: null },
  ];
  console.log(describeIssues(auditRows(sample)));
}
