import type { EquationReadIndex } from '../../equationDependencies/equationReadIndex';
import type { ReadIncidence } from './readIncidence';

/**
 * Withdraw the registrations of a retired or rebound reader.
 * @param index - The current working registration index
 * @param reader - Stable graph identity leaving the buckets
 * @param footprint - Buckets containing the reader's previous incidences
 */
export function removeReaderIncidences(
  index: EquationReadIndex,
  reader: number,
  footprint: readonly ReadIncidence[],
): void {
  for (const [channel, pointer] of footprint) {
    if (channel === 'suffixes') {
      const next = index.suffixes.get(pointer)?.filter((entry) => entry.reader !== reader);
      if (next?.length) index.suffixes.set(pointer, next);
      else index.suffixes.delete(pointer);
    } else {
      const bucket = index[channel];
      const next = bucket.get(pointer)?.filter((entry) => entry !== reader);
      if (next?.length) bucket.set(pointer, next);
      else bucket.delete(pointer);
    }
  }
}
