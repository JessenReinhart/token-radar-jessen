// Token radar model (Node 22, standard library only): score every pre-token protocol.
// base TVL x category multiple, growth, maturity, momentum, in table form.

import { statSync } from 'node:fs';

export interface SnapshotProtocol {
  slug: string; name: string; category: string | null; chains: string[];
  tvl_usd: number; change_7d: number | null; mcap_usd: number | null;
  listed_at: string | null; gecko_id: string | null; symbol: string | null;
}
export interface Snapshot {
  as_of: string; source: string; floor_usd: number;
  protocols: SnapshotProtocol[]; watchlist: string[];
}

const BASE_MULTIPLE = 0.2;
const GROWTH_WEIGHT = 0.5;
const MATURITY_FLOOR = 0.6;
const MATURITY_RANGE = 0.4;
const MATURITY_DAYS = 1095;
const UNKNOWN_AGE_DAYS = 365;
export const MODEL_VERSION = 'radar-1';
export const EARLY_ROWS = 160;
export const LIVE_ROWS = 24;

export interface BoardRow {
  rank: number; slug: string; name: string; category: string | null; chains: string[];
  tvl_usd: number; change_7d: number | null; mcap_usd: number | null;
  listed_at: string | null; gecko_id: string | null; symbol: string | null;
  token_status: 'pre-token'; age_days: number | null; implied_value_usd: number;
  model: { base_multiple: number; growth_pct: number; growth_multiplier: number;
    maturity_multiplier: number; age_days: number | null };
  farm_steps: string[];
}
export interface RadarRow {
  rank: number; slug: string; name: string; category: string | null; chains: string[];
  tvl_usd: number; change_7d: number | null; mcap_usd: number | null;
  listed_at: string | null; age_days: number | null; implied_value_usd: number;
  growth_multiplier: number; maturity_multiplier: number;
}
export interface LiveRow {
  slug: string; name: string; category: string | null; chains: string[];
  tvl_usd: number; mcap_usd: number | null; change_7d: number | null;
}
export interface Radar {
  as_of: string; source: string; floor_usd: number; model_version: string;
  model: Record<string, number>; summary: BoardSummary;
  rows: RadarRow[]; live: LiveRow[];
}
export interface BoardSummary {
  watchlist_size: number; board_size: number; early_size: number; live_size: number;
}

function parseSnapshot(text: string): Snapshot {
  const d = JSON.parse(text) as Record<string, unknown>;
  return {
    as_of: String(d.as_of ?? ''), source: String(d.source ?? ''),
    floor_usd: Number(d.floor_usd ?? 0),
    protocols: (d.protocols as SnapshotProtocol[]) ?? [],
    watchlist: (d.watchlist as string[]) ?? [],
  };
}
function ageOf(p: SnapshotProtocol, asOf: string): number | null {
  if (!p.listed_at) return null;
  const t = Date.parse(p.listed_at + 'T00:00:00Z');
  const a = Date.parse(asOf + 'T00:00:00Z');
  if (!isFinite(t) || !isFinite(a)) return null;
  return Math.max(0, Math.floor((a - t) / 86400000));
}
export function implied(p: SnapshotProtocol, asOf: string) {
  const age = ageOf(p, asOf);
  const growthPct = p.change_7d === null ? 0 : Math.max(-60, Math.min(120, p.change_7d));
  const growthMult = 1 + (growthPct / 100) * GROWTH_WEIGHT;
  const a = age ?? UNKNOWN_AGE_DAYS;
  const maturityMult = MATURITY_FLOOR + (Math.min(Math.max(a, 0), MATURITY_DAYS) / MATURITY_DAYS) * MATURITY_RANGE;
  const v = Math.max(1, Math.round(p.tvl_usd * BASE_MULTIPLE * growthMult * maturityMult));
  return { implied: v, growthPct, growthMult, maturityMult, age };
}
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
}
export function boardIssue(snapshot: Snapshot): string {
  const need = Math.min(100, snapshot.watchlist.length);
  return snapshot.watchlist.length < 1 ? 'watchlist is empty' : '';
}
function chainOf(p: SnapshotProtocol): string { return p.chains.join(', ') || 'its own chain'; }
function actionFor(p: SnapshotProtocol): string {
  return `Use ${p.name} on ${chainOf(p)}: deposit or stake, then read the docs' points or rewards page.`;
}
export function farmSteps(p: SnapshotProtocol, age: number | null): string[] {
  const hold = Math.min(180, Math.max(14, Math.round((age ?? 180) / 2)));
  return [
    'Use a fresh wallet that holds only the funds you plan to farm; keep its seed phrase offline.',
    actionFor(p),
    'Make one small action each week: a deposit, a borrow, a swap or a vote.',
    `Hold the position for at least ${hold} days so the activity counts in more than one snapshot.`,
    'Open the protocol points or rewards page and claim only from the link it publishes; never pay to claim.',
    'Write the wallet, the dates and every transaction in a farm log.',
  ];
}
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({ slug: p.slug, name: p.name, category: p.category, chains: p.chains,
      tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd, change_7d: p.change_7d }));
}
export function buildRadar(snapshot: Snapshot): Radar {
  const index = new Map(snapshot.protocols.map((p) => [p.slug, p]));
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  const eligible = snapshot.protocols.filter((p) => !chosen.has(p.slug) && isRankable(p));
  eligible.sort((a, b) => b.tvl_usd - a.tvl_usd);
  for (const p of eligible.slice(0, EARLY_ROWS)) chosen.set(p.slug, p);
  const rows: BoardRow[] = Array.from(chosen.values()).map((p) => {
    const m = implied(p, snapshot.as_of);
    return {
      rank: 0, slug: p.slug, name: p.name, category: p.category, chains: p.chains,
      tvl_usd: p.tvl_usd, change_7d: p.change_7d, mcap_usd: p.mcap_usd,
      listed_at: p.listed_at, gecko_id: p.gecko_id, symbol: p.symbol,
      token_status: 'pre-token' as const, age_days: m.age, implied_value_usd: m.implied,
      model: { base_multiple: BASE_MULTIPLE, growth_pct: m.growthPct,
        growth_multiplier: m.growthMult, maturity_multiplier: m.maturityMult, age_days: m.age },
      farm_steps: farmSteps(p, m.age),
    };
  });
  rows.sort((a, b) => b.implied_value_usd - a.implied_value_usd || b.tvl_usd - a.tvl_usd ||
    (a.slug < b.slug ? -1 : 1));
  rows.forEach((r, i) => { r.rank = i + 1; });
  const radarRows: RadarRow[] = rows.map((r) => ({
    rank: r.rank, slug: r.slug, name: r.name, category: r.category, chains: r.chains,
    tvl_usd: r.tvl_usd, change_7d: r.change_7d, mcap_usd: r.mcap_usd,
    listed_at: r.listed_at, age_days: r.age_days, implied_value_usd: r.implied_value_usd,
    growth_multiplier: r.model.growth_multiplier, maturity_multiplier: r.model.maturity_multiplier,
  }));
  const live = liveRows(snapshot);
  return {
    as_of: snapshot.as_of, source: snapshot.source, floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    model: { base_multiple: BASE_MULTIPLE, growth_weight: GROWTH_WEIGHT,
      maturity_floor: MATURITY_FLOOR, maturity_range: MATURITY_RANGE,
      maturity_days: MATURITY_DAYS, unknown_age_days: UNKNOWN_AGE_DAYS },
    summary: { watchlist_size: snapshot.watchlist.length, board_size: rows.length,
      early_size: rows.length - snapshot.watchlist.length, live_size: live.length },
    rows: radarRows, live,
  };
}
export function buildBoard(snapshot: Snapshot): BoardRow[] {
  const radar = buildRadar(snapshot);
  const index = new Map(snapshot.protocols.map((p) => [p.slug, p]));
  return radar.rows.map((r) => {
    const p = index.get(r.slug)!;
    const m = implied(p, snapshot.as_of);
    return {
      rank: r.rank, slug: r.slug, name: r.name, category: r.category, chains: r.chains,
      tvl_usd: r.tvl_usd, change_7d: r.change_7d, mcap_usd: r.mcap_usd,
      listed_at: r.listed_at, gecko_id: p.gecko_id, symbol: p.symbol,
      token_status: 'pre-token' as const, age_days: m.age, implied_value_usd: r.implied_value_usd,
      model: { base_multiple: BASE_MULTIPLE, growth_pct: m.growthPct,
        growth_multiplier: m.growthMult, maturity_multiplier: m.maturityMult, age_days: m.age },
      farm_steps: farmSteps(p, m.age),
    };
  });
}
export function dataScript(radar: Radar): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
export { parseSnapshot };
