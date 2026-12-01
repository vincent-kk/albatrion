import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintNode, SchemaTypeName } from '../../../../../blueprint';
import { foldAllowedTypes } from '../../../../../utils/nodeIdentity/foldAllowedTypes';

/**
 * Combine authored candidate rows when selection supplies no row of its own.
 * @param anchor - Canonical template retaining the occurrence's storage address.
 * @param templates - Authored layouts that can reach this address.
 * @returns The original row for one kind, or a union across distinct kinds.
 */
export function readAuthoredFallbackRow(
  anchor: BlueprintNode,
  templates: readonly BlueprintNode[],
): BlueprintNode {
  if (templates.length < 2 || anchor.kind === 'virtual') return anchor;
  const types = new Set<SchemaTypeName>();
  let isNullable = false;
  for (const { schemaType, isNullable: nullable } of templates) {
    if (isArray(schemaType)) {
      for (const type of schemaType) types.add(type);
    } else if (schemaType !== undefined && schemaType !== 'null')
      types.add(schemaType);
    isNullable ||= nullable;
  }
  if (types.has('number')) types.delete('integer');
  const schemaType = [...types];
  if (
    foldAllowedTypes(schemaType) === foldAllowedTypes(anchor.schemaType) &&
    isNullable === anchor.isNullable
  )
    return anchor;
  if (schemaType.length < 2) return anchor;
  const strategy = templates.some(
    ({ kind, strategy }) => kind === 'union' && strategy === 'branch',
  )
    ? 'branch'
    : 'terminal';
  return Object.freeze(
    Object.create(anchor, {
      kind: { value: 'union' },
      schemaType: { value: Object.freeze(schemaType) },
      strategy: { value: strategy },
      isNullable: { value: isNullable },
    }),
  );
}
