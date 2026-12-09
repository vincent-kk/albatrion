import { emptyReadonlySet } from '../../../utils/emptyReadonlySet';
import type { BlueprintNode, PropertyDeclaration } from '../../types/node';
import { hasStoredDerivation } from './hasStoredDerivation';
import type { StoredDerivation, StoredVirtualTarget } from './storedDerivation';
import { targetsStoredChild } from './targetsStoredChild';

/** Property names, fixed array positions, and the repeated tail (`null`). */
type DerivedChildAddress = string | number | null;

/**
 * Collect all declarations that address an immediate real child with a derived rule.
 * @param host - One candidate template, with its direct recursive edges materialized.
 * @returns Typed child addresses independent of selection and runtime values.
 */
export function collectDerivedChildTargets(
  host: BlueprintNode,
): ReadonlySet<DerivedChildAddress> {
  const targets = new Set<DerivedChildAddress>();
  const owners: StoredDerivation[] = host.declarations.flatMap(
    ({ schema, scope, isValidationOnly }) =>
      !isValidationOnly && typeof schema === 'object'
        ? [{ schema, isFragment: scope === 'fragment' }]
        : [],
  );
  const groups: StoredVirtualTarget[] = host.childEntries.flatMap(({ name, node, declarations }) =>
    node.kind === 'virtual' && node.fields
      ? [{ name, members: node.fields, hasDerivation: declarations.some(hasDerivedRule) }]
      : [],
  );
  for (const { name, node, declarations } of host.childEntries)
    if (node.kind !== 'virtual' &&
      (declarations.some(hasDerivedRule) || targetsStoredChild(owners, name, groups)))
      targets.add(name);
  for (const [index, node] of (host.prefixItems ?? []).entries())
    if (
      (host.prefixItemCandidates?.[index] ?? [node]).some((candidate) =>
        candidate.declarations.some(hasDerivedRule),
      ) ||
      targetsStoredChild(owners, index, groups)
    )
      targets.add(index);
  if (host.item &&
    ((host.itemCandidates ?? [host.item]).some((candidate) =>
      candidate.declarations.some(hasDerivedRule),
    ) ||
    targetsStoredChild(owners, host.prefixItems?.length ?? 0, groups))
  ) targets.add(null);
  return targets.size ? targets : emptyReadonlySet;
}

/**
 * Read the own-field part of a compiled declaration.
 * @param declaration - One declaration with its authored role.
 * @returns Whether it supplies a formula to this field itself.
 */
function hasDerivedRule({ isValidationOnly, scope, schema }: PropertyDeclaration): boolean {
  return !isValidationOnly && scope === 'node' && typeof schema === 'object' &&
    hasStoredDerivation(schema.controls);
}
