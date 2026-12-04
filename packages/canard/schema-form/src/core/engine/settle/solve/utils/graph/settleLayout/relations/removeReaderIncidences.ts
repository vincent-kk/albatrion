import type { Equation } from '../../../../types/equation';
import type { EquationReadIndex } from '../../equationDependencies/equationReadIndex';
import { visitEquationReads } from '../../equationDependencies/indexEquationReads/visitEquationReads';

/**
 * Withdraw the registrations of a retired or rebound reader.
 * @param index - The current working registration index
 * @param reader - Stable graph identity leaving the buckets
 * @param equation - Previous bound occurrence whose buckets are withdrawn
 * @param trimmed - Mask hosts of the non-load relation that owns this reader
 */
export function removeReaderIncidences(
  index: EquationReadIndex,
  reader: number,
  equation: Equation,
  trimmed: ReadonlySet<string>,
): void {
  visitEquationReads(equation, trimmed, undefined, (...[channel, pointer]) => {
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
  });
}
