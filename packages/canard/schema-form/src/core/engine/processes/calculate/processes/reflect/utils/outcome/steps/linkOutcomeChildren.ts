import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { OccurrenceRef } from '../../../../../structures/contract/types/calculator';
import { childRefEdits } from '../../../../../structures/contract/utils/readings/childRefEdits';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { patchRecordChildren } from '../../record/patchRecordChildren';
import { publishRecordChildren } from '../../record/publishRecordChildren';

/**
 * Step P5 of the table for `childRefs`: the child links of every installed lifetime whose
 * `childRefs` differs by identity from the reading installed before, in installation order.
 * @param scope - The outcome's publication scope, after the readings step.
 */
export function linkOutcomeChildren<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  const { published, binding, delivery } = scope;
  for (const index of published.relinked) {
    const node = published.nodes[index];
    const refs = published.readings[index].childRefs;
    if (!refs) {
      publishRecordChildren(node, EMPTY_ARRAY, delivery, false);
      continue;
    }
    const layout = scope.outcome.relocations.length ? undefined : childRefEdits.get(refs);
    if (layout && node.children) {
      patchRecordChildren(node, layout, binding, delivery);
      continue;
    }
    const members: Self[] = [];
    for (const child of refs) members.push(binding.records.get(child)!);
    publishRecordChildren(node, members, delivery, true);
  }
  if (scope.outcome.relocations.length === 0) return;
  const renamedParents = new Set<OccurrenceRef>();
  for (const { ref, previousSegments } of scope.outcome.relocations) {
    const reading = scope.engine.read(ref)!;
    if (reading.parentRef !== undefined && previousSegments.at(-1) !== reading.segments.at(-1))
      renamedParents.add(reading.parentRef);
  }
  for (const ref of renamedParents) {
    const parent = binding.records.get(ref)!;
    const children = scope.engine.read(ref)!.childRefs!;
    if (children.every((child) => {
      const member = binding.records.get(child)!;
      return parent.__childrenByName__?.[member.name] === member;
    })) continue;
    publishRecordChildren(parent, children.map((child) => binding.records.get(child)!), delivery, true);
  }
}
