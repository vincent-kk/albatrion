import { hasOwnProperty } from '@winglet/common-utils/lib';

import { parsePointer } from '@/schema-form/helpers/jsonPointer';
import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import {
  VALIDATION_DESTINATION_OWN,
  VALIDATION_DESTINATION_UNBOUND,
} from '@/schema-form/core/engine/foundations/constants/validationDestination';

import type { FieldNodeRecord } from '../../../../structures/record';
import { VALIDATION_DESTINATION_MISSING_FINAL } from '../../constants/validationDestination';
import { definesChild } from './walkValidationIssuePath/definesChild';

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
  if (!path) return { kind: VALIDATION_DESTINATION_OWN, node: root };
  const parsed = parsePointer(path);
  if (!parsed.isAbsolute) return null;
  let node = root;
  const { segments } = parsed;
  for (let index = 0; index < segments.length; index++) {
    const key = segments[index];
    if (typeof key !== 'string' || node.behavior.type === NODE_TYPE_VIRTUAL)
      return null;
    const children = node.__childrenByName__;
    if (children === null) return { kind: 'terminal', node };
    const child: Self | undefined = hasOwnProperty(children, key)
      ? children[key]
      : undefined;
    if (!child) {
      if (includeMissingFinalChild && index === segments.length - 1)
        return { kind: VALIDATION_DESTINATION_MISSING_FINAL, node };
      return definesChild(node, key)
        ? null
        : { kind: VALIDATION_DESTINATION_UNBOUND, node };
    }
    node = child;
  }
  return { kind: VALIDATION_DESTINATION_OWN, node };
};
