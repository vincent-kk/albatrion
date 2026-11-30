import type { FieldNodeRecord, Publication } from '../../../../record';
import { hasChangedEndpointValue } from '../readings/hasChangedEndpointValue';
import { queuePublishedChanges } from './queuePublishedChanges';
import { readOwnEmissions } from './readOwnEmissions';

/**
 * Queue refresh requests for the live records whose endpoint values differ, then the endpoint events.
 * An input is asked to refresh whatever changed its field's value, unless the field's stored source is its own last
 * emission (`readOwnEmissions`, kept on `ownEmissions` for the value events). Only the records the boundary changed
 * are read.
 * @param context - Final records and the exact public changes to deliver
 */
export const queuePublishedDelivery = <Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
): void => {
  const runtime = context.root.runtime;
  const refreshTargets = runtime.refreshTargets ?? new Set();
  refreshTargets.clear();
  const own = readOwnEmissions(context);
  context.ownEmissions = own;
  for (const node of context.changedNodes)
    if (
      !node.isDetached &&
      hasChangedEndpointValue(node) &&
      !own.has(node.path)
    )
      refreshTargets.add(node.path);
  for (const path of context.refreshPaths) refreshTargets.add(path);
  runtime.refreshTargets = refreshTargets;
  queuePublishedChanges(context);
  if (runtime.inputRelays !== undefined) runtime.inputRelays = undefined;
};
