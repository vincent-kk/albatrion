import { atOrBelow } from './atOrBelow';
import { canChangeTypes } from './canChangeTypes';
import type { Patch } from './declarations';

/**
 * Test whether a gate can affect a target before its own type interpretation.
 * @param patch - A possible contribution made by the gate.
 * @param path - Canonical path read by a declaration.
 * @returns Whether the contribution changes admission, the formula, or an enclosing view.
 */
export function affectsRaw(patch: Patch, path: string): boolean {
  const { field, facets } = patch;
  return (
    atOrBelow(field.path, path) &&
    (patch.active !== undefined ||
      patch.isLive !== undefined ||
      !field.template.isBase ||
      facets.derived !== undefined ||
      facets.omitEmpty !== undefined ||
      facets.omitTrailingEmpty !== undefined ||
      (field.path !== path && canChangeTypes(field, facets)))
  );
}
