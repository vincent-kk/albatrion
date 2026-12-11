import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeInputLifetime, FieldNodeRecord } from '../../../../../record';
import type { FormEngine, OccurrenceRef } from '../../../../types/engineContract/formEngine';
import type { RecordBinding } from '../../../types/recordBinding';
import type { RefreshMember } from '../../../types/refreshMember';

/**
 * Find which candidate lifetimes the delivery's members touched, and by whom (definition table E7, corrections 1 and
 * 7), from the last member to the first: a member touches a lifetime when it began, its value or source changed, a
 * lifetime below it changed its source, or the caller wrote its address (the address itself, a written descendant, or
 * an ancestor written whole). The cause is the emitting input's lifetime when the member is that input's emission at
 * the lifetime and no other field's reaction wrote there, else null; a candidate with two different causes is null.
 * @param engine - The engine at the delivery's boundary; its readings give each lifetime's parent.
 * @param binding - The root's records by lifetime; a record's path is its lifetime's address.
 * @param members - The delivery's refresh members, in operation order.
 * @param candidates - Lifetimes with an emission to examine.
 * @returns Each touched candidate's cause; an untouched candidate is absent.
 */
export function collectRefreshCauses<Self extends FieldNodeRecord<Self>>(engine: FormEngine, binding: RecordBinding<Self>, members: readonly RefreshMember[],
  candidates: Iterable<OccurrenceRef>): Map<OccurrenceRef, FieldNodeInputLifetime | null> {
  const pending = new Set(candidates);
  const causes = new Map<OccurrenceRef, FieldNodeInputLifetime | null>();
  for (let index = members.length - 1; index >= 0 && pending.size; index--) {
    const { callerWrites, foreignWrites, emitter, changed } = members[index];
    for (const ref of pending) {
      const path = binding.records.get(ref)?.path ?? '';
      if (![...changed].some((other) => isWithin(engine, other, ref)) && !isAddressed(path, callerWrites)) continue;
      const cause = emitter?.ref === ref && !isAddressed(path, foreignWrites) ? emitter.lifetime : null;
      const later = causes.get(ref);
      const combined = later === undefined || later === cause ? cause : null;
      causes.set(ref, combined);
      if (combined === null) pending.delete(ref);
    }
  }
  return causes;
}

function isWithin(engine: FormEngine, ref: OccurrenceRef | undefined, top: OccurrenceRef): boolean {
  for (let at = ref; at !== undefined; at = engine.read(at)?.parentRef) if (at === top) return true;
  return false;
}

function isAddressed(path: string, writes: ReadonlyMap<string, boolean>): boolean {
  for (const [written, isWhole] of writes) if (written === path || isDescendantPath(written, path) || (isWhole && isDescendantPath(path, written))) return true;
  return false;
}
