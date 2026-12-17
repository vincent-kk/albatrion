import type { EdgeInput } from '../../../../../../structures/contract/types/formInput';
import type { Form } from '../../../../../../structures/state/types/form';
import { collectSource } from '../../../../../../structures/state/utils/readings/collectSource';
import { findLiveTwin } from '../../../../../../structures/state/utils/selections/findLiveTwin';
import { filterStoredGuardView } from './filterStoredGuardView';

/**
 * Compose the live candidate's raw source and omit all possible derived addresses (MODEL 156–160).
 * @param form - Current Solve holding candidate sources.
 * @param representative - Representative field of the guard host.
 * @param layouts - All authored candidate routes of the host.
 * @returns The filtered stored view, or absence while the host is inactive.
 */
export function readStoredGuardHost(form: Form, representative: number, layouts: readonly EdgeInput[]): unknown {
  const host = findLiveTwin(form, representative);
  if (host < 0) return undefined;
  return filterStoredGuardView(collectSource(form, host), layouts, []);
}
