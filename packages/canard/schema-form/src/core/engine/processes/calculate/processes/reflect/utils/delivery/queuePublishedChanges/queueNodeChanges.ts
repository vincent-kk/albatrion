import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { Fn } from '@aileron/declare';

import { BIT_MASK_NONE } from '@/schema-form/constants/bitmask';

import {
  FieldNodeEventType,
  canOmitFieldNodePayload,
  clearFieldNodeChanges,
  markFieldNodeEvent,
} from '../../../../../../../structures/record';
import type { FieldNodeRecord, Publication } from '../../../../../../../structures/record';
import type { DeliveryInputScreen } from '../../../types/deliveryInputScreen';
import { readValidatedControls } from '../../../../../../../foundations/utils/controls/readValidatedControls';
import { queueChildrenEvent } from '../../events/queueChildrenEvent';
import { queueControlledPropertiesEvent } from '../../events/queueControlledPropertiesEvent';
import { queuePathEvent } from '../../events/queuePathEvent';
import { queueSchemaEvent } from '../../events/queueSchemaEvent';
import { queueStateEvent } from '../../events/queueStateEvent';
import { queueValueEvent } from '../../events/queueValueEvent';
import { readFieldNodeWatchValues } from '../../readings/readFieldNodeWatchValues';
import { shouldRequestInputRefresh } from '../shouldRequestInputRefresh';
import { hasWatchValueChanged } from './hasWatchValueChanged';
import { indexWatchedPaths } from './indexWatchedPaths';
import { publishPendingRevision } from './publishPendingRevision';
import { queueInputRefresh } from './queueInputRefresh';

/**
 * Queue one event per fact of a live node that differs from its last delivery, and make this reading the next baseline.
 * @param node - Live node of the published tree
 * @param context - Final settlement observations and write origin
 * @param screen - What the field's input shows, when it has a current or held emission
 */
export const queueNodeChanges = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  context: Publication<Self>,
  screen: DeliveryInputScreen<Self> | undefined,
): void => {
  const initialized = node.__isDeliveryInitialized__;
  const previousWatchValues = node.__deliveryWatchValues__ ?? EMPTY_ARRAY;
  const hasWatch =
    previousWatchValues.length > 0 ||
    readValidatedControls(node.__schema__.schema)?.watch !== undefined;
  const watched = hasWatch ? readFieldNodeWatchValues(node) : EMPTY_ARRAY;
  if (hasWatch) indexWatchedPaths(node, watched);
  const watchChanged =
    initialized && hasWatchValueChanged(watched, previousWatchValues);
  const silent = canOmitFieldNodePayload(node);
  let silentMask = BIT_MASK_NONE;
  const mark: Fn<
    [
      node: Self,
      bit: FieldNodeEventType,
      payload?: unknown,
      options?: unknown,
    ]
  > = silent
    ? (_node: Self, bit: FieldNodeEventType): void => {
        silentMask |= bit;
      }
    : markFieldNodeEvent;
  const refreshInput = shouldRequestInputRefresh(node, context, screen);
  const hasChangedStrategy =
    initialized && context.previousStrategies?.has(node);
  queueValueEvent(node, context, mark, silent);
  if (initialized) {
    queuePathEvent(node, mark, silent);
    if (hasChangedStrategy) mark(node, FieldNodeEventType.UpdateChildren);
    else queueChildrenEvent(node, mark);
    queueStateEvent(node, mark);
    queueControlledPropertiesEvent(node, mark, watchChanged);
    queueSchemaEvent(node, mark, silent);
  }
  if (refreshInput) queueInputRefresh(node, context, mark, screen);
  node.__isDeliveryInitialized__ = true;
  if (hasWatch) node.__deliveryWatchValues__ = watched;
  clearFieldNodeChanges(node);
  if (silentMask) node.__pendingRevisionMask__ |= silentMask;
  if (node.__pendingRevisionMask__) publishPendingRevision(node, silent);
};
