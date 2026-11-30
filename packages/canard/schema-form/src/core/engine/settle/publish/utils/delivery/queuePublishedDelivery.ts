import type { FieldNodeRecord, Publication } from '../../../../record';
import { FieldNodeWriteKind } from '../../../../types/value';
import { hasChangedEndpointValue } from '../readings/hasChangedEndpointValue';
import { isRelayedInput } from '../readings/isRelayedInput';
import { isInPublishedLoad } from './isInPublishedLoad';
import { queuePublishedChanges } from './queuePublishedChanges';

/**
 * Queue refresh requests for paths whose endpoint readings differ, then the endpoint events.
 * An input is asked to refresh whatever changed its field's value, unless the new value is its own emission.
 * @param context - Final records and the exact public changes to deliver
 */
export const queuePublishedDelivery = <Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
): void => {
  const runtime = context.root.runtime;
  const refreshTargets = runtime.refreshTargets ?? new Set();
  refreshTargets.clear();
  const relays = runtime.inputRelays;
  const changed = new Map<string, Self>();
  for (const node of context.changedNodes) changed.set(node.path, node);
  for (const path of context.changedSource) {
    if (isInPublishedLoad(context, path)) continue;
    const node = changed.get(path);
    if (node && !hasChangedEndpointValue(node)) continue;
    if (context.sourceKinds.get(path) === FieldNodeWriteKind.Input) continue;
    if (relays !== undefined && isRelayedInput(relays, path))
      continue;
    refreshTargets.add(path);
  }
  for (const path of context.refreshPaths)
    refreshTargets.add(path);
  runtime.refreshTargets = refreshTargets;
  queuePublishedChanges(context);
  if (relays !== undefined) runtime.inputRelays = undefined;
};
