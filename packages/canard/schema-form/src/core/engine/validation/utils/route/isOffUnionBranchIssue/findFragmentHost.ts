import type { Nullable } from '@aileron/declare';

import { bindPointerTemplate } from '@/schema-form/helpers/jsonPointer';

import type { SchemaFragment } from '../../../../blueprint';
import type { FieldNodeRecord } from '../../../../record';

/**
 * Find the occurrence a fragment is bound at among an occurrence and its ancestors, matching
 * the fragment's host template as committed branch evidence does.
 * @param fragment - Fragment whose host template is matched.
 * @param node - Occurrence the search starts from.
 * @returns The nearest matching occurrence, or null when none on the parent chain matches.
 */
export const findFragmentHost = <Self extends FieldNodeRecord<Self>>(
  fragment: SchemaFragment,
  node: Self,
): Nullable<Self> => {
  let host: Nullable<Self> = node;
  while (
    host &&
    host.blueprintNode.path !== fragment.hostPath &&
    bindPointerTemplate(fragment.hostPath, host.path) !== host.path
  )
    host = host.__parent__;
  return host;
};
