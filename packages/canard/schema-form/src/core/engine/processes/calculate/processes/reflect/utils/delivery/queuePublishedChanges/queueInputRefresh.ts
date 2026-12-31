import type { Fn } from '@aileron/declare';

import { NODE_STRATEGY_BRANCH } from '@/schema-form/constants/fieldNodeStrategies';

import {
  FieldNodeEventType,
  engineRefreshRevisions,
  recordFieldNodeRefreshCause,
} from '../../../../../../../structures/record';
import type { FieldNodeRecord, Publication } from '../../../../../../../structures/record';
import type { DeliveryInputScreen } from '../../../types/deliveryInputScreen';
import { releaseHeldInputEmission } from '../releaseHeldInputEmission';

/**
 * Ask a field's input to take the form's value again, and record what caused the request.
 * @param node - Live field whose input shows something else
 * @param context - Final settlement observations; a reset node's request has no single cause
 * @param mark - Queues one event of the node
 * @param screen - What the field's input shows, with the emissions this request releases
 */
export const queueInputRefresh = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  context: Publication<Self>,
  mark: Fn<[node: Self, bit: FieldNodeEventType]>,
  screen: DeliveryInputScreen<Self> | undefined,
): void => {
  const runtime = node.runtime;
  if (screen?.unheld)
    for (const emission of screen.unheld)
      releaseHeldInputEmission(runtime.heldInputEmissions, emission);
  // An input that has drawn children leaves such a request aside. One that begins to draw them takes it.
  if (
    node.behavior.strategy === NODE_STRATEGY_BRANCH &&
    !context.previousStrategies?.has(node)
  )
    engineRefreshRevisions.set(
      node,
      (engineRefreshRevisions.get(node) ?? 0) + 1,
    );
  const refresh = FieldNodeEventType.RequestRefresh;
  const hasPreviousRequest = !!(
    (node.__pendingDelivery__?.type ?? 0) & refresh
  );
  mark(node, refresh);
  const event = node.__pendingDelivery__;
  if (event) {
    const isOther =
      context.resetNodes?.has(node) ||
      !!((node.__pendingNonSettleDelivery__?.type ?? 0) & refresh);
    recordFieldNodeRefreshCause(
      event,
      isOther ? null : (screen?.cause ?? null),
      hasPreviousRequest,
      (node.__revisionLedger__[refresh] ?? 0) + 1,
    );
  }
};
