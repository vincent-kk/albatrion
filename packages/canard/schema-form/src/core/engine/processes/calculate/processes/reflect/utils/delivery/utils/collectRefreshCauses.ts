import {
  JSONPointer as $,
  isDescendantPath,
} from '@/schema-form/helpers/jsonPointer';

import type {
  FieldNodeInputLifetime,
  FieldNodeRecord,
} from '../../../../../../../structures/record';
import type {
  Calculator,
  OccurrenceRef,
} from '../../../../../structures/contract/types/calculator';
import type { RecordBinding } from '../../../../../structures/binding/types/recordBinding';
import type { RefreshMember } from '../../../types/refreshMember';

/**
 * Find which candidate lifetimes the delivery's members touched, and by whom, from the last member to the first: a
 * member touches a lifetime when the lifetime or one below it is in the member's `changed`, or the caller wrote its
 * address (the address itself, a written descendant, or
 * an ancestor written whole). The cause is the emitting input's lifetime when the member is that input's emission at
 * the lifetime and no other field's reaction wrote there, else null; a candidate with two different causes is null.
 * @param engine - The engine at the delivery's boundary; its readings give each lifetime's parent.
 * @param binding - The root's records by lifetime; a record's path is its lifetime's address.
 * @param members - The delivery's refresh members, in operation order.
 * @param candidates - Lifetimes with an emission to examine.
 * @returns Each touched candidate's cause; an untouched candidate is absent.
 */
export function collectRefreshCauses<Self extends FieldNodeRecord<Self>>(
  engine: Calculator,
  binding: RecordBinding<Self>,
  members: readonly RefreshMember[],
  candidates: Iterable<OccurrenceRef>,
): Map<OccurrenceRef, FieldNodeInputLifetime | null> {
  const pending = new Set(candidates);
  const causes = new Map<OccurrenceRef, FieldNodeInputLifetime | null>();
  const holders = new Set<OccurrenceRef>();
  for (let index = members.length - 1; index >= 0 && pending.size; index--) {
    const { callerWrites, foreignWrites, emitter, changed } = members[index];
    collectHolders(engine, changed, holders);
    for (const ref of pending) {
      const path = binding.records.get(ref)?.path ?? $.Root;
      if (!holders.has(ref) && !isAddressed(path, callerWrites)) continue;
      const cause =
        emitter?.ref === ref && !isAddressed(path, foreignWrites)
          ? emitter.lifetime
          : null;
      const later = causes.get(ref);
      const combined = later === undefined || later === cause ? cause : null;
      causes.set(ref, combined);
      if (combined === null) pending.delete(ref);
    }
  }
  return causes;
}

/**
 * Refill `holders` with every lifetime at or above a changed one: a lifetime already held has its ancestors held too,
 * so each walk stops there and every lifetime is read once per member.
 * @param engine - The engine whose readings give each lifetime's parent.
 * @param changed - The member's changed lifetimes.
 * @param holders - The set to clear and fill.
 */
function collectHolders(
  engine: Calculator,
  changed: ReadonlySet<OccurrenceRef>,
  holders: Set<OccurrenceRef>,
): void {
  holders.clear();
  for (const ref of changed)
    for (
      let at: OccurrenceRef | undefined = ref;
      at !== undefined && !holders.has(at);
      at = engine.read(at)?.parentRef
    )
      holders.add(at);
}

function isAddressed(
  path: string,
  writes: ReadonlyMap<string, boolean>,
): boolean {
  for (const [written, isWhole] of writes)
    if (
      written === path ||
      isDescendantPath(written, path) ||
      (isWhole && isDescendantPath(path, written))
    )
      return true;
  return false;
}
