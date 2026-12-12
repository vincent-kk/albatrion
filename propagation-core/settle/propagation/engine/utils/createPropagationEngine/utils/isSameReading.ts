import type { Reading } from '../../../../../types/engineContract/formEngine';

/**
 * Tell whether two readings of one lifetime hold every member but `segments` by identity (`Object.is`; the identity promise of contract `Reading`).
 * The engine keeps a member's object while its content is unchanged (the core replaces a published value only when it
 * differs by the model's equality, `commit`; `readSourcePair` keeps the held pair), so identity is the model's equality.
 * @param left - The reading at the previous boundary.
 * @param right - The reading built at this boundary.
 */
export function isSameReading(left: Reading, right: Reading): boolean {
  return left.edge === right.edge && left.selections === right.selections && left.kinds === right.kinds
    && left.hasTypeConflict === right.hasTypeConflict && left.parentRef === right.parentRef && left.strategy === right.strategy
    && left.itemCount === right.itemCount && left.isVisible === right.isVisible && left.isReadOnly === right.isReadOnly
    && left.isDisabled === right.isDisabled && left.isRequired === right.isRequired && left.isMisfit === right.isMisfit
    && left.childRefs === right.childRefs && Object.is(left.value, right.value) && Object.is(left.output, right.output)
    && Object.is(left.source, right.source) && left.extras === right.extras;
}
