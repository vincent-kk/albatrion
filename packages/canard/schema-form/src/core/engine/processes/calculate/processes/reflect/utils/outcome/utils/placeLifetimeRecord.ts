import { captureControlledPropertyBaseline, updateFieldNodeNameAndPath } from '../../../../../../../structures/record';
import type { FieldNodeRecord, Publication } from '../../../../../../../structures/record';

/**
 * Give a record the address of its lifetime's reading (`segments`, `parentRef`): its name is the last segment (an
 * item's position), its parent the parent lifetime's record, its path and depth follow from the parent's; when the path
 * differs, the controlled-property baseline records the misfit mark the lifetime had and the publication lists the
 * path change (product `publishRecordReadings.ts:137-153`). The parent must already hold its current address.
 * @param node - The record.
 * @param segments - The lifetime's current address.
 * @param parent - The parent lifetime's record.
 * @param wasMisfit - The misfit mark of the reading the record installed last; false for a record that installed none.
 * @param delivery - The publication being assembled; gains the path change.
 */
export function placeLifetimeRecord<Self extends FieldNodeRecord<Self>>(node: Self, segments: readonly (string | number)[], parent: Self, wasMisfit: boolean,
  delivery: Publication<Self>): void {
  const previous = node.path;
  updateFieldNodeNameAndPath(node, String(segments[segments.length - 1]), parent);
  if (node.path === previous) return;
  captureControlledPropertyBaseline(node, wasMisfit);
  delivery.pathChanges.push({ node, previous, current: node.path });
}
