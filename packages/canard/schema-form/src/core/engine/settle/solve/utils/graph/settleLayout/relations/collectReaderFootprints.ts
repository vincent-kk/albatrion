import type { EquationReadIndex } from '../../equationDependencies/equationReadIndex';
import { type ReadIncidence, readChannels } from './readIncidence';

/**
 * Index the installed incident buckets owned by each reader identity.
 * @param index - Registrations just bound for the affected readers
 * @returns Buckets to remove if a reader subsequently leaves or changes
 */
export function collectReaderFootprints(index: EquationReadIndex): Map<number, ReadIncidence[]> {
  const footprints = new Map<number, ReadIncidence[]>();
  for (const channel of readChannels)
    for (const [pointer, readers] of index[channel])
      for (const reader of readers) {
        const incidence: ReadIncidence = [channel, pointer];
        const entries = footprints.get(reader);
        if (entries) entries.push(incidence);
        else footprints.set(reader, [incidence]);
      }
  for (const [pointer, readers] of index.suffixes)
    for (const { reader } of readers) {
      const entries = footprints.get(reader);
      if (entries) entries.push(['suffixes', pointer]);
      else footprints.set(reader, [['suffixes', pointer]]);
    }
  return footprints;
}
