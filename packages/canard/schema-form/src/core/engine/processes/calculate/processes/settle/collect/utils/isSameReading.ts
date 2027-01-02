import type { Reading } from '../../../../structures/contract/types/calculator';

/**
 * Tell whether two readings of one lifetime hold every member but `segments` by identity (`Object.is`; the identity promise of contract `Reading`).
 * The engine keeps a member's object while its content is unchanged (the core replaces a published value only when it
 * differs by the model's equality, `commit`; `readSourcePair` keeps the held pair), so identity is the model's equality.
 * Values and presentation may change while the lifetime's declaration and address stay fixed.
 * @param left - The reading at the previous boundary.
 * @param right - The reading built at this boundary.
 */
export function isSameReading(left: Reading, right: Reading): boolean {
  return Object.is(left.value, right.value)
    && left.isVisible === right.isVisible && left.isReadOnly === right.isReadOnly && left.isDisabled === right.isDisabled && left.isRequired === right.isRequired
    && left.edge === right.edge && left.typedEdge === right.typedEdge && left.selections === right.selections && left.settings === right.settings
    && left.written === right.written && left.hasSeveralShapes === right.hasSeveralShapes && left.typedContribution === right.typedContribution && left.canTakeRows === right.canTakeRows && left.absentRows === right.absentRows
    && left.conflict === right.conflict && left.activeGatedBranches === right.activeGatedBranches && left.kinds === right.kinds && left.namedKinds === right.namedKinds && left.placeTypes === right.placeTypes
    && left.hasTypeConflict === right.hasTypeConflict && left.parentRef === right.parentRef && left.strategy === right.strategy
    && left.itemCount === right.itemCount && left.isMisfit === right.isMisfit
    && left.childRefs === right.childRefs && Object.is(left.output, right.output)
    && Object.is(left.source, right.source) && left.extras === right.extras;
}
