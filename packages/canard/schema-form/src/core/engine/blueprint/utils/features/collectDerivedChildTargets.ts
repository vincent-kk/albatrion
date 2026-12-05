import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { readValidatedControls } from '../../../utils/controls/readValidatedControls';
import { emptyReadonlySet } from '../../../utils/emptyReadonlySet';
import type { BlueprintNode, PropertyDeclaration } from '../../types/node';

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
  const real = new Set<string>();
  const virtual = new Map<string, readonly string[]>();
  for (const { name, node, declarations } of host.childEntries) {
    if (node.kind === 'virtual') {
      if (node.fields) virtual.set(name, node.fields);
      if (declarations.some(hasDerivedRule))
        for (const member of node.fields ?? []) targets.add(member);
    } else {
      real.add(name);
      if (declarations.some(hasDerivedRule)) targets.add(name);
    }
  }
  for (const [index, node] of (host.prefixItems ?? []).entries())
    if (
      (host.prefixItemCandidates?.[index] ?? [node]).some((candidate) =>
        candidate.declarations.some(hasDerivedRule),
      )
    )
      targets.add(index);
  if (
    (host.itemCandidates ?? (host.item ? [host.item] : [])).some((candidate) =>
      candidate.declarations.some(hasDerivedRule),
    )
  )
    targets.add(null);
  for (const declaration of host.declarations) {
    const { schema, scope, isValidationOnly } = declaration;
    if (isValidationOnly || typeof schema !== 'object') continue;
    const controls = readValidatedControls(schema);
    if (!controls) continue;
    if (scope === 'fragment' && controls.derived !== undefined) {
      for (const name of real)
        if (
          isPlainObject(schema.properties) &&
          hasOwnProperty(schema.properties, name)
        )
          targets.add(name);
      for (const [index] of (host.prefixItems ?? []).entries())
        if (declaresItem(schema, index)) targets.add(index);
      if (host.item && declaresItem(schema, host.prefixItems?.length ?? 0))
        targets.add(null);
    }
    for (const group of controls.fields ?? []) {
      if (group.controls?.derived === undefined) continue;
      for (const name of group.targets)
        if (real.has(name)) targets.add(name);
        else for (const member of virtual.get(name) ?? []) targets.add(member);
    }
  }
  return targets.size ? targets : emptyReadonlySet;
}

/** Whether a field declaration supplies a formula to its own address. */
function hasDerivedRule({
  isValidationOnly,
  scope,
  schema,
}: PropertyDeclaration): boolean {
  return (
    !isValidationOnly &&
    scope === 'node' &&
    typeof schema === 'object' &&
    readValidatedControls(schema)?.derived !== undefined
  );
}

/** Whether a fragment's own shape declares this position. */
function declaresItem(
  { prefixItems, items, additionalItems }: Record<string, unknown>,
  index: number,
): boolean {
  const prefix = prefixItems ?? (isArray(items) ? items : undefined);
  const tail =
    prefixItems === undefined && isArray(items) ? additionalItems : items;
  return (isArray(prefix) && index in prefix) || isPlainObject(tail);
}
