import { hasOwnProperty } from '@winglet/common-utils/lib';

import { parsePointer } from '@/schema-form/helpers/jsonPointer';

import type { BlueprintNode } from '../../../blueprint';
import { getDeclaredChildNames } from '../../../blueprint';
import type { FieldNodeRecord } from '../../../record';
import { isCanonicalArrayIndex } from '../../../utils/paths/isCanonicalArrayIndex';

/** Live ownership selected before validator-specific hiding and rejected-key attribution. */
export type ValidationIssueDestination<Self> = {
  /** Whether the path ends at a node, at a terminal prefix, or below a missing child. */
  readonly kind: 'own' | 'terminal' | 'unbound' | 'missing-final';
  /** Node reached by the data path or its nearest live prefix. */
  readonly node: Self;
};

/**
 * Walk live children until the path ends or the first missing child determines ownership.
 * @param root - Live root whose blueprint describes every possible mounted field.
 * @param path - Data pointer, with the empty string denoting the root.
 * @param includeMissingFinalChild - Return the branch for a forbidden value one segment below it, regardless of the blueprint.
 * @returns The destination, or null for unreadable paths, paths below virtual groups, and excluded absent fields.
 */
export const walkValidationIssuePath = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  path: string,
  includeMissingFinalChild = false,
): ValidationIssueDestination<Self> | null => {
  if (!path) return { kind: 'own', node: root };
  const parsed = parsePointer(path);
  if (!parsed.isAbsolute) return null;
  let node = root;
  const { segments } = parsed;
  for (let index = 0; index < segments.length; index++) {
    const key = segments[index];
    if (typeof key !== 'string' || node.behavior.type === 'virtual')
      return null;
    const children = node.__childrenByName__;
    if (children === null) return { kind: 'terminal', node };
    const child: Self | undefined = hasOwnProperty(children, key)
      ? children[key]
      : undefined;
    if (!child) {
      if (includeMissingFinalChild && index === segments.length - 1)
        return { kind: 'missing-final', node };
      return definesChild(node.blueprintNode, key)
        ? null
        : { kind: 'unbound', node };
    }
    node = child;
  }
  return { kind: 'own', node };
};

/**
 * Check the blueprint at the first missing address without preparing live entries.
 * @param template - Immutable blueprint of the branch reached by the walk.
 * @param key - Decoded segment with no live child at this branch.
 * @returns Whether the blueprint can build a child at this segment.
 */
const definesChild = (template: BlueprintNode, key: string): boolean => {
  if (template.kind !== 'array')
    return getDeclaredChildNames(template).has(key);
  if (!isCanonicalArrayIndex(key)) return false;
  template.materializeChildren?.();
  return Boolean(
    template.item ||
      template.itemCandidates?.length ||
      template.prefixItems?.[Number(key)] ||
      template.prefixItemCandidates?.[Number(key)]?.length,
  );
};
