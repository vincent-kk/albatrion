import { listFields } from '../../../listFields';
import type { State, Template } from '../../../types';

/**
 * Resolve reference handler ordinals to their authored declaration paths.
 * @param template - Independent compilation of the same authored schema.
 * @param state - Reference state supplying the bound and retained occurrences.
 * @returns Authored declaration paths by local handler ordinal.
 */
export function readReferenceAttachments(
  template: Template,
  state: State,
): ReadonlyMap<number, string> {
  const paths = new Map<number, string>();
  for (const { template: bound } of listFields(template, state.sources)) {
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
