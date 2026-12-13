import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { captureFieldNodeChange } from '../../../../../record';
import type { FieldNodeRecord, Publication } from '../../../../../record';
import { publishRecordChildren } from '../../record/publishRecordChildren';

/**
 * Publish an absent root lifetime on the public form handle.
 * @param root - The form root that remains addressable for context changes and loads.
 * @param delivery - Publication receiving changes to the root's readable fields.
 */
export function publishInactiveRoot<Self extends FieldNodeRecord<Self>>(root: Self, delivery: Publication<Self>): void {
  root.isActive = captureFieldNodeChange(root, 'isActive', false);
  root.__value__ = captureFieldNodeChange(root, '__value__', undefined);
  root.__outputValue__ = captureFieldNodeChange(root, '__outputValue__', undefined);
  root.__inactiveValues__ = EMPTY_ARRAY;
  publishRecordChildren(root, EMPTY_ARRAY, delivery, root.behavior.strategy === 'branch');
  if (root.__deliveryChanges__) delivery.changedNodes.add(root);
}
