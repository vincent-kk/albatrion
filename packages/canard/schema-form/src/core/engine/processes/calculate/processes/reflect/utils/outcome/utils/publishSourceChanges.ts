import {
  SOURCE_ATTRIBUTION_ADDRESSED,
  SOURCE_ATTRIBUTION_AUTOMATIC,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { FieldNodeRecord, Publication } from '../../../../../../../structures/record';
import { FieldNodeWriteKind } from '../../../../../../../foundations/types/value';
import type { SourceChange } from '../../../../../structures/contract/types/operationOutcome';
import type { RecordBinding } from '../../../../../structures/binding/types/recordBinding';

/**
 * Publish the source changes of an outcome (`SettledOutcome.sourceChanges`): each changed record's path joins the publication's
 * changed sources and its record the changed records; an `addressed` change takes the call's write kind, an
 * `automatic` one the automatic kind, an unattributed one no kind.
 * @param binding - The root's binding.
 * @param changes - The outcome's source changes.
 * @param kind - The write kind of the call.
 * @param delivery - The publication being assembled.
 */
export function publishSourceChanges<Self extends FieldNodeRecord<Self>>(binding: RecordBinding<Self>, changes: readonly SourceChange[], kind: FieldNodeWriteKind, delivery: Publication<Self>): void {
  for (const { ref, attribution } of changes) {
    const node = binding.records.get(ref);
    if (!node) continue;
    delivery.changedSource.add(node.path);
    delivery.changedNodes.add(node);
    if (attribution === SOURCE_ATTRIBUTION_ADDRESSED) delivery.sourceKinds.set(node.path, kind);
    else if (attribution === SOURCE_ATTRIBUTION_AUTOMATIC) delivery.sourceKinds.set(node.path, FieldNodeWriteKind.Automatic);
  }
}
