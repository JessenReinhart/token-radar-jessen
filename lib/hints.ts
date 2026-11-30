/**
 * Per-category guidance strings for generated board entries.
 *
 * Derives risk level, checklist lines, and chain notes from category and
 * chain names only. Used to render caution notes for each protocol.
 *
 * @module lib/hints
 */

/**
 * Input for hint generation.
 *
 * @property slug - Protocol slug.
 * @property category - Protocol category, or null if unknown.
 * @property chains - Chain names the protocol runs on.
 * @property tvl_usd - Total value locked in USD.
 * @property age_days - Age in days, or null if unknown.
 */
export interface HintInput {
  slug: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  age_days: number | null;
}

/**
 * Generated guidance for one protocol.
 *
 * @property slug - Protocol slug.
 * @property risk - Risk level derived from TVL size.
 * @property checks - Ordered checklist strings.
 * @property chain_note - Human-readable chain summary.
 */
export interface Hint {
  slug: string;
  risk: 'low' | 'medium' | 'high';
  checks: string[];
  chain_note: string;
}

/**
 * Build a hint for one protocol from its input fields.
 *
 * Risk is low at or above 100m TVL, medium at or above 10m, else high.
 * Checks always include docs and contract-address lines plus a
 * category-specific line where known; unknowns get a generic line.
 * Chain note summarizes zero, one, or many chains.
 *
 * @param input - The protocol hint input.
 * @returns The generated hint.
 */
export function hintFor(input: HintInput): Hint {
  const risk: Hint['risk'] =
    input.tvl_usd >= 100_000_000 ? 'low' : input.tvl_usd >= 10_000_000 ? 'medium' : 'high';

  const checks: string[] = [
    'read the protocol docs',
    'confirm the contract address from the protocol site',
  ];

  const categoryChecks: Record<string, string> = {
    Lending: 'check borrow rates and liquidation thresholds',
    DEX: 'check liquidity depth and slippage for the pair',
    Yield: 'check the source of yield and reward sustainability',
    Bridge: 'check bridge validator set and exit liquidity',
    CDP: 'check collateral ratio and liquidation penalties',
    'Liquid Staking': 'check peg risk and unstaking queue',
    Restaking: 'check slashing conditions and operator exposure',
    'Risk Curators': 'check curator track record and risk parameters',
  };

  if (input.category !== null && input.category in categoryChecks) {
    checks.push(categoryChecks[input.category]);
  } else if (input.category === 'Unknown') {
    checks.push('no category-specific checklist; read the docs first');
  } else {
    checks.push('no category-specific checklist; read the docs first');
  }

  let chain_note: string;
  if (input.chains.length === 0) {
    chain_note = 'the snapshot records no chain: find it in the docs';
  } else if (input.chains.length === 1) {
    chain_note = `runs on ${input.chains[0]}`;
  } else {
    const allButLast = input.chains.slice(0, -1).join(', ');
    const last = input.chains[input.chains.length - 1];
    chain_note = `runs on ${allButLast} and ${last}`;
  }

  return { slug: input.slug, risk, checks, chain_note };
}

/**
 * Render hints as text blocks.
 *
 * Each hint renders as a '<slug> [<risk>]' header, indented check lines,
 * and a chain line.
 *
 * @param hints - The hints to render.
 * @returns The rendered string.
 */
export function renderHints(hints: Hint[]): string {
  const blocks: string[] = [];
  for (const h of hints) {
    const lines: string[] = [`${h.slug} [${h.risk}]`];
    for (const c of h.checks) lines.push(`  - ${c}`);
    lines.push(`  chain: ${h.chain_note}`);
    blocks.push(lines.join('\n'));
  }
  return blocks.join('\n');
}

if (process.argv[1] && process.argv[1].endsWith('hints.ts')) {
  const samples: HintInput[] = [
    { slug: 'alpha', category: 'DEX', chains: ['Ethereum'], tvl_usd: 200_000_000, age_days: 400 },
    { slug: 'beta', category: null, chains: [], tvl_usd: 5_000_000, age_days: null },
  ];
  console.log(renderHints(samples.map(hintFor)));
}
