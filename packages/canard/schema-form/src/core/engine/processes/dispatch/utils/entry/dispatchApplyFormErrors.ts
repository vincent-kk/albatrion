import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import {
  VALIDATION_DESTINATION_UNBOUND,
} from '@/schema-form/core/engine/foundations/constants/validationDestination';

import type { FieldNodeRecord } from '../../../../structures/record';
import {
  type ValidationIssue,
  type ValidationIssueDestination,
} from '../../../validate';
import { dispatchBatch } from './dispatchBatch';
import { dispatchSetExternalErrors } from './dispatchSetExternalErrors';
import { replaceUnboundExternalErrors } from './utils/replaceUnboundExternalErrors';
import { resolveExternalErrorDestination } from './utils/resolveExternalErrorDestination';

/**
 * Apply one Form-prop error list to the root and its live recipients in one wave.
 * @param root - Live root that owns the full external list.
 * @param errors - Current Form-prop list.
 * @param previous - Previous prop list for a root without recorded Form-prop recipients.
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
   * Reuse a destination for repeated paths across both prop lists during this application.
   * @param path - Error data pointer.
   * @returns Its live destination, or null when no live node owns the issue.
   */
  const findDestination = (path: string) => {
    let destination = destinations.get(path);
    if (destination === undefined) {
      destination = resolveExternalErrorDestination(root, path);
      destinations.set(path, destination);
    }
    return destination;
  };
  const own = new Map<Self, ValidationIssue[]>();
  let unbound: Map<Self, ValidationIssue[]> | undefined;
  for (const issue of errors) {
    const destination = findDestination(issue.dataPath);
    if (!destination) continue;
    const { kind, node } = destination;
    if (kind !== VALIDATION_DESTINATION_UNBOUND && node === root) continue;
    const groups = kind === VALIDATION_DESTINATION_UNBOUND ? (unbound ??= new Map()) : own;
    const group = groups.get(node);
    if (group) group.push(issue);
    else groups.set(node, [issue]);
  }
  dispatchBatch(
    root,
    () => {
      const runtime = root.runtime;
      const priorGroups = runtime.formExternalErrorGroups;
      for (const [node, group] of own) dispatchSetExternalErrors(node, group);
      if (priorGroups) {
        for (const node of priorGroups.keys())
          if (!own.has(node)) dispatchSetExternalErrors(node, EMPTY_ARRAY);
      } else {
        for (const issue of previous) {
          const destination = findDestination(issue.dataPath);
          if (destination && destination.kind !== VALIDATION_DESTINATION_UNBOUND) {
            const { node } = destination;
            if (node !== root && !own.has(node))
              dispatchSetExternalErrors(node, EMPTY_ARRAY);
          }
        }
      }
      runtime.formExternalErrorGroups = own;
      // Last, so that what the recipients of the previous list give up takes nothing out of this one.
      dispatchSetExternalErrors(root, errors);
      replaceUnboundExternalErrors(root, unbound);
    },
    origin,
  );
};
