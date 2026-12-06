import type { LoadProtection, StrategyOpening } from '../../../../types/sourceState';

/**
 * Capture actual opening-scope edits without retaining an operation's mutable map.
 * @param openings - Current working opening inputs, including updated protections
 * @param prior - Selected predecessor's exact opening-scope identities
 * @returns Version-owned inputs and the slots whose opening protection changed.
 */
export function readOpeningScopeChanges(openings: ReadonlyMap<string, StrategyOpening> | undefined,
  prior: ReadonlyMap<string, LoadProtection> | undefined,
) {
  const next = new Map<string, LoadProtection>();
  const changed = new Set(prior?.keys());
  for (const [slot, { load }] of openings ?? []) {
    next.set(slot, load);
    if (prior?.get(slot) === load) changed.delete(slot);
    else changed.add(slot);
  }
  return { next, changed };
}
