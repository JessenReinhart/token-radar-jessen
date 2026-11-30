/**
 * Farm plan input describing what to plant and when.
 * Contains slug, name, chain, holding period, and start date.
 */
export interface PlanInput { slug: string; name: string; chain: string; hold_days: number; start: string }

/**
 * Single dated step within a farm plan.
 * Day offset is relative to the plan start date.
 */
export interface PlanStep { day: number; date: string; action: string }

/**
 * Dated farm plan schedule with end date.
 * Steps are sorted by day and carry their calendar dates.
 */
export interface Plan { slug: string; name: string; chain: string; steps: PlanStep[]; end_date: string }

/**
 * Add whole days to an ISO date string in UTC.
 * Parses the leading YYYY-MM-DD portion, shifts by n days,
 * and formats the result back as YYYY-MM-DD via toISOString.
 * @param start - ISO date string to shift from
 * @param n - number of days to add
 * @returns shifted date as YYYY-MM-DD
 */
function addDays(start: string, n: number): string {
  const parts = start.slice(0, 10).split('-').map(Number);
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

/**
 * Build a dated farm plan from input.
 * Clamps hold_days to 14..180, creates opening, deposit, review,
 * periodic hold, and final claim steps, and computes end_date.
 * @param input - plan input with chain, hold period, and start date
 * @returns plan with sorted dated steps and end date
 */
export function buildPlan(input: PlanInput): Plan {
  const hold_days = Math.min(180, Math.max(14, input.hold_days));
  const steps: PlanStep[] = [];
  steps.push({ day: 0, date: addDays(input.start, 0), action: `open position on ${input.chain}` });
  steps.push({ day: 7, date: addDays(input.start, 7), action: 'small deposit' });
  steps.push({ day: 14, date: addDays(input.start, 14), action: 'review rewards page' });
  for (let day = 30; day < hold_days; day += 30) {
    steps.push({ day, date: addDays(input.start, day), action: 'hold' });
  }
  steps.push({ day: hold_days, date: addDays(input.start, hold_days), action: 'claim or roll over' });
  steps.sort((a, b) => a.day - b.day);
  return { slug: input.slug, name: input.name, chain: input.chain, steps, end_date: addDays(input.start, hold_days) };
}

/**
 * Render a farm plan as plain text lines.
 * Prints a header with name, slug, and chain, then each step
 * with its day and date, and finishes with the end date.
 * @param p - plan to render
 * @returns multi-line string representation of the plan
 */
export function renderPlan(p: Plan): string {
  const lines: string[] = [];
  lines.push(`${p.name} (${p.slug}) on ${p.chain}`);
  for (const step of p.steps) lines.push(`day ${step.day} (${step.date}): ${step.action}`);
  lines.push(`ends ${p.end_date}`);
  return lines.join('\n');
}

/**
 * Validate a farm plan and list any problems found.
 * Checks slug, name, and chain are non-empty, steps exist,
 * step days are non-negative and sorted, and end_date parses.
 * @param p - plan to validate
 * @returns list of problem strings, empty when the plan is valid
 */
export function validatePlan(p: Plan): string[] {
  const problems: string[] = [];
  if (!p.slug) problems.push('slug empty');
  if (!p.name) problems.push('name empty');
  if (!p.chain) problems.push('chain empty');
  if (!p.steps || p.steps.length === 0) problems.push('steps empty');
  if (p.steps) {
    for (const step of p.steps) {
      if (step.day < 0) problems.push(`step day <0: ${step.day}`);
    }
    for (let i = 1; i < p.steps.length; i++) {
      if (p.steps[i].day < p.steps[i - 1].day) problems.push('steps not sorted by day');
    }
  }
  if (!p.end_date || Number.isNaN(Date.parse(p.end_date))) problems.push('end_date invalid');
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}` || import.meta.url.endsWith('/lib/plan.ts')) {
  const sample = buildPlan({ slug: 'alpha', name: 'Alpha', chain: 'Ethereum', hold_days: 45, start: '2026-11-30' });
  console.log(renderPlan(sample));
}
