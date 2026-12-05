import { isPlainValueObject } from '../../../../utils/readings/isPlainValueObject';
import { observeCompoundValue } from './observeCompoundValue';

/**
 * Share evidence between distinct observations of an unchanged resolved address.
 * @param before - Published reference from the selected predecessor
 * @param after - Current reference after all of this address's writers
 * @returns Nothing. Reference identity remains independently observable by the caller.
 */
export function shareCompoundReadPages(before: unknown, after: unknown): void {
  if (before === after || before === null || typeof before !== 'object' ||
    after === null || typeof after !== 'object' || !observeCompoundValue.has(before) ||
    !observeCompoundValue.has(after)) return;
  if (!(Array.isArray(before) ? Array.isArray(after)
    : isPlainValueObject(before) && isPlainValueObject(after))) return;
  const version = observeCompoundValue.get(before) ?? {};
  observeCompoundValue.set(before, version);
  observeCompoundValue.set(after, version);
}
