import type { BorrowPart } from './composition';

/**
 * Place independent authored subtrees at fresh keys of a branch object.
 * @param path - Live address of the object
 * @param entries - Unique property names and their already-addressed parts
 * @returns A branch object with replacement and reset operations and descendant actions
 */
export function placeBorrowParts(path: string, entries: readonly (readonly [string, BorrowPart])[]): BorrowPart {
  // MODEL Templates and the whole-object write replace the authored object and its children.
  const properties = Object.fromEntries(entries.map(([name, part]) => [name, part.schema]));
  const value = Object.fromEntries(entries.map(([name, part]) => [name, part.value]));
  return {
    schema: { type: 'object', properties }, value,
    features: entries.flatMap(([, part]) => part.features),
    placements: entries.flatMap(([, part]) => part.placements ?? []),
    actions: [
      () => [
        { kind: 'write', path, value: structuredClone(value) },
        { kind: 'reset', path },
      ],
      ...entries.flatMap(([, part]) => part.actions),
    ],
  };
}
