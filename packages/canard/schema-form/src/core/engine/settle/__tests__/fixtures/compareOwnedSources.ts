import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { SettlementState } from '../../types/settlementState';

/**
 * Verify that one owner has at most one source per aligned name or array position.
 * @param state - Store and live ownership of the mounted form.
 */
export function compareOwnedSources(state: SettlementState): void {
  const owned = new Set<string>();
  for (const source of state.sources.values()) {
    const address = JSON.stringify([source.parentSlot, source.path.at(-1)]);
    if (owned.has(address))
      throw Error(
        joinPointer(source.path.map(String)) + ' has multiple sources',
      );
    owned.add(address);
  }
}
