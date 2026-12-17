import type {
  StoredSourceAddress,
} from '../../../../../../structures/blueprint';
import { targetsStoredChild } from '../../../../utils/features/targetsStoredChild';
import type {
  OpaqueLocation,
  OpaqueSourceChildren,
} from './opaqueSourceAddress';
import { readOpaqueChildLocation } from './readOpaqueChildLocation';

/**
 * Bind a typed child as part of an opaque source layout.
 * @param owner - Parent's authored declarations, virtual groups and child cache.
 * @param token - Literal key or numeric position in the raw payload.
 * @param build - Template builder for surviving authored child declarations.
 * @returns Child template with the shared derived filter applied to this edge.
 */
export function readOpaqueAddressChild(
  owner: OpaqueSourceChildren,
  token: string | number,
  build: (locations: readonly OpaqueLocation[]) => StoredSourceAddress,
): StoredSourceAddress | undefined {
  const { fixed, declarations, groups, children } = owner;
  const part = typeof token === 'number' ? Math.min(token, fixed) : token;
  const cached = children.get(part);
  if (cached) return cached;
  const inputs = declarations.flatMap((declaration) => {
    const location = readOpaqueChildLocation(declaration, part);
    return location ? [location] : [];
  });
  if (inputs.length === 0) return;
  const shape = build(inputs);
  const child = targetsStoredChild(declarations, part, groups)
    ? { ...shape, isDerived: true }
    : shape;
  children.set(part, child);
  return child;
}
