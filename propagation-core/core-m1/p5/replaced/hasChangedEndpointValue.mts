import { FieldNodeEventType } from '../../../../record';
import type { FieldNodeRecord } from '../../../../record';
import { sameIdentity } from '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1/p5/replaced/sameIdentity.mts';

/**
 * Compare the published value that an input receives at the two endpoints of the open delivery.
 * @param node - Previously published record whose first reading is captured when it changes
 * @returns True when the same record's published value differs between the endpoints
 */
export const hasChangedEndpointValue = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): boolean =>
  !!(node.__deliveryChanges__ & FieldNodeEventType.UpdateValue) &&
  !sameIdentity(node.__deliveryPreviousValue__, node.__value__);
