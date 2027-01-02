import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import {
  NODE_STRATEGY_BRANCH,
} from '@/schema-form/constants/fieldNodeStrategies';
import {
  FIELD_RECORD_IS_ACTIVE,
} from '@/schema-form/core/engine/foundations/constants/fieldRecordProperty';

import { captureFieldNodeChange } from '../../../../../../../structures/record';
import type { FieldNodeRecord, Publication } from '../../../../../../../structures/record';
import {
  FIELD_RECORD_OUTPUT_VALUE,
  FIELD_RECORD_VALUE,
} from '../../../constants/fieldRecordProperty';
import { publishRecordChildren } from '../../record/publishRecordChildren';

/**
 * Publish on the public form handle that the form has no root yet, because its first load failed.
 * @param root - The root record that remains addressable for context changes and loads.
 * @param delivery - Publication receiving changes to the root's readable fields.
 */
export function publishInactiveRoot<Self extends FieldNodeRecord<Self>>(root: Self, delivery: Publication<Self>): void {
  root.isActive = captureFieldNodeChange(root, FIELD_RECORD_IS_ACTIVE, false);
  root.__value__ = captureFieldNodeChange(root, FIELD_RECORD_VALUE, undefined);
  root.__outputValue__ = captureFieldNodeChange(root, FIELD_RECORD_OUTPUT_VALUE, undefined);
  root.__inactiveValues__ = EMPTY_ARRAY;
  publishRecordChildren(root, EMPTY_ARRAY, delivery, root.behavior.strategy === NODE_STRATEGY_BRANCH);
  if (root.__deliveryChanges__) delivery.changedNodes.add(root);
}
