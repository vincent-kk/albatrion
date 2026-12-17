import { captureControlledPropertyBaseline } from '../../../../../../../structures/record';
import type { FieldNodeRecord, Publication } from '../../../../../../../structures/record';
import type { PublishedLifetimes } from '../../../types/publishedLifetimes';

/**
 * Publish misfit state (`Reading.isMisfit`, M:128, 144): every published lifetime's misfit mark is kept in the
 * runtime's misfit paths, and a delivered record whose mark flips records its controlled-property baseline and changes.
 * @param published - The records and readings this outcome installed, in the order they were installed.
 * @param delivery - The publication being assembled.
 */
export function publishMisfitStates<Self extends FieldNodeRecord<Self>>(published: PublishedLifetimes<Self>, delivery: Publication<Self>): void {
  const runtime = delivery.root.runtime;
  for (let index = 0; index < published.nodes.length; index++) {
    const node = published.nodes[index];
    const misfit = published.readings[index].isMisfit === true;
    const wasMisfit = runtime.misfitPaths.has(node.path);
    if (node.__isDeliveryInitialized__ && misfit !== wasMisfit) {
      captureControlledPropertyBaseline(node, wasMisfit);
      delivery.changedNodes.add(node);
    }
    if (misfit) runtime.misfitPaths.add(node.path);
    else runtime.misfitPaths.delete(node.path);
  }
}
