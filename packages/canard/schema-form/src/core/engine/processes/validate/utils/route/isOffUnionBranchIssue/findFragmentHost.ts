import type { Nullable } from '@aileron/declare';

import {
  isDescendantPath,
  parsePointerSegments,
} from '@/schema-form/helpers/jsonPointer';

import type { SchemaFragment } from '../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../structures/record';

/**
 * Follow the authored host relation from a concrete base occurrence.
 * @param fragment - Enclosing fragment whose host must be on the base's path.
 * @param base - Fragment bound at the concrete occurrence.
 * @param node - Concrete occurrence of the base.
 * @returns The corresponding live ancestor, or null when the relation cannot be followed.
 */
export const findFragmentHost = <Self extends FieldNodeRecord<Self>>(
  fragment: SchemaFragment,
  base: SchemaFragment,
  node: Self,
): Nullable<Self> => {
  if (fragment.hostPath === base.hostPath) return node;
  if (!isDescendantPath(base.hostPath, fragment.hostPath)) return null;
  const distance =
    parsePointerSegments(base.hostPath).length -
    parsePointerSegments(fragment.hostPath).length;
  let host: Nullable<Self> = node;
  for (let edge = 0; host && edge < distance; edge++)
    host = host.__parent__;
  return host;
};
