import {
  JSONPointer as $,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';
import {
  UNREGISTERED_IDENTIFIER_UNREAD,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/schemaResource';

import type {
  SchemaResourceIndex,
} from '../../../../../../structures/blueprint';

/**
 * Find an unregistered identifier in the document, or an unread identifier along a reference path.
 * @param index - Registrations and excluded identifier locations for this document.
 * @param schemaPath - Canonical end of the path. Omit it to ask whether routing must keep all issues.
 * @param resourcePath - Beginning of a pointer walk. Defaults to the document root.
 * @returns An offending object position, if one exists. Empty and legacy fragment-only identifiers
 *   are read without establishing resources, so they only affect the document-wide routing guard.
 */
export const findUnregisteredIdentifier = (
  index: SchemaResourceIndex,
  schemaPath?: string,
  resourcePath: string = $.Fragment,
): string | undefined => {
  const { unregisteredIdentifiers } = index;
  if (!unregisteredIdentifiers.size) return undefined;
  if (schemaPath === undefined)
    return unregisteredIdentifiers.keys().next().value;
  for (
    let prefix = schemaPath;
    prefix !== $.Fragment && prefix !== $.Root;
    prefix = resolvePointer(prefix, $.Parent)
  ) {
    if (unregisteredIdentifiers.get(prefix) === UNREGISTERED_IDENTIFIER_UNREAD)
      return prefix;
    if (prefix === resourcePath) break;
  }
  return undefined;
};
