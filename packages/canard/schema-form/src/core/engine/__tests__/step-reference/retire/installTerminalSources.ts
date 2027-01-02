import type { Projection } from '../project';
import { replaceOwnSource } from '../replaceOwnSource';
import type { Field, State } from '../types';

/**
 * Install the selected opaque payloads and remove the descendants they consume.
 * @param fields - Storage occurrences in parent-first order at the checkpoint.
 * @param projection - Chosen complete Solve, with its staged terminal sources.
 * @param memory - Checkpoint memory whose consumed descendant entries are dropped.
 * @returns Surviving storage fields eligible for ordinary retirement.
 */
export function installTerminalSources(
  fields: Field[],
  projection: Projection,
  memory: State['memory'],
): Field[] {
  const consumed = new Set<Field>();
  const surviving: Field[] = [];
  for (const field of fields) {
    const { slot, parent } = field;
    if (parent && consumed.has(parent)) {
      consumed.add(field);
      memory.keys.delete(slot.id);
      memory.marks.delete(slot.id);
      memory.interactionPredicates?.delete(slot.instance);
      continue;
    }
    surviving.push(field);
    const reading = projection.bySlot.get(slot.id);
    if (reading?.instance !== slot.instance) continue;
    if (
      reading.isLive &&
      (reading.nodeType === 'object' ||
        reading.nodeType === 'array' ||
        reading.nodeType === 'union')
    )
      slot.lastStrategy = reading.strategy;
    if (!projection.terminalSources.has(slot.id)) continue;
    consumed.add(field);
    replaceOwnSource(slot, projection.terminalSources.get(slot.id));
    slot.isOpaque = true;
    slot.children.clear();
    delete slot.itemChildren;
  }
  return surviving;
}
