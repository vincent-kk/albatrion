import { equals as isEqualRelayArray } from '@winglet/common-utils/object';

import type { FieldNodeRecord, Publication } from '../../../../record';
import { FieldNodeWriteKind } from '../../../../types/value';
import { isRelayedInput } from '../readings/isRelayedInput';
import { isInPublishedLoad } from './isInPublishedLoad';
import { queuePublishedChanges } from './queuePublishedChanges';

/**
 * Queue refresh requests and endpoint events for an already committed solution.
 * @param context - Final records and the exact public changes to deliver
 */
export const queuePublishedDelivery = <Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
): void => {
  const runtime = context.root.runtime;
  const refreshTargets = runtime.refreshTargets ?? new Set();
  refreshTargets.clear();
  const relays = runtime.inputRelays;
  for (const path of context.changedSource) {
    if (isInPublishedLoad(context, path)) continue;
    if (context.sourceKinds.get(path) === FieldNodeWriteKind.Input)
      continue;
    if (relays !== undefined && isRelayedInput(relays, path, isEqualRelayArray))
      continue;
    refreshTargets.add(path);
  }
  for (const path of context.refreshPaths)
    refreshTargets.add(path);
  runtime.refreshTargets = refreshTargets;
  queuePublishedChanges(context);
  if (relays !== undefined) runtime.inputRelays = undefined;
};
