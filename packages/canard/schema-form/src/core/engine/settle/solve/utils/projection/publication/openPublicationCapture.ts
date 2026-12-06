import { publicationCapture } from './publicationCapture';
import type { SolvedBaseline } from '../../../../types/solvedState';
import { CheckpointReadings } from '../../view/CheckpointReadings';
import { readNativePublicationInputs } from './utils/readNativePublicationInputs';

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
    positionChanges: new Set(),
    hasNativeObservations: false,
    readNativeInputs(field) {
      const instance = field.source.instance;
      if (instance === undefined || !(fields instanceof CheckpointReadings)) return undefined;
      const row = fields.readOccurrence(instance);
      return row && readNativePublicationInputs(row, field);
    },
  };
  return () => { publicationCapture.current = previous; };
}
