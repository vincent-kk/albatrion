import type { FieldNodeRecord } from '../../../../../../../structures/record';
import { createWatchDeliveryIndex } from '../../readings/createWatchDeliveryIndex';
import { getWatchDeliveryPaths } from '../../readings/getWatchDeliveryPaths';

/**
 * Keep the tree's watch index in step with the paths a node watches now; the index is created by the first watcher.
 * @param node - Live node that watches now or did at its last delivery
 * @param watched - Values the node watches now; none removes it from the index
 */
export const indexWatchedPaths = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  watched: readonly unknown[],
): void => {
  const runtime = node.runtime;
  if (watched.length) {
    const index = (runtime.deliveryWatchIndex ??=
      createWatchDeliveryIndex<Self>(runtime));
    index.update(node, getWatchDeliveryPaths(node));
  } else runtime.deliveryWatchIndex?.remove(node);
};
