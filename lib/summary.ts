/**
 * Summary input describing a token-radar board snapshot.
 * Contains board rows and the live set used to build a Summary.
 */
export interface SummaryInput { as_of: string; model_version: string; rows: { rank:number; slug:string; name:string; category:string|null; tvl_usd:number; change_7d:number|null; implied_value_usd:number; age_days:number|null; growth_multiplier:number; maturity_multiplier:number }[]; live: { slug:string; name:string; tvl_usd:number; mcap_usd:number|null }[] }

/**
 * Aggregated bucket for one category value.
 * Counts rows and sums TVL and implied value for that category.
 */
export interface CategoryBucket { category: string; count: number; tvl_usd: number; implied_usd: number }

/**
 * Aggregated bucket for one age band label.
 * Counts rows in the band and sums their implied value.
 */
export interface AgeBucket { label: string; count: number; implied_usd: number }

/**
 * Full token-radar summary ready for rendering.
 * Includes top rows, breakdowns, totals, and median age.
 */
export interface Summary { as_of: string; model_version: string; board_size: number; watchlist_size: number; top: { rank:number; slug:string; name:string; implied_value_usd:number; age_days:number|null }[]; by_category: CategoryBucket[]; by_age: AgeBucket[]; live_count: number; total_implied_usd: number; mean_implied_usd: number; median_age_days: number|null }

/**
 * Build a Summary from a board snapshot.
 * Takes rows and live set, derives top 10, category and age buckets,
 * totals, mean, and lower-median age, and returns a Summary object.
 * @param input - board snapshot with rows and live set
 * @param watchlist_size - size of the watchlist to report alongside board
 * @returns aggregated summary for rendering
 */
export function summarise(input: SummaryInput, watchlist_size: number): Summary {
  const top = input.rows.slice(0, 10).map((r) => ({ rank: r.rank, slug: r.slug, name: r.name, implied_value_usd: r.implied_value_usd, age_days: r.age_days }));
  const catMap = new Map<string, CategoryBucket>();
  for (const r of input.rows) {
    const category = r.category ?? 'Unknown';
    const existing = catMap.get(category);
    if (existing) {
      existing.count += 1;
      existing.tvl_usd += r.tvl_usd;
      existing.implied_usd += r.implied_value_usd;
    } else {
      catMap.set(category, { category, count: 1, tvl_usd: r.tvl_usd, implied_usd: r.implied_value_usd });
    }
  }
  const by_category = [...catMap.values()].sort((a, b) => b.implied_usd - a.implied_usd || a.category.localeCompare(b.category));
  const labels = ['<30d', '30-90d', '91-365d', '366-1095d', '>1095d', 'unknown'];
  const ageMap = new Map<string, AgeBucket>(labels.map((label) => [label, { label, count: 0, implied_usd: 0 }]));
  for (const r of input.rows) {
    let label: string;
    if (r.age_days === null || r.age_days === undefined || !Number.isFinite(r.age_days)) label = 'unknown';
    else if (r.age_days < 30) label = '<30d';
    else if (r.age_days <= 90) label = '30-90d';
    else if (r.age_days <= 365) label = '91-365d';
    else if (r.age_days <= 1095) label = '366-1095d';
    else label = '>1095d';
    const bucket = ageMap.get(label) as AgeBucket;
    bucket.count += 1;
    bucket.implied_usd += r.implied_value_usd;
  }
  const by_age = labels.map((label) => ageMap.get(label) as AgeBucket);
  const total_implied_usd = input.rows.reduce((sum, r) => sum + r.implied_value_usd, 0);
  const mean_implied_usd = input.rows.length ? Math.round(total_implied_usd / input.rows.length) : 0;
  const ages = input.rows.map((r) => r.age_days).filter((v): v is number => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b);
  const median_age_days = ages.length ? ages[Math.floor((ages.length - 1) / 2)] : null;
  return { as_of: input.as_of, model_version: input.model_version, board_size: input.rows.length, watchlist_size, top, by_category, by_age, live_count: input.live.length, total_implied_usd, mean_implied_usd, median_age_days };
}

/**
 * Render a Summary as Markdown.
 * Produces heading, as-of line, top-10 table, category table,
 * age table, live count, and mean implied value.
 * @param s - summary to render
 * @returns markdown string
 */
export function renderMarkdown(s: Summary): string {
  const lines: string[] = [];
  lines.push('# Token radar summary');
  lines.push('');
  lines.push(`as of ${s.as_of} (model ${s.model_version})`);
  lines.push('');
  lines.push('## Top 10');
  lines.push('');
  lines.push('| rank | name | implied | age |');
  lines.push('|---|---|---|---|');
  for (const t of s.top) lines.push(`| ${t.rank} | ${t.name} | ${t.implied_value_usd} | ${t.age_days ?? ''} |`);
  lines.push('');
  lines.push('## By category');
  lines.push('');
  lines.push('| category | count | tvl | implied |');
  lines.push('|---|---|---|---|');
  for (const b of s.by_category) lines.push(`| ${b.category} | ${b.count} | ${b.tvl_usd} | ${b.implied_usd} |`);
  lines.push('');
  lines.push('## By age');
  lines.push('');
  lines.push('| age | count | implied |');
  lines.push('|---|---|---|');
  for (const b of s.by_age) lines.push(`| ${b.label} | ${b.count} | ${b.implied_usd} |`);
  lines.push('');
  lines.push(`live set: ${s.live_count}`);
  lines.push(`mean implied: ${s.mean_implied_usd}`);
  return lines.join('\n');
}

/**
 * Render a Summary as plain text for logging.
 * Produces header lines, top rows, category lines, and live/mean line.
 * @param s - summary to render
 * @returns multi-line plain text string
 */
export function renderPlainText(s: Summary): string {
  const lines: string[] = [];
  lines.push(`token radar ${s.as_of} model=${s.model_version}`);
  lines.push(`board=${s.board_size} watchlist=${s.watchlist_size}`);
  lines.push('top:');
  for (const t of s.top) lines.push(`  ${t.rank}. ${t.name} ${t.implied_value_usd} (age ${t.age_days ?? '?'})`);
  lines.push('categories:');
  for (const b of s.by_category) lines.push(`  ${b.category}: ${b.count} ${b.implied_usd}`);
  lines.push(`live: ${s.live_count} mean: ${s.mean_implied_usd}`);
  return lines.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}` || import.meta.url.endsWith('/lib/summary.ts')) {
  const sample: SummaryInput = { as_of: '2026-11-30', model_version: 'v1', rows: [{ rank: 1, slug: 'alpha', name: 'Alpha', category: 'DeFi', tvl_usd: 1000, change_7d: 10, implied_value_usd: 300, age_days: 10, growth_multiplier: 1.5, maturity_multiplier: 1 }, { rank: 2, slug: 'beta', name: 'Beta', category: 'DeFi', tvl_usd: 2000, change_7d: null, implied_value_usd: 200, age_days: 100, growth_multiplier: 1, maturity_multiplier: 1 }, { rank: 3, slug: 'gamma', name: 'Gamma', category: null, tvl_usd: 500, change_7d: 5, implied_value_usd: 100, age_days: null, growth_multiplier: 1, maturity_multiplier: 1 }], live: [{ slug: 'alpha', name: 'Alpha', tvl_usd: 1000, mcap_usd: 5000 }] };
  console.log(renderPlainText(summarise(sample, 3)));
}
