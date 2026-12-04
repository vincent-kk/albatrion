import type { LoadProtection } from '../../../../../types/sourceState';
import type { Equation } from '../../../../types/equation';
import type { ProjectedField } from '../../../../types/projectedField';
import { collectReplacementPointers } from '../../collectReplacementPointers';
import type { EquationReadIndex } from '../../equationDependencies/equationReadIndex';
import { indexEquationReads } from '../../equationDependencies/indexEquationReads';
import { alignRelationReaders } from './alignRelationReaders';
import { appendReaderIndex } from './appendReaderIndex';
import { collectReaderFootprints } from './collectReaderFootprints';
import type { LayoutRelation } from './layoutRelation';
import { patchWriterRows } from './patchWriterRows';
import type { ReadIncidence } from './readIncidence';
import { removeReaderIncidences } from './removeReaderIncidences';

/** Empty relations own neither reader incidences nor recycled identities. */
let emptyIndex: EquationReadIndex | undefined;

/**
 * Update indexed reader incidences and install both directions before scheduling.
 * @param previous - Existing graph or absence before the first canonical layout
 * @param equations - Current bound occurrences in authoring order
 * @param layout - Provisional tree used for raw type replacement evidence
 * @param trimmed - Current suffix masking hosts
 * @param load - Active load protection for default and initial type incidences
 * @returns Stable reader identities, installed indices, and ordered adjacency
 */
export function patchLayoutRelation(
  previous: LayoutRelation | undefined,
  equations: readonly Equation[],
  layout: ProjectedField,
  trimmed: readonly string[],
  load: LoadProtection | undefined,
) {
  if (equations.length === 0)
    return {
      edges: [], readers: [], readerIds: [], index: (emptyIndex ??= indexEquationReads([], [], undefined)),
      footprints: new Map<number, ReadIncidence[]>(), replacements: new Set<string>(),
    };
  const index = previous?.index ?? indexEquationReads([], [], undefined);
  const footprints: Map<number, ReadIncidence[]> = previous?.footprints ?? new Map();
  const reload =
    previous === undefined || previous.hasLoadIncidences || load !== undefined ||
    trimmed.length !== previous.trimmed.length ||
    trimmed.some((pointer, ordinal) => pointer !== previous.trimmed[ordinal]);
  const alignment = alignRelationReaders(previous, equations, reload);
  const { changed, departed, ids, aligned } = alignment;
  const removals = new Set(departed);
  for (const ordinal of changed) {
    const old = aligned[ordinal];
    if (previous && old !== undefined) removals.add(previous.readerIds[old]);
  }
  for (const id of removals) {
    removeReaderIncidences(index, id, footprints.get(id) ?? []);
    footprints.delete(id);
  }
  const additions = indexEquationReads(
    changed.map((ordinal): [number, Equation] => [ids[ordinal], equations[ordinal]]),
    trimmed,
    load,
  );
  for (const [id, footprint] of collectReaderFootprints(additions))
    footprints.set(id, footprint);
  appendReaderIndex(index, additions);
  const replacements = collectReplacementPointers(layout, new Set(index.raw.keys()));
  const replaceAllWriters = previous !== undefined &&
    (replacements.size !== previous.replacements.size ||
      [...replacements].some((pointer) => !previous.replacements.has(pointer)));
  return {
    ...patchWriterRows(previous, equations, alignment, index, additions, replacements, replaceAllWriters),
    index, footprints, replacements, readerIds: ids,
  };
}
