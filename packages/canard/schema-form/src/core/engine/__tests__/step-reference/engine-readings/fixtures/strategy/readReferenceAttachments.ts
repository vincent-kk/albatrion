import type { Field } from '../../../types';

/**
 * Resolve reference handler ordinals to their authored declaration paths.
 * @param fields - Bound and retained occurrences in the reference layout.
 * @returns Authored declaration paths by local handler ordinal.
 */
export function readReferenceAttachments(
  fields: readonly Field[],
): ReadonlyMap<number, string> {
  const paths = new Map<number, string>();
  for (const { template: bound } of fields) {
    for (const handler of bound.base.handlers ?? [])
      paths.set(handler.order, handler.schemaPath);
    for (const gate of bound.gates)
      for (const branch of gate.branches)
        for (const { facets } of branch)
          for (const handler of facets.handlers ?? [])
            paths.set(handler.order, handler.schemaPath);
  }
  return paths;
}
