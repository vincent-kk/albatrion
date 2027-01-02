import { FieldNodeEventType } from '../constants/FieldNodeEventType';
import type { FieldNodeRecord } from '../types/record';
import { readControlledPropertyBits } from './readControlledPropertyBits';

/**
 * Preserve the first computed flags before the path-keyed misfit can change.
 * @param node - Record whose published misfit is being updated or rekeyed
 * @param isMisfit - Published misfit before the update, read at the old path for a move
 */
export function captureControlledPropertyBaseline<Self>(
  node: FieldNodeRecord<Self>,
  isMisfit: boolean,
): void {
  if (
    !node.__isDeliveryInitialized__ ||
    node.isDetached ||
    node.__deliveryChanges__ & FieldNodeEventType.UpdateControlledProperties
  )
    return;
  node.__deliveryPreviousComputedBits__ = readControlledPropertyBits(
    node,
    isMisfit,
  );
  node.__deliveryChanges__ |= FieldNodeEventType.UpdateControlledProperties;
}
