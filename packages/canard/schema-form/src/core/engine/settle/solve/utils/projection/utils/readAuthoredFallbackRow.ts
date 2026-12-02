import type { BlueprintNode, SchemaTypeName } from '../../../../../blueprint';
import { foldAllowedTypes } from '../../../../../utils/nodeIdentity/foldAllowedTypes';

/**
 * Combine the address's authored kinds when selection supplies no kind.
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
    if (typeof schemaType === 'string') {
      if (schemaType !== 'null') types.add(schemaType);
    } else if (schemaType !== undefined)
      for (const type of schemaType) types.add(type);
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
    ({ kind, strategyCapability }) =>
      kind === 'union' && strategyCapability.kind !== 'terminal',
  )
    ? 'branch'
    : 'terminal';
  return Object.freeze(
    Object.create(anchor, {
      kind: { value: 'union' },
      schemaType: { value: Object.freeze(schemaType) },
      strategy: { value: strategy },
      strategyCapability: { value: anchor.strategyCapability },
      isNullable: { value: isNullable },
    }),
  );
}
