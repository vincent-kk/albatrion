import type { EquationReadIndex } from '../../equationDependencies/equationReadIndex';
import type { ReadVisitor } from '../../equationDependencies/indexEquationReads/visitEquationReads';
import type { LayoutRelationJournal } from './LayoutRelationJournal';

/**
 * Withdraw the registrations of a retired or rebound reader.
 * @param index - The current working registration index
 * @param reader - Stable graph identity leaving the buckets
 * @param visit - Supplies the occurrence's forward registrations
 * @param journal - May restore the candidate's selected predecessor
 */
export function removeReaderIncidences(
  index: EquationReadIndex,
  reader: number,
  visit: (withdraw: ReadVisitor) => void,
  journal?: LayoutRelationJournal,
): void {
  visit((...[channel, pointer]) => {
    if (channel === 'suffixes') {
      const previous = index.suffixes.get(pointer);
      journal?.capture(index.suffixes, pointer, () => () => {
        if (previous) index.suffixes.set(pointer, previous);
        else index.suffixes.delete(pointer);
      });
      const next = previous?.filter((entry) => entry.reader !== reader);
      if (next?.length) index.suffixes.set(pointer, next);
      else index.suffixes.delete(pointer);
    } else {
      const bucket = index[channel];
      journal?.capture(bucket, pointer, () => bucket.snapshot(pointer));
      bucket.withdraw(pointer, reader);
    }
  });
}
