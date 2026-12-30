import {
  DISABLED_BIT_SHIFT,
  MISFIT_BIT_SHIFT,
  NULLABLE_BIT_SHIFT,
  READ_ONLY_BIT_SHIFT,
  VISIBLE_BIT_SHIFT,
} from '../constants/controlledPropertyShift';
import type { FieldNodeRecord } from '../types/record';

/**
 * Pack the computed properties compared at a delivery boundary.
 * @param node - Attached record whose computed flags are read
 * @param isMisfit - Misfit of the same record at this endpoint
 * @returns The packed flags used by both capture and delivery
 */
export const readControlledPropertyBits = <Self>(
  node: FieldNodeRecord<Self>,
  isMisfit = node.runtime.misfitPaths.has(node.path),
): number =>
  +node.isActive |
  (+node.isVisible << VISIBLE_BIT_SHIFT) |
  (+node.isReadOnly << READ_ONLY_BIT_SHIFT) |
  (+node.isDisabled << DISABLED_BIT_SHIFT) |
  (+isMisfit << MISFIT_BIT_SHIFT) |
  (+node.isNullable << NULLABLE_BIT_SHIFT);
