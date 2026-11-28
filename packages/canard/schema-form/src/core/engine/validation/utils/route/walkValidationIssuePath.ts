import { hasOwnProperty } from '@winglet/common-utils/lib';

import { parsePointer } from '@/schema-form/helpers/jsonPointer';

import type { BlueprintNode } from '../../../blueprint';
import { getDeclaredChildNames } from '../../../blueprint';
import type { FieldNodeRecord } from '../../../record';
import { isCanonicalArrayIndex } from '../../../utils/paths/isCanonicalArrayIndex';

/** Live ownership selected before validator-specific hiding and rejected-key attribution. */
export type ValidationIssueDestination<Self> = {
  /** How the path reached its owner: full path, terminal prefix, or undefined child. */
  readonly kind: 'own' | 'terminal' | 'nested';
  /** Node reached by the data path or its nearest live prefix. */
  readonly node: Self;
};

/**
 * Walk live children until the path ends or the first missing child determines ownership.
 * @param root - Live root whose blueprint describes every possible mounted field.
 * @param path - Data pointer, with the empty string denoting the root.
 * @returns The destination, or null for unreadable paths, paths below virtual groups, and defined but absent fields.
 */
export const walkValidationIssuePath = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  path: string,
): ValidationIssueDestination<Self> | null => {
  if (!path) return { kind: 'own', node: root };
  const parsed = parsePointer(path);
  if (!parsed.isAbsolute) return null;
  let node = root;
  for (const key of parsed.segments) {
    if (typeof key !== 'string' || node.behavior.type === 'virtual')
      return null;
    const children = node.__childrenByName__;
    if (children === null) return { kind: 'terminal', node };
    const child: Self | undefined = hasOwnProperty(children, key)
      ? children[key]
      : undefined;
    if (!child)
      return definesChild(node.blueprintNode, key)
        ? null
        : { kind: 'nested', node };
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
  return (
    isCanonicalArrayIndex(key) &&
    Boolean(
      template.item ||
        template.itemCandidates?.length ||
        template.prefixItems?.[Number(key)] ||
        template.prefixItemCandidates?.[Number(key)]?.length,
    )
  );
};
