import type { LoadProtection } from '../../../../../types/sourceState';
import type { Equation } from '../../../../types/equation';
import type { CheckpointRows } from '../../../projection/candidate/rows/CheckpointRows';
import type { ProjectedField } from '../../../../types/projectedField';
import { collectReplacementPointers } from '../../collectReplacementPointers';
import type { EquationReadIndex } from '../../equationDependencies/equationReadIndex';
import { indexEquationReads } from '../../equationDependencies/indexEquationReads';
import { visitEquationReads } from '../../equationDependencies/indexEquationReads/visitEquationReads';
import { alignRelationReaders } from './alignRelationReaders';
import { hasSameLoadIncidences } from './hasSameLoadIncidences';
import { appendReaderIndex } from './appendReaderIndex';
import type { LayoutRelation } from './layoutRelation';
import type { LayoutRelationJournal } from './LayoutRelationJournal';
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
 * @param journal - Undo entries for the current Solve's changed incidences
 * @param checkpoint - Current occurrence pages, receiving reached incidences
 * @returns Stable reader identities, installed indices, and ordered adjacency
 */
export function patchLayoutRelation(
  previous: LayoutRelation | undefined,
  equations: readonly Equation[],
  layout: ProjectedField,
  trimmed: readonly string[],
  load: LoadProtection | undefined,
  checkpoint?: CheckpointRows,
  journal?: LayoutRelationJournal,
) {
  if (equations.length === 0) {
    if (previous && checkpoint)
      for (const [ordinal, address] of previous.readerRows.entries())
        checkpoint.withdrawDemand(address, previous.readerIds[ordinal], () => {});
    return {
      edges: [], readers: [], readerIds: [], index: (emptyIndex ??= indexEquationReads([], [], undefined)),
      replacements: new Set<string>(), readerRows: [],
    };
  }
  const reload =
    previous === undefined || !hasSameLoadIncidences(previous, load) ||
    trimmed.length !== previous.trimmed.length ||
    trimmed.some((pointer, ordinal) => pointer !== previous.trimmed[ordinal]);
  const readAddress = (equation: Equation) => {
    const ordinal = equation.kind === 'derived' ? undefined : previous?.occurrences.decisionOrdinal(equation.rule.key);
    return checkpoint?.readerAddress(equation, ordinal === undefined ? undefined : previous?.readerRows[ordinal]) ?? -1;
  };
  const readerRows = equations.map(readAddress);
  const alignment = alignRelationReaders(previous, equations, readerRows, reload, checkpoint);
  const { changed, withdrawn, ids } = alignment;
  if (previous) {
    if (reload && checkpoint) {
      for (const [ordinal, address] of previous.readerRows.entries())
        checkpoint.withdrawDemand(address, previous.readerIds[ordinal], () => {});
    } else if (!reload) {
      const masks = checkpoint ? undefined : new Set(previous.trimmed);
      for (const ordinal of withdrawn) {
        const reader = previous.readerIds[ordinal];
        removeReaderIncidences(previous.index, reader, (visit) => {
          if (checkpoint) checkpoint.withdrawDemand(previous.readerRows[ordinal], reader, visit);
          else if (masks) visitEquationReads(previous.occurrences.read(ordinal), masks, load, visit);
        }, journal);
      }
    }
  }
  const additions = indexEquationReads(
    changed.map((ordinal): [number, Equation] => [ids[ordinal], equations[ordinal]]),
    trimmed,
    load,
    checkpoint ? (reader, equation, facts) => {
      checkpoint.recordDemands(readAddress(equation), reader, facts);
    } : undefined,
  );
  const index = reload || !previous ? additions : appendReaderIndex(previous.index, additions, journal);
  const replacements = collectReplacementPointers(layout, new Set(index.raw.keys()), index.subtreeRawPointers);
  const replaceAllWriters = previous !== undefined &&
    (replacements.size !== previous.replacements.size ||
      [...replacements].some((pointer) => !previous.replacements.has(pointer)));
  return {
    ...patchWriterRows(previous, equations, alignment, index, additions, replacements, replaceAllWriters),
    index, replacements, readerIds: ids, readerRows,
  };
}
