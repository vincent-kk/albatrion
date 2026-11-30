import { FieldNodeEventType } from '../../../../record';
import type { FieldNodeRecord } from '../../../../record';
import { sameModelValue } from '../../../utils/readings/sameModelValue';

/**
 * Compare the published value that an input receives at the two endpoints of the open delivery.
 * @param node - Record whose first reading of the delivery was captured when it first changed
 * @returns True when the reading differs, or the record has no first reading yet
 */
export const hasChangedEndpointValue = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): boolean =>
  !node.__isDeliveryInitialized__ ||
  (!!(node.__deliveryChanges__ & FieldNodeEventType.UpdateValue) &&
    !sameModelValue(node.__deliveryPreviousValue__, node.__value__));
