import type { Fn } from '@aileron/declare';

import {
  JSONPointer as $,
  isDescendantPath,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord } from '../../../../structures/record';
import { isWithinPaths } from './isWithinPaths';

/**
 * Index requested identities and strict ancestor paths for one routing pass.
 * @param scopes - The records of the request (`listValidationScopes`).
 * @returns Membership predicate that excludes a different node at an equal path
 */
export const createValidationScope = <Self extends FieldNodeRecord<Self>>(
  scopes: readonly Self[],
): Fn<[node: Self], boolean> => {
  const [only] = scopes;
  if (scopes.length === 1)
    return (node) => node === only || isDescendantPath(node.path, only.path);
  const identities = new Set(scopes);
  const paths = new Set(scopes.map(({ path }) => path));
  return (node) =>
    identities.has(node) ||
    (node.path !== $.Root &&
      isWithinPaths(resolvePointer(node.path, $.Parent), paths));
};
