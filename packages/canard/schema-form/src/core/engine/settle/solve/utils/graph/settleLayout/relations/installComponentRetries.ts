import type { ComponentRetry, ComponentRetryReason } from './componentEntries';
import type { LayoutRelation } from './layoutRelation';
import type { LayoutRelationJournal } from './LayoutRelationJournal';
import { readComponentRank } from './readComponentRank';

/**
 * Embed the outstanding attempts in the owning relation's existing component coordinates.
 * @param graph - Relation of the completed layout
 * @param recorded - Links decoded from that relation before settlement
 * @param pending - Components whose canonical work could not be certified
 * @param journal - Restoration scope when this layout is speculative
 */
export function installComponentRetries(
  graph: LayoutRelation,
  recorded: ReadonlyMap<number, ComponentRetry> | undefined,
  pending: ReadonlyMap<number, ComponentRetryReason> | undefined,
  journal?: LayoutRelationJournal,
): void {
  if (!recorded && !pending) return;
  const { componentEntries } = graph;
  const width = graph.readerIds.length;
  for (const ordinal of recorded?.keys() ?? []) {
    if (pending?.has(ordinal)) continue;
    const before = componentEntries[ordinal];
    journal?.capture(graph, String(ordinal), () => () => { componentEntries[ordinal] = before; });
    if (typeof before === 'object') componentEntries[ordinal] = { members: before.members, rank: before.rank };
    else {
      const rank = readComponentRank(before, ordinal, width);
      if (rank === ordinal) delete componentEntries[ordinal];
      else componentEntries[ordinal] = rank;
    }
  }
  let next = -1;
  for (const [ordinal, reason] of pending ?? []) {
    const before = componentEntries[ordinal];
    const previous = recorded?.get(ordinal);
    if (previous?.next !== next || previous.reason !== reason) {
      journal?.capture(graph, String(ordinal), () => () => { componentEntries[ordinal] = before; });
      componentEntries[ordinal] = typeof before === 'object'
        ? { members: before.members, rank: before.rank, retry: { reason, next } }
        : -1 - readComponentRank(before, ordinal, width) - width * (2 * (next + 1) + Number(reason === 'uncertified sweep'));
    }
    next = ordinal;
  }
  const head = graph.retryOrdinal;
  const installed = next < 0 ? undefined : next;
  if (head !== installed) {
    journal?.capture(graph, 'head', () => () => { graph.retryOrdinal = head; });
    graph.retryOrdinal = installed;
  }
}
