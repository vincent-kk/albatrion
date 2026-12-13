// Frozen for judge W from src/core/engine/blueprint/utils/itemEntry/getItemEntries.ts at 544b08ba1.
import { appendSegment } from '../../../../../helpers/jsonPointer/utils/appendSegment';

import { getHostDerived } from '../../../utils/cache/derivedRecords';
import type { BlueprintChildEntry, BlueprintNode } from '@/schema-form/core/engine/blueprint/types/node';
import { createChildEntry } from '../children/createChildEntry';
import { getItemSchemaPath } from './getItemSchemaPath';

/** Entries belong to immutable templates and are allocated only for requested slots. */

/**
 * Bind every authored fold candidate to an array slot without creating runtime nodes.
 * @param template - Analyzed array template with prefix or common item blueprints
 * @param index - Nonnegative array position whose binding is requested
 * @returns Immutable bindings in authored candidate order, empty for undeclared slots
 */
export const getItemEntries = (
  template: BlueprintNode,
  index: number,
): readonly BlueprintChildEntry[] => {
  template.materializeChildren?.();
  let entries = getHostDerived<
    'itemEntries',
    (readonly BlueprintChildEntry[])[]
  >(template).itemEntries;
  if (!entries) {
    entries = [];
    getHostDerived<'itemEntries', (readonly BlueprintChildEntry[])[]>(
      template,
    ).itemEntries = entries;
  }
  if (index in entries) return entries[index];
  const prefix = template.prefixItems?.[index];
  const candidates = prefix
    ? (template.prefixItemCandidates?.[index] ?? [prefix])
    : (template.itemCandidates ?? (template.item ? [template.item] : []));
  const name = String(index);
  const path = appendSegment(template.path, index);
  const result = candidates.map((node) =>
    createChildEntry(
      node,
      name,
      path,
      template.path,
      getItemSchemaPath(template, index, node),
    ),
  );
  if (process.env.NODE_ENV !== 'production') Object.freeze(result);
  entries[index] = result;
  return result;
};
