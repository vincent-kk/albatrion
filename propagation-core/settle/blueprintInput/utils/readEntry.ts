import type { BlueprintChildEntry } from '../../../blueprint';
import type { EdgeInput } from '../../types/engineContract/formInput';
import { edgeSources } from './sources/edgeSources';

/**
 * Read the blueprint child entry an edge binds, which the record factory takes to create the record of a lifetime
 * arriving through that edge (`createPublishedChild`).
 * @param edge - An edge described by `describeBlueprint`.
 * @returns The child entry; undefined for the root edge and for item and prefix positions.
 * @throws Error when the edge was not described by `describeBlueprint`
 */
export function readEntry(edge: EdgeInput): BlueprintChildEntry | undefined {
  const source = edgeSources.get(edge);
  if (!source) throw new Error('An edge was not described by describeBlueprint');
  return source.entry;
}
