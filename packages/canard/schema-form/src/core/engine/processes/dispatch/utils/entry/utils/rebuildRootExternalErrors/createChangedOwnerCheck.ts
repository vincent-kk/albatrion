import type { Fn } from '@aileron/declare';

import {
  VALIDATION_DESTINATION_UNBOUND,
} from '@/schema-form/core/engine/foundations/constants/validationDestination';

import type { FieldNodeRecord } from '../../../../../../structures/record';
import { resolveExternalErrorDestination } from '../resolveExternalErrorDestination';

/**
 * Create the test whether an issue of the root's list belongs to a changed node's own errors.
 * @param root - Live form root the paths start from
 * @param changedNodes - Attached nodes whose external issues changed
 * @returns A test of one data path, which walks each distinct path once
 */
export const createChangedOwnerCheck = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  changedNodes: ReadonlySet<Self>,
): Fn<[path: string], boolean> => {
  const resolved = new Map<string, Self | null>();
  return (path) => {
    let node = resolved.get(path);
    if (node === undefined) {
      const destination = resolveExternalErrorDestination(root, path);
      node =
        destination && destination.kind !== VALIDATION_DESTINATION_UNBOUND ? destination.node : null;
      resolved.set(path, node);
    }
    return node !== null && changedNodes.has(node);
  };
};
