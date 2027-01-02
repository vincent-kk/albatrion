import {
  NODE_STRATEGY_BRANCH,
} from '@/schema-form/constants/fieldNodeStrategies';

import { FieldNodeEventType } from '../../../../../../structures/record';
import type { FieldNodeRecord, Publication } from '../../../../../../structures/record';
import { sameModelValue } from '../../../../structures/contract/utils/readings/sameModelValue';
import { packEventPayload } from './packEventPayload';
import { readPendingPrevious } from './readPendingPrevious';

/**
 * Decide the value event of one record: its value or output differs between the edge's endpoints,
 * or the record received its first value at this edge. A record that enters without a value has none.
 * @param node - Live record compared at the outer edge
 * @param context - Edge facts: changed records, write provenance and the caller transport
 * @param mark - Records the event; a silent record counts the bit without a payload
 * @param silent - Whether no listener needs this record's payload
 */
export function queueValueEvent<Self extends FieldNodeRecord<Self>>(
  node: Self,
  context: Publication<Self>,
  mark: (
    node: Self,
    bit: FieldNodeEventType,
    payload?: unknown,
    options?: unknown,
  ) => void,
  silent: boolean,
): void {
  const isBranch = node.behavior.strategy === NODE_STRATEGY_BRANCH;
  const source = context.sourceKinds.get(node.path);
  if (!node.__isDeliveryInitialized__) {
    if (
      !context.changedNodes.has(node) ||
      (node.__value__ === undefined && node.__outputValue__ === undefined)
    )
      return;
  } else {
    if (
      !(node.__deliveryChanges__ & FieldNodeEventType.UpdateValue) ||
      (sameModelValue(node.__deliveryPreviousValue__, node.__value__) &&
        sameModelValue(
          node.__deliveryPreviousOutputValue__,
          node.__outputValue__,
        ))
    )
      return;
  }
  if (silent) {
    mark(node, FieldNodeEventType.UpdateValue);
    return;
  }
  const previous = !node.__isDeliveryInitialized__
    ? undefined
    : readPendingPrevious(
        node,
        FieldNodeEventType.UpdateValue,
        isBranch
          ? {
              value: node.__deliveryPreviousValue__,
              outputValue: node.__deliveryPreviousOutputValue__,
            }
          : node.__deliveryPreviousValue__,
      );
  const current = isBranch
    ? { value: node.__value__, outputValue: node.__outputValue__ }
    : node.__value__;
  mark(
    node,
    FieldNodeEventType.UpdateValue,
    packEventPayload(previous, current),
    {
      source: source ?? context.kind,
    },
  );
}
