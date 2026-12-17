import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { OccurrenceRef } from '../../../../../structures/contract/types/formEngine';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { placeLifetimeRecord } from '../utils/placeLifetimeRecord';

/**
 * Step P3 of the table for `relocations`: every relocated lifetime's record takes its
 * current address, a parent before its children since a record's path follows its parent's; the list is a set, so the
 * parent order is derived from `parentRef`, not from the list. Misfit marks move with their lifetimes: every moved
 * lifetime's mark is cleared at its previous path first, then set at its current one, so two lifetimes trading
 * addresses do not clear each other's mark. A mark is the misfit state of the reading the record installed last.
 * @param scope - The outcome's publication scope, before the readings step.
 */
export function relocateLifetimes<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  const { relocations } = scope.outcome;
  if (!relocations.length) return;
  const { binding } = scope;
  const misfits = scope.target.rootNode.runtime.misfitPaths;
  const pending = new Set<OccurrenceRef>();
  for (const { ref } of relocations) {
    pending.add(ref);
    if (binding.readings.get(ref)?.isMisfit) misfits.delete(binding.records.get(ref)!.path);
  }
  for (const { ref } of relocations) relocateLifetime(scope, pending, ref);
}

function relocateLifetime<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>, pending: Set<OccurrenceRef>, ref: OccurrenceRef): void {
  if (!pending.delete(ref)) return;
  const { segments, parentRef } = scope.engine.read(ref)!;
  if (parentRef !== undefined) relocateLifetime(scope, pending, parentRef);
  const node = scope.binding.records.get(ref)!;
  const wasMisfit = scope.binding.readings.get(ref)?.isMisfit === true;
  placeLifetimeRecord(node, segments, scope.binding.records.get(parentRef!)!, wasMisfit, scope.delivery);
  if (wasMisfit) node.runtime.misfitPaths.add(node.path);
}
