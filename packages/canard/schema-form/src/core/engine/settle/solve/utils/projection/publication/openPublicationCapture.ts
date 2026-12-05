import { publicationCapture } from './publicationCapture';
import type { SolvedBaseline } from '../../../../types/solvedState';
import { CheckpointReadings } from '../../view/CheckpointReadings';

/**
 * Own a native assembly capture for one Solve, including reentrant solves.
 * @param predecessor - Selected predecessor, queried without forcing observation
 * @returns The close operation that restores the enclosing capture without retaining either projection.
 */
export function openPublicationCapture(predecessor: SolvedBaseline | undefined): () => void {
  const previous = publicationCapture.current;
  const fields = predecessor?.fields;
  publicationCapture.current = {
    branches: new WeakMap(),
    hasNativeObservations: false,
    differsInReading(field) {
      const instance = field.source.instance;
      if (instance === undefined || !(fields instanceof CheckpointReadings)) return false;
      const row = fields.readOccurrence(instance);
      return !!row?.reading && (row.reading.types !== field.types || row.nativeTypes !== field.types ||
        row.reading.rank !== field.rank || row.nativeRank !== field.rank);
    },
  };
  return () => { publicationCapture.current = previous; };
}
