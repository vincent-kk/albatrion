import type { EquationReadIndex } from '../../equationDependencies/equationReadIndex';
import { readChannels } from './readIncidence';
import type { LayoutRelationJournal } from './LayoutRelationJournal';

/**
 * Install a reader delta and refresh ordered coordinate ranges for affected channels.
 * @param index - Working index after deleting retired registrations
 * @param additions - Registrations of the new and rebound readers
 * @param journal - May restore the candidate's selected predecessor
 * @returns Current reader buckets and searchable coordinate ranges
 */
export function appendReaderIndex(
  index: EquationReadIndex,
  additions: EquationReadIndex,
  journal?: LayoutRelationJournal,
): EquationReadIndex {
  for (const channel of readChannels)
    for (const pointer of additions[channel].keys()) {
      const bucket = index[channel];
      journal?.capture(bucket, pointer, () => bucket.snapshot(pointer));
      for (const reader of additions[channel].get(pointer) ?? [])
        bucket.append(pointer, reader);
    }
  for (const [pointer, delta] of additions.suffixes) {
    const previous = index.suffixes.get(pointer);
    journal?.capture(index.suffixes, pointer, () => () => {
      if (previous) index.suffixes.set(pointer, previous);
      else index.suffixes.delete(pointer);
    });
    const records = previous?.slice() ?? [];
    for (const reader of delta) records.push(reader);
    records.sort((left, right) => left.position - right.position);
    index.suffixes.set(pointer, records);
  }
  const replaceRanges = (channel: 'published' | 'raw' | 'subtreeRaw' | 'inherited' | 'initial' | 'strategy') => {
    const key = `${channel}Pointers` as const;
    const previous = index[key];
    journal?.capture(index, key, () => () => { index[key] = previous; });
    index[key] = [...index[channel].keys()].sort();
  };
  replaceRanges('published');
  replaceRanges('raw');
  replaceRanges('subtreeRaw');
  replaceRanges('inherited');
  replaceRanges('initial');
  replaceRanges('strategy');
  return index;
}
