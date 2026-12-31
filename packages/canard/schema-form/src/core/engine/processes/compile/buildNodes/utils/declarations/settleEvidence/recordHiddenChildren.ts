import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';
import { EVIDENCE_KEY_IS_ALWAYS_HIDDEN } from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import type {
  ContainerKind,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import { readSchemaObject } from '../../../../utils/analyze/readSchemaObject';
import { canShow } from '../../nodeTypes/resolveNodeTypes/canShow';
import { listExcluding } from '../../nodeTypes/resolveNodeTypes/listExcluding';
import { statesType } from '../recordAlternatives/statesType';

/**
 * Note on the declarations that state a type which of them write rows or names that a type hides as long as the field shows. No part of
 * a loaded value is theirs: it stays whole and comes back with the field.
 * @param declarations - Every contribution to the slot, before any is published.
 */
export function recordHiddenChildren(
  declarations: readonly PropertyDeclaration[],
): void {
  const shows = (container: ContainerKind): boolean =>
    canShow(declarations, listExcluding(declarations, container));
  for (const each of declarations) {
    if (!statesType(each)) continue;
    const { properties, items, prefixItems } = readSchemaObject(each.schema);
    const hasNames = properties !== undefined;
    const hasRows = (items ?? prefixItems) !== undefined;
    if (!hasNames && !hasRows) continue;
    if (!(hasNames && shows(SCHEMA_TYPE_OBJECT)) && !(hasRows && shows(SCHEMA_TYPE_ARRAY)))
      Object.defineProperty(each, EVIDENCE_KEY_IS_ALWAYS_HIDDEN, { value: true });
  }
}
