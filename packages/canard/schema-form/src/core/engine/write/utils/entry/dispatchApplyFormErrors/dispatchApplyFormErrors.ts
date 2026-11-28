import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { FieldNodeRecord } from '../../../../record';
import {
  type ValidationIssue,
  type ValidationIssueDestination,
  walkValidationIssuePath,
} from '../../../../validation';
import { dispatchBatch } from '../dispatchBatch';
import { dispatchSetExternalErrors } from '../dispatchSetExternalErrors';
import { replaceNestedExternalErrors } from './utils/replaceNestedExternalErrors';

/**
 * Apply one Form-prop error list to the root and its live recipients in one wave.
 * @param root - Live root that owns the full external list.
 * @param errors - Current Form-prop list.
 * @param previous - Previous list whose retired own-error recipients must be cleared.
 * @param origin - Binding phase controlling the outer delivery origin.
 */
export const dispatchApplyFormErrors = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  errors: readonly ValidationIssue[],
  previous: readonly ValidationIssue[],
  origin: 'load' | 'write',
): void => {
  const destinations = new Map<
    string,
    ValidationIssueDestination<Self> | null
  >();
  /**
   * Reuse a walk for repeated paths across both prop lists during this application.
   * @param path - Error data pointer.
   * @returns Its live destination, or null when the walk cannot assign the issue.
   */
  const findDestination = (path: string) => {
    let destination = destinations.get(path);
    if (destination === undefined) {
      destination = walkValidationIssuePath(root, path);
      destinations.set(path, destination);
    }
    return destination;
  };
  const own = new Map<Self, ValidationIssue[]>();
  let nested: Map<Self, ValidationIssue[]> | undefined;
  for (const issue of errors) {
    const destination = findDestination(issue.dataPath);
    if (!destination) continue;
    const { kind, node } = destination;
    if (kind !== 'nested' && node === root) continue;
    const groups = kind === 'nested' ? (nested ??= new Map()) : own;
    const group = groups.get(node);
    if (group) group.push(issue);
    else groups.set(node, [issue]);
  }
  const retired = new Set<Self>();
  for (const issue of previous) {
    const destination = findDestination(issue.dataPath);
    if (!destination || destination.kind === 'nested') continue;
    const { node } = destination;
    if (node !== root && !own.has(node)) retired.add(node);
  }
  dispatchBatch(
    root,
    () => {
      dispatchSetExternalErrors(root, errors);
      for (const [node, group] of own) dispatchSetExternalErrors(node, group);
      for (const node of retired) dispatchSetExternalErrors(node, EMPTY_ARRAY);
      replaceNestedExternalErrors(root, nested);
    },
    origin,
  );
};
