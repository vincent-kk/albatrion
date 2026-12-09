// Frozen from 5d8267fd8 for the independent Solve oracle.
import type {
  BlueprintNode,
  SchemaTypeName,
} from '../../../../../../../../blueprint/index';
import { foldAllowedTypes } from '../../../../../../../../utils/nodeIdentity/foldAllowedTypes';
import { readNodeType } from '../../../../../../../../utils/nodeIdentity/readNodeType';

/**
 * Combine the address's authored kinds when selection supplies no kind.
 * @param anchor - Canonical template retaining the occurrence's storage address.
 * @param types - The static address kinds used by the reading.
 * @returns The existing row, or a row for the static kinds with the same storage identity.
 */
export function readAuthoredFallbackRow(
  anchor: BlueprintNode,
  types: readonly SchemaTypeName[],
): BlueprintNode {
  if (anchor.kind === 'virtual') return anchor;
  const { kind, schemaType, isNullable } = readNodeType(types);
  if (
    foldAllowedTypes(schemaType) === foldAllowedTypes(anchor.schemaType) &&
    isNullable === anchor.isNullable
  )
    return anchor;
  return Object.freeze(
    Object.create(anchor, {
      kind: { value: kind },
      schemaType: { value: schemaType },
      strategyCapability: {
        value:
          kind !== 'union' || anchor.hasUnionLayoutChildren
            ? anchor.strategyCapability
            : { kind: 'terminal', requiresSoleLayout: true },
      },
      isNullable: { value: isNullable },
    }),
  );
}
