import { captureFieldNodeChange } from '../../../../../record';
import type { FieldNodeRecord, Publication } from '../../../../../record';
import type { SettledOutcome } from '../../../../types/engineContract/operationOutcome';
import type { RecordBinding } from '../../../types/recordBinding';
import { clearFieldNodeMemos } from '../../record/clearFieldNodeMemos';

/**
 * Invalidate the interaction state of the lifetimes a reset or a form load lists (definition table R14, plan-3 section
 * 6 P1), in list order and before any record is rebound: each record's state becomes empty and its interaction epoch
 * advances; a form-wide reset also drops the record's shape memos. Each record is changed and reset in the publication.
 * @param binding - The root's binding.
 * @param resets - The outcome's interaction resets.
 * @param delivery - The publication being assembled.
 */
export function resetInteractionRecords<Self extends FieldNodeRecord<Self>>(binding: RecordBinding<Self>, resets: NonNullable<SettledOutcome['interactionResets']>, delivery: Publication<Self>): void {
  for (const ref of resets.refs) {
    const node = binding.records.get(ref);
    if (!node) continue;
    if (resets.scope === 'form') clearFieldNodeMemos(node);
    node.__interactionEpoch__ += 1;
    node.__state__ = captureFieldNodeChange(node, '__state__', {});
    delivery.changedNodes.add(node);
    (delivery.resetNodes ??= new Set()).add(node);
  }
}
