import type { LoadProtection } from '../../../../types/sourceState';
import type { Equation } from '../../../types/equation';
import type { EquationReadIndex } from './equationReadIndex';
import { ReaderBuckets } from './ReaderBuckets';
import { visitEquationReads } from './indexEquationReads/visitEquationReads';
import type { ReadVisitor } from './indexEquationReads/visitEquationReads';

/**
 * Build an exact incidence index whose lifetime is one discovered layout.
 * @param equations - Bound readers with their original occurrence ordinals
 * @param trimmed - Hosts whose output may trim a suffix
 * @param load - Operation-local protection for initial values
 * @param record - Connect each forward incidence to its occurrence during the same visit
 * @returns Buckets and ordered ranges for expanding concrete reader-to-writer edges
 */
export function indexEquationReads(
  equations: Iterable<readonly [number, Equation]>,
  trimmed: readonly string[],
  load: LoadProtection | undefined,
  record?: (reader: number, equation: Equation, facts: readonly Parameters<ReadVisitor>[]) => void,
): EquationReadIndex {
  const hosts = new Set(trimmed);
  const index: EquationReadIndex = {
    published: new ReaderBuckets(),
    raw: new ReaderBuckets(),
    subtreeRaw: new ReaderBuckets(),
    inherited: new ReaderBuckets(),
    defaults: new ReaderBuckets(),
    initial: new ReaderBuckets(),
    strategy: new ReaderBuckets(),
    admission: new ReaderBuckets(),
    context: new ReaderBuckets(),
    suffixes: new Map(),
    publishedPointers: [],
    rawPointers: [],
    subtreeRawPointers: [],
    inheritedPointers: [],
    initialPointers: [],
    strategyPointers: [],
  };
  for (const [reader, equation] of equations) {
    const facts: Parameters<ReadVisitor>[] | undefined = record ? [] : undefined;
    visitEquationReads(equation, hosts, load, (...fact) => {
      const [channel, key, position] = fact;
      facts?.push(fact);
      if (channel !== 'suffixes') {
        index[channel].append(key, reader);
        return;
      }
      const readers = index.suffixes.get(key);
      const incidence = { position, reader };
      if (readers) readers.push(incidence);
      else index.suffixes.set(key, [incidence]);
    });
    if (facts?.length) record?.(reader, equation, facts);
  }
  for (const readers of index.suffixes.values())
    readers.sort((left, right) => left.position - right.position);
  const { published, raw, inherited, initial, strategy } = index;
  for (const pointer of published.keys()) index.publishedPointers.push(pointer);
  for (const pointer of raw.keys()) index.rawPointers.push(pointer);
  for (const pointer of index.subtreeRaw.keys()) index.subtreeRawPointers.push(pointer);
  for (const pointer of inherited.keys()) index.inheritedPointers.push(pointer);
  for (const pointer of initial.keys()) index.initialPointers.push(pointer);
  for (const pointer of strategy.keys()) index.strategyPointers.push(pointer);
  index.publishedPointers.sort();
  index.rawPointers.sort();
  index.subtreeRawPointers.sort();
  index.inheritedPointers.sort();
  index.initialPointers.sort();
  index.strategyPointers.sort();
  return index;
}
