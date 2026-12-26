import type { EdgeInput } from '../../../../../../../structures/contract/types/graphInput';
import type { FormReading } from '../../../../../../../structures/state/types/formReading';
import { collectSource } from '../../../../../../../structures/state/utils/readings/collectSource';
import { findLiveTwin } from '../../../../../../../structures/state/utils/selections/findLiveTwin';
import { filterStoredGuardView } from './filterStoredGuardView';

/**
 * Compose the live candidate's raw source and omit all possible derived addresses.
 * @param state - Current Solve holding candidate sources.
 * @param representative - Representative field of the guard host.
 * @param layouts - All authored candidate routes of the host.
 * @returns The filtered stored view, or absence while the host is inactive.
 */
export function readStoredGuardHost(
  state: FormReading,
  representative: number,
  layouts: readonly EdgeInput[],
): unknown {
  const host = findLiveTwin(state, representative);
  if (host < 0) return undefined;
  return filterStoredGuardView(collectSource(state, host), layouts, []);
}
