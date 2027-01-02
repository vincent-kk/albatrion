import type { FieldNodeRecord, Publication } from '../../../../../../../structures/record';
import { collectWatchAffectedPaths } from '../../events/collectWatchAffectedPaths';

/**
 * Collect the records that may have a change to publish although the settlement did not list them as changed.
 * @param context - Final settlement observations
 * @param emitting - Fields with a current or held input emission
 * @returns Those fields, the root, moved records, watchers of a changed path or context, and records whose revision is owed
 */
export const collectPublicationCandidates = <
  Self extends FieldNodeRecord<Self>,
>(
  context: Publication<Self>,
  emitting: Iterable<Self> | undefined,
): Set<unknown> => {
  const runtime = context.root.runtime;
  const watchIndex = runtime.deliveryWatchIndex;
  const affectedPaths = collectWatchAffectedPaths(context);
  const candidates = new Set<unknown>();
  for (const node of emitting ?? []) candidates.add(node);
  candidates.add(context.root);
  for (const change of context.pathChanges) candidates.add(change.node);
  if (watchIndex) {
    if (runtime.deliveredContext !== runtime.context)
      for (const watcher of watchIndex.contextNodes) candidates.add(watcher);
    if (affectedPaths)
      for (const path of affectedPaths)
        watchIndex.collectAffected(path, candidates);
  }
  for (const node of runtime.revisionNodes ?? []) candidates.add(node);
  return candidates;
};
