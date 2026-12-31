import type { Portion } from '../../../../../structures/state/types/portion';

/**
 * Read what an address itself keeps of a value that its former place divided, for a field that shows no such container. The parts that
 * belonged to fields are originals, which no other field may show as its own.
 * @param portion - An object with its fields, or a list with its rows.
 * @returns The keys of the object, or the list with an empty place for every row of a field.
 */
export const readOwnPart = (
  portion: Exclude<Portion, { kind: 'whole' }>,
): unknown =>
  portion.kind === 'object' ? portion.own : portion.rows.map(({ own }) => own);
