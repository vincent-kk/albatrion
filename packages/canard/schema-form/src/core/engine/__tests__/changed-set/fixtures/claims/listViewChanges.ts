import type { ViewCall } from '../fullWalk/fullWalkProbe';
import { readPointer } from '../journal/observeJournal';
import { isSameContent } from '../readings/isSameContent';

/** The journal's two sets copied when a view started. */
export interface JournalAtStart {
  readonly computed: ReadonlySet<string>;
  readonly registerTargets: ReadonlySet<string>;
}

/**
 * Every live occurrence of a Solve with a held view that entered, whose reading differs by content
 * from the held one of the same lifetime, or that an advance names; each with the members that
 * differ, whether a formula register sits at its slot, and which journal set named it at view start.
 * @param call - A view call after the product walk
 * @param journal - The journal's sets copied when the view started
 * @returns One line per occurrence, `<pointer> <change>; register <bool>; journal <sets or ->`
 */
export function listViewChanges(call: ViewCall, journal: JournalAtStart): string[] {
  const product = call.product!;
  const previous = call.input.canonicalBindings?.previous?.fields;
  if (!previous) return [];
  const changes = new Map<string, string>();
  for (const [instance, reading] of product.view.fields) {
    const before = previous.get(instance);
    const pointer = readPointer(reading);
    if (!before) changes.set(pointer, 'entered');
    else if (!isSameContent(before, reading))
      changes.set(pointer, `reading ${Object.keys(reading).filter((member) => !isSameContent(Reflect.get(before, member), Reflect.get(reading, member))).join(',')}`);
  }
  for (const { instance } of product.derivedAdvance) {
    const reading = product.view.fields.get(instance) ?? previous.get(instance);
    if (reading) {
      const pointer = readPointer(reading);
      changes.set(pointer, `${changes.get(pointer) ?? 'reading same'}, derived advance`);
    }
  }
  const lines: string[] = [];
  const slotOf = new Map([...product.view.fields.values()].map((reading) => [readPointer(reading), reading.slot]));
  for (const [pointer, change] of changes) {
    const slot = slotOf.get(pointer);
    const register = slot !== undefined && call.solution.computed.has(slot);
    const sets = [
      journal.computed.has(pointer) && 'computed',
      journal.registerTargets.has(pointer) && 'registerTargets',
    ].filter(Boolean);
    lines.push(`${pointer} ${change}; register ${register}; journal ${sets.join(',') || '-'}`);
  }
  return lines;
}
