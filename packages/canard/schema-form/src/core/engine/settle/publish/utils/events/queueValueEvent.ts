import { INPUT_VALUE_REVISION } from '@/schema-form/constants/externalValueRevision';

import { FieldNodeEventType } from '../../../../record';
import type { FieldNodeRecord, Publication } from '../../../../record';
import { FieldNodeWriteKind } from '../../../../types/value';
import { sameModelValue } from '../../../utils/readings/sameModelValue';
import { isRelayedInput } from '../readings/isRelayedInput';
import { isSameDeliveryValue } from '../readings/isSameDeliveryValue';
import { packEventPayload } from './packEventPayload';
import { readPendingPrevious } from './readPendingPrevious';

/**
 * Decide the value event of one record: its value or output differs between the edge's endpoints,
 * or the record received its first value at this edge.
 * @param node - Live record compared at the outer edge
 * @param context - Edge facts: changed records, write provenance and the caller transport
 * @param mark - Records the event; a silent record counts the bit without a payload
 * @param silent - Whether no listener needs this record's payload
 */
export function queueValueEvent<Self extends FieldNodeRecord<Self>>(
  node: Self,
  context: Publication<Self>,
  mark: (node: Self, bit: FieldNodeEventType, payload?: unknown, options?: unknown) => void,
  silent: boolean,
): void {
  const isBranch = node.behavior.strategy === 'branch';
  const source = context.sourceKinds.get(node.path);
  if (!node.__isDeliveryInitialized__) {
    if (!context.changedNodes.has(node)) return;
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
    const relays = context.root.runtime.inputRelays;
    if (
      isBranch &&
      (source === FieldNodeWriteKind.Input ||
        (relays && isRelayedInput(relays, node.path, isSameDeliveryValue)))
    )
      node.__pendingRevisionMask__ |= INPUT_VALUE_REVISION;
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
  mark(node, FieldNodeEventType.UpdateValue, packEventPayload(previous, current), {
    source: source ?? context.kind,
  });
}
