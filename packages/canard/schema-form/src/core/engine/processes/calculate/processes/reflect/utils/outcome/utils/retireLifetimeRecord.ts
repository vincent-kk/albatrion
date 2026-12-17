import {
  FIELD_RECORD_IS_ACTIVE,
} from '@/schema-form/core/engine/foundations/constants/fieldRecordProperty';

import { captureFieldNodeChange } from '../../../../../../../structures/record';
import type { FieldNodeRecord, Publication } from '../../../../../../../structures/record';
import { captureDetachedFieldNodeReads } from '../../record/captureDetachedFieldNodeReads';

/**
 * Detach the record of a lifetime that ended (`departures`; phase P2), still at the
 * address it had at the previous boundary: its last reads are frozen once, the departure's load original standing for
 * its load value (`departures[].original`); its misfit path is cleared; it becomes detached and inactive.
 * @param node - The record of the departed lifetime.
 * @param original - The departure's load original.
 * @param delivery - The publication being assembled; its previous output and context serve the frozen watch reads.
 */
export function retireLifetimeRecord<Self extends FieldNodeRecord<Self>>(node: Self, original: unknown, delivery: Publication<Self>): void {
  if (node.__detachedReads__ === undefined) {
    const watch = { outputValue: delivery.previousOutputValue, context: delivery.previousContext, schema: node.__schema__.schema };
    captureDetachedFieldNodeReads(node, watch, { value: original });
  }
  node.runtime.misfitPaths.delete(node.path);
  node.isDetached = true;
  node.isActive = captureFieldNodeChange(node, FIELD_RECORD_IS_ACTIVE, false);
}
