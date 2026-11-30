import { FieldNodeEventType } from '../../../../record';
import type { FieldNodeRecord } from '../../../../record';
import { sameModelValue } from '../../../utils/readings/sameModelValue';

/**
 * Compare a record's published value and output at the two endpoints of the open delivery.
 * @param node - Record whose first reading of the delivery was captured when it first changed
 * @returns True when either reading differs between the endpoints, or the record has no first reading yet
 */
export const hasChangedEndpointValue = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): boolean =>
  !node.__isDeliveryInitialized__ ||
  (!!(node.__deliveryChanges__ & FieldNodeEventType.UpdateValue) &&
    (!sameModelValue(node.__deliveryPreviousValue__, node.__value__) ||
      !sameModelValue(
        node.__deliveryPreviousOutputValue__,
        node.__outputValue__,
      )));
