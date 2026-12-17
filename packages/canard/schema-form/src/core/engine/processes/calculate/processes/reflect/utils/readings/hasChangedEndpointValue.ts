import { FieldNodeEventType } from '../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../structures/record';
import { sameModelValue } from '../../../../structures/contract/utils/readings/sameModelValue';

/**
 * Compare the published value that an input receives at the two endpoints of the open delivery.
 * @param node - Previously published record whose first reading is captured when it changes
 * @returns True when the same record's published value differs between the endpoints
 */
export const hasChangedEndpointValue = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): boolean =>
  !!(node.__deliveryChanges__ & FieldNodeEventType.UpdateValue) &&
  !sameModelValue(node.__deliveryPreviousValue__, node.__value__);
