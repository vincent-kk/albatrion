import { hasOwnProperty } from '@winglet/common-utils/lib';

import { atOrBelow } from './atOrBelow';
import { canChangeTypes } from './canChangeTypes';
import type { Patch } from './declarations';

/**
 * Test whether a gate can affect a target before its own type interpretation.
 * @param patch - A possible contribution made by the gate.
 * @param path - Canonical path read by a declaration.
 * @param readsStored - Whether the read includes candidate-owned descendants.
 * @returns Whether the contribution changes admission, the formula, or an enclosing view.
 */
export function affectsRaw(patch: Patch, path: string, readsStored = false): boolean {
  const { field, facets } = patch;
  if (readsStored && field.path !== path && atOrBelow(path, field.path))
    return !field.template.base.types && canChangeTypes(field, facets);
  return (
    atOrBelow(field.path, path) &&
    (patch.active !== undefined ||
      patch.isLive !== undefined ||
      !field.template.isBase ||
      (!readsStored && hasOwnProperty(facets, 'derived')) ||
      (field.path !== path && canChangeTypes(field, facets)))
  );
}
