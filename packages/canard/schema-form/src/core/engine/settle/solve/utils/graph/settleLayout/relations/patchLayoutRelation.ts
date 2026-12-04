import type { LoadProtection } from '../../../../../types/sourceState';
import type { Equation } from '../../../../types/equation';
import type { ProjectedField } from '../../../../types/projectedField';
import { collectReplacementPointers } from '../../collectReplacementPointers';
import type { EquationReadIndex } from '../../equationDependencies/equationReadIndex';
import { indexEquationReads } from '../../equationDependencies/indexEquationReads';
import { alignRelationReaders } from './alignRelationReaders';
import { hasSameLoadIncidences } from './hasSameLoadIncidences';
import { appendReaderIndex } from './appendReaderIndex';
import type { LayoutRelation } from './layoutRelation';
import { patchWriterRows } from './patchWriterRows';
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
      replacements: new Set<string>(),
    };
  const reload =
    previous === undefined || !hasSameLoadIncidences(previous, load) ||
    trimmed.length !== previous.trimmed.length ||
    trimmed.some((pointer, ordinal) => pointer !== previous.trimmed[ordinal]);
  const alignment = alignRelationReaders(previous, equations, reload);
  const { changed, withdrawn, ids } = alignment;
  const additions = indexEquationReads(
    changed.map((ordinal): [number, Equation] => [ids[ordinal], equations[ordinal]]),
    trimmed,
    load,
  );
  const index = reload || !previous ? additions : previous.index;
  if (index !== additions && previous) {
    const masks = new Set(previous.trimmed);
    const old = previous.equations;
    for (const ordinal of withdrawn)
      removeReaderIncidences(index, previous.readerIds[ordinal], old[ordinal], masks, load);
    appendReaderIndex(index, additions);
  }
  const replacements = collectReplacementPointers(layout, new Set(index.raw.keys()));
  const replaceAllWriters = previous !== undefined &&
    (replacements.size !== previous.replacements.size ||
      [...replacements].some((pointer) => !previous.replacements.has(pointer)));
  return {
    ...patchWriterRows(previous, equations, alignment, index, additions, replacements, replaceAllWriters),
    index, replacements, readerIds: ids,
  };
}
