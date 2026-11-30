/**
 * Rank rows under alternate weightings.
 *
 * Each weighting scheme produces a score per row from TVL, implied value, and
 * age, then sorts descending. Ties break by slug ascending.
 */

export interface RankInput {
  slug: string;
  name: string;
  tvl_usd: number;
  implied_value_usd: number;
  change_7d: number | null;
  age_days: number | null;
  growth_multiplier: number;
  maturity_multiplier: number;
}

export interface RankedItem {
  rank: number;
  slug: string;
  name: string;
  score: number;
  weight: string;
}

export interface WeightSet {
  name: string;
  tvl: number;
  growth: number;
  maturity: number;
}

/**
 * The four supported weighting schemes.
 *
 * `base` balances all three factors; the others lean toward TVL, growth
 * (implied value), or maturity (age) respectively.
 */
export const WEIGHT_SETS: WeightSet[] = [
  { name: "base", tvl: 1, growth: 1, maturity: 1 },
  { name: "tvl-heavy", tvl: 3, growth: 0.5, maturity: 0.5 },
  { name: "growth-heavy", tvl: 0.5, growth: 3, maturity: 0.5 },
  { name: "maturity-heavy", tvl: 0.5, growth: 0.5, maturity: 3 },
];

/**
 * Rank rows under a single weighting scheme.
 *
 * Score is `tvl_usd * w.tvl + implied_value_usd * w.growth / 1000 +
 * (age_days ?? 365) * w.maturity`, rounded to 2 decimals. Sorts by score
 * descending, ties by slug ascending. Rank starts at 1.
 */
export function rankBy(rows: RankInput[], w: WeightSet): RankedItem[] {
  const scored = rows.map((r) => {
    const score =
      r.tvl_usd * w.tvl +
      (r.implied_value_usd * w.growth) / 1000 +
      (r.age_days ?? 365) * w.maturity;
    return {
      slug: r.slug,
      name: r.name,
      score: Math.round(score * 100) / 100,
    };
  });
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
  });
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.slug,
    name: s.name,
    score: s.score,
    weight: w.name,
  }));
}

/**
 * Find the best (weight, rank) pair for a slug across all weight sets.
 *
 * Returns the pair with the smallest rank, or null when the slug is absent
 * from every ranking.
 */
export function bestRank(
  rows: RankInput[],
  slug: string
): { weight: string; rank: number } | null {
  let best: { weight: string; rank: number } | null = null;
  for (const w of WEIGHT_SETS) {
    const ranked = rankBy(rows, w);
    const hit = ranked.find((r) => r.slug === slug);
    if (hit && (best === null || hit.rank < best.rank)) {
      best = { weight: hit.weight, rank: hit.rank };
    }
  }
  return best;
}

const sample: RankInput[] = [
  {
    slug: "alpha",
    name: "Alpha",
    tvl_usd: 1000,
    implied_value_usd: 2000,
    change_7d: 1.5,
    age_days: 30,
    growth_multiplier: 1,
    maturity_multiplier: 1,
  },
  {
    slug: "beta",
    name: "Beta",
    tvl_usd: 500,
    implied_value_usd: 800,
    change_7d: -0.5,
    age_days: 10,
    growth_multiplier: 1,
    maturity_multiplier: 1,
  },
];

if (typeof require !== "undefined" && require.main === module) {
  process.stdout.write(JSON.stringify(rankBy(sample, WEIGHT_SETS[0]), null, 2) + "\n");
}