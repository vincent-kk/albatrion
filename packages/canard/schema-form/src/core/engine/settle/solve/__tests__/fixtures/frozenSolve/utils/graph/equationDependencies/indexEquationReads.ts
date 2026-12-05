// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { LoadProtection } from '../../../../../../../types/sourceState';
import type { Equation } from '../../../../../../types/equation';
import type { EquationReadIndex } from './equationReadIndex';
import { registerEquationReads } from './indexEquationReads/registerEquationReads';

/**
 * Build an exact incidence index whose lifetime is one discovered layout.
 * @param equations - Bound readers with their original occurrence ordinals
 * @param trimmed - Hosts whose output may trim a suffix
 * @param load - Operation-local protection for initial values
 * @returns Buckets and ordered ranges for expanding concrete reader-to-writer edges
 */
export function indexEquationReads(
  equations: Iterable<readonly [number, Equation]>,
  trimmed: readonly string[],
  load: LoadProtection | undefined,
): EquationReadIndex {
  const hosts = new Set(trimmed);
  const index: EquationReadIndex = {
    published: new Map(),
    raw: new Map(),
    stored: new Map(),
    inherited: new Map(),
    defaults: new Map(),
    initial: new Map(),
    strategy: new Map(),
    admission: new Map(),
    suffixes: new Map(),
    publishedPointers: [],
    rawPointers: [],
    inheritedPointers: [],
    initialPointers: [],
    strategyPointers: [],
  };
  for (const [ordinal, equation] of equations)
    registerEquationReads(index, equation, ordinal, hosts, load);
  for (const readers of index.suffixes.values())
    readers.sort((left, right) => left.position - right.position);
  const { published, raw, inherited, initial, strategy } = index;
  for (const pointer of published.keys()) index.publishedPointers.push(pointer);
  for (const pointer of raw.keys()) index.rawPointers.push(pointer);
  for (const pointer of inherited.keys()) index.inheritedPointers.push(pointer);
  for (const pointer of initial.keys()) index.initialPointers.push(pointer);
  for (const pointer of strategy.keys()) index.strategyPointers.push(pointer);
  index.publishedPointers.sort();
  index.rawPointers.sort();
  index.inheritedPointers.sort();
  index.initialPointers.sort();
  index.strategyPointers.sort();
  return index;
}
