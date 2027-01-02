import {
  FIELD_RECORD_STATE,
} from '@/schema-form/core/engine/foundations/constants/fieldRecordProperty';

import {
  INTERACTION_RESET_SCOPE_FORM,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import { captureFieldNodeChange } from '../../../../../../../structures/record';
import type { FieldNodeRecord, Publication } from '../../../../../../../structures/record';
import type { SettledOutcome } from '../../../../../structures/contract/types/operationOutcome';
import type { RecordBinding } from '../../../../../structures/binding/types/recordBinding';
import { clearFieldNodeMemos } from '../../record/clearFieldNodeMemos';

/**
 * Invalidate the interaction state of the lifetimes a reset or a form load lists (`interactionResets`; phase P1), in
 * list order and before any record is rebound: each record's state becomes empty and its interaction epoch
 * advances; a form-wide reset also drops the record's declaration key. Each record is changed and reset in the publication.
 * @param binding - The root's binding.
 * @param resets - The outcome's interaction resets.
 * @param delivery - The publication being assembled.
 */
export function resetInteractionRecords<Self extends FieldNodeRecord<Self>>(binding: RecordBinding<Self>, resets: NonNullable<SettledOutcome['interactionResets']>, delivery: Publication<Self>): void {
  for (const ref of resets.refs) {
    const node = binding.records.get(ref);
    if (!node) continue;
    if (resets.scope === INTERACTION_RESET_SCOPE_FORM) clearFieldNodeMemos(node);
    node.__interactionEpoch__ += 1;
    node.__state__ = captureFieldNodeChange(node, FIELD_RECORD_STATE, {});
    delivery.changedNodes.add(node);
    (delivery.resetNodes ??= new Set()).add(node);
  }
}
