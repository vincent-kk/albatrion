import { readSiteProbeState } from './readSiteProbeState';

/**
 * Count one evaluation of a site and decide the answer the engine receives.
 * @param id - The site id
 * @param own - The site's own answer: true when the kept result is used
 * @param isAbsent - Nothing was kept, so the own answer is false by absence
 * @returns The answer handed to the engine: true when the site is forced, otherwise `own`
 */
export function noteSiteAnswer(id: string, own: boolean, isAbsent: boolean): boolean {
  const state = readSiteProbeState();
  let count = state.sites.get(id);
  if (!count) {
    count = { calls: 0, falses: 0, inside: 0, insideFalses: 0, absent: 0, forced: 0, nextFalse: {} };
    state.sites.set(id, count);
  }
  const isForced = state.forced === 'all' || state.forced.has(id);
  count.calls++;
  if (state.depth > 0) count.inside++;
  if (own) return true;
  count.falses++;
  if (state.depth > 0) count.insideFalses++;
  if (isAbsent) count.absent++;
  if (state.pending.length && !state.pending.includes(id)) {
    for (const pending of state.pending) {
      const record = state.sites.get(pending)!.nextFalse;
      record[id] = (record[id] ?? 0) + 1;
    }
    state.pending = [];
  }
  if (!isForced) return false;
  count.forced++;
  if (state.depth > 0) state.pending.push(id);
  else count.nextFalse['outside a Solve'] = (count.nextFalse['outside a Solve'] ?? 0) + 1;
  return true;
}
