import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { Optional } from '@aileron/declare';

import type { FieldNodeRecord } from '../../../../../structures/record';
import type { ValidationIssue } from '../../../../validate';
import { rebuildRootExternalErrors } from './rebuildRootExternalErrors';

/** Annotates the lazily created `externalContributions`; an argument-less `new Map()` would be `Map<any, any>`. */
type ExternalContributions = Map<unknown, readonly { dataPath: string }[]>;

/**
 * Record one non-root node's external change for the root list; apply it now outside an entry.
 * Inside an entry (batch or write) the nodes accumulate and the root list is rebuilt once when
 * the outermost entry exits or before the next delivery wave.
 * A list the node took and gave up between two rebuilds counts as contributed, since the root can have been given the
 * same references in that entry.
 * @param node - Non-root occurrence whose external issues were just replaced or removed
 * @param previous - The list the node held until now, when any
 * @returns Nothing; the root event joins the caller's delivery
 */
export const propagateExternalErrorsToRoot = <
  Self extends FieldNodeRecord<Self>,
>(
  node: Self,
  previous: Optional<readonly ValidationIssue[]>,
): void => {
  const root = node.rootNode;
  const runtime = root.runtime;
  const pending = (runtime.pendingExternalErrorNodes ??= new Set());
  if (previous?.length && pending.has(node)) {
    const contributions: ExternalContributions =
      (runtime.externalContributions ??= new Map());
    contributions.set(node, [
      ...(contributions.get(node) ?? EMPTY_ARRAY),
      ...previous,
    ]);
  }
  pending.add(node);
  if (!runtime.entryDepth) rebuildRootExternalErrors(root);
};
