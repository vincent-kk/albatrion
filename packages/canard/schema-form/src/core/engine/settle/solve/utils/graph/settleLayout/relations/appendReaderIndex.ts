import type { EquationReadIndex } from '../../equationDependencies/equationReadIndex';
import { readChannels } from './readIncidence';

/**
 * Install a reader delta and refresh ordered coordinate ranges for affected channels.
 * @param index - Working index after deleting retired registrations
 * @param additions - Registrations of the new and rebound readers
 */
export function appendReaderIndex(
  index: EquationReadIndex,
  additions: EquationReadIndex,
): void {
  for (const channel of readChannels)
    for (const [pointer, delta] of additions[channel]) {
      const records = index[channel].get(pointer) ?? [];
      for (const reader of delta) records.push(reader);
      index[channel].set(pointer, records);
    }
  for (const [pointer, delta] of additions.suffixes) {
    const records = index.suffixes.get(pointer) ?? [];
    for (const reader of delta) records.push(reader);
    records.sort((left, right) => left.position - right.position);
    index.suffixes.set(pointer, records);
  }
  replacePointers(index.publishedPointers, index.published.keys());
  replacePointers(index.rawPointers, index.raw.keys());
  replacePointers(index.inheritedPointers, index.inherited.keys());
  replacePointers(index.initialPointers, index.initial.keys());
  replacePointers(index.strategyPointers, index.strategy.keys());
}

/**
 * Rebuild the searchable range of one channel whose installed keys may have changed.
 * @param pointers - Mutable ordered range owned by the index
 * @param keys - Current addresses registered in that channel
 */
function replacePointers(pointers: string[], keys: Iterable<string>): void {
  pointers.length = 0;
  for (const pointer of [...keys].sort()) pointers.push(pointer);
}
