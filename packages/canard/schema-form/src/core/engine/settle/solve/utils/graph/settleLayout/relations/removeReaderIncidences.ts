import type { LoadProtection } from '../../../../../types/sourceState';
import type { Equation } from '../../../../types/equation';
import type { EquationReadIndex } from '../../equationDependencies/equationReadIndex';
import { visitEquationReads } from '../../equationDependencies/indexEquationReads/visitEquationReads';

/**
 * Withdraw the registrations of a retired or rebound reader.
 * @param index - The current working registration index
 * @param reader - Stable graph identity leaving the buckets
 * @param equation - Previous bound occurrence whose buckets are withdrawn
 * @param trimmed - Mask hosts of the relation that owns this reader
 * @param load - Protection that contributed this reader’s incidences
 */
export function removeReaderIncidences(
  index: EquationReadIndex,
  reader: number,
  equation: Equation,
  trimmed: ReadonlySet<string>,
  load: LoadProtection | undefined,
): void {
  visitEquationReads(equation, trimmed, load, (...[channel, pointer]) => {
    if (channel === 'suffixes') {
      const next = index.suffixes.get(pointer)?.filter((entry) => entry.reader !== reader);
      if (next?.length) index.suffixes.set(pointer, next);
      else index.suffixes.delete(pointer);
    } else index[channel].withdraw(pointer, reader);
  });
}
