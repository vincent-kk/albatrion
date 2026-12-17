import { getItemEntries } from '../../../../../structures/blueprint';
import type { BlueprintChildEntry } from '../../../../../structures/blueprint';
import type { EdgeInput } from '../../../structures/contract/types/formInput';
import { EDGE_NOT_DESCRIBED_MESSAGE } from '../constants/errorMessages';
import { edgeSources } from './sources/edgeSources';

/**
 * Read the blueprint child entry an edge binds at a position, which the record factory takes to create the record of a
 * lifetime arriving through that edge (`createPublishedChild`). A property or virtual edge binds one entry whatever the
 * position. An item or prefix edge binds an entry per position: it is the product's own entry for that position and
 * the edge's template, built by `getItemEntries` (structures/blueprint/utils/itemEntry/getItemEntries.ts:16-50: name
 * `String(position)`, path per position), which keeps it on the array template, so a position costs one allocation per
 * candidate the first time any reader asks for it and a lookup after; what is kept is bounded by the positions ever
 * requested on that template.
 * @param edge - An edge described by `describeBlueprint`.
 * @param position - The lifetime's position (the last segment of its address); read only for item and prefix edges.
 * @returns The child entry; undefined for the root edge.
 * @throws Error when the edge was not described by `describeBlueprint`, or when an item or prefix edge gets no
 * nonnegative integer position
 */
export function readEntry(edge: EdgeInput, position?: number): BlueprintChildEntry | undefined {
  const source = edgeSources.get(edge);
  if (!source) throw new Error(EDGE_NOT_DESCRIBED_MESSAGE);
  const { host, node } = source;
  if (!host) return source.entry;
  if (position === undefined || !Number.isInteger(position) || position < 0) throw new Error('An item or prefix edge needs a position');
  return getItemEntries(host, position).find((entry) => entry.node === node);
}
