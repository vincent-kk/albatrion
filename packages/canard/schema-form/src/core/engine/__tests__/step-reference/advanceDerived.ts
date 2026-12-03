import { createLineage } from './createLineage';
import { isArrayTemplate } from './isArrayTemplate';
import type { Projection } from './project';
import { replaceOwnSource } from './replaceOwnSource';
import { same } from './same';
import { isProvisionallyOpaque } from './settleInput/isProvisionallyOpaque';
import type { Field, Lineage, State } from './types';
import { writeSource } from './writeSource';

/**
 * Publish only the final selected formula at each live field.
 * @param fields - Fields of the completed Solve in parent-first order.
 * @param snapshot - Final solved reads and derived registers.
 * @param memory - Keys updated at this write boundary.
 * @param allocate - Allocator used if a formula supplies a whole array.
 * @param lineage - Reaction ancestry of the write that opened this Solve.
 * @param automatic - Whether formula results can replace held sources.
 */
export function advanceDerived(
  fields: Field[],
  snapshot: Projection,
  memory: State['memory'],
  allocate: () => number,
  lineage: Lineage,
  automatic: 'on' | 'off' = 'on',
): void {
  for (const field of fields) {
    const { slot } = field;
    const reading = snapshot.bySlot.get(slot.id);
    const computed = snapshot.computed.get(slot.id);
    if (!reading?.isLive) {
      if (!isProvisionallyOpaque(field, snapshot)) memory.keys.delete(slot.id);
      continue;
    }
    if (!computed) {
      memory.keys.delete(slot.id);
      continue;
    }
    if (computed.didThrow) continue;
    memory.keys.set(slot.id, computed.key);
    if (automatic === 'off') continue;
    if (field.children.length === 0 && !isArrayTemplate(field.template)) {
      replaceOwnSource(slot, computed.value);
      continue;
    }
    if (
      computed.isFormula ||
      !same(computed.value, snapshot.base.get(slot.id))
    ) {
      const before = new Map(
        [...snapshot.readings].flatMap(([path, value]) =>
          path === field.path || path.startsWith(field.path + '/')
            ? [[path.slice(field.path.length), value]]
            : [],
        ),
      );
      writeSource(
        slot,
        field.template,
        { path: '', value: computed.value },
        {
          before,
          allocate,
          lineage: createLineage([slot.lineage, lineage]),
        },
      );
    }
  }
}
