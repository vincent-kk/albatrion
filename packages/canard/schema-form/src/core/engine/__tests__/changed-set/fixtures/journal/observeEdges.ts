import { runScene } from '../corpus/runScene';
import type { CorpusScene } from '../corpus/types';
import { disarmEngineProbe, engineProbe } from '../probe/engineProbe';
import { compareReadings } from '../readings/compareReadings';
import { readPointer } from './observeJournal';

/** What scene 4 records for one scene. */
export interface EdgeObservation {
  /** Pointers scene 1's probe recorded, per Solve with a predecessor. */
  readonly records: string[];
  /** Every changed reading with its members and what reaches it. */
  readonly changes: string[];
  /** Public values of the watched pointers after the load and after each step. */
  readonly values: string[];
}

/**
 * Scene 4's probe: list every reading that changed against its predecessor and say whether the
 * record reaches it, the parent's entry (its parent is recorded) or a member-to-group edge.
 * @param scene - Corpus scene to run
 * @param groups - Member pointers of each virtual group pointer
 * @param watched - Pointers whose public values are recorded after each step
 * @param editRecord - Changes the record before it is used, for a mutation run
 * @returns The records and the changed readings, with `UNREACHED` where nothing reaches one
 */
export async function observeEdges(
  scene: CorpusScene,
  groups: Readonly<Record<string, readonly string[]>>,
  watched: readonly string[] = [],
  editRecord?: (record: Set<string>) => void,
): Promise<EdgeObservation> {
  const observation: EdgeObservation = { records: [], changes: [], values: [] };
  let step = '';
  let solveInStep = 0;
  engineProbe.onSolve = ({ input, result, computed }) => {
    const at = `${step} solve ${++solveInStep}`;
    const previous = input.canonicalBindings?.previous;
    if (result.kind !== 'solved' || !previous) return;
    const record = new Set(computed);
    editRecord?.(record);
    observation.records.push(`${at}: ${[...record].sort().join(' ')}`);
    const { fields } = result.view;
    for (const [instance, reading] of fields) {
      const pointer = readPointer(reading);
      const before = previous.fields.get(instance);
      const members = before
        ? compareReadings(before, reading, (name) => name !== 'context').map(
            ({ member, kind }) =>
              kind === 'identity' ? `${member} (identity)` : member,
          )
        : ['entered'];
      if (members.length === 0) continue;
      const parent =
        reading.parent === undefined ? undefined : fields.get(reading.parent);
      const reach = record.has(pointer)
        ? 'recorded'
        : parent && record.has(readPointer(parent))
          ? 'parent edge'
          : groups[pointer]?.some((member) => record.has(member))
            ? 'group edge'
            : 'UNREACHED';
      observation.changes.push(
        `${at} ${pointer || '/'}: ${members.join(', ')} [${reach}]`,
      );
    }
  };
  try {
    await runScene(
      scene,
      (next) => {
        step = next;
        solveInStep = 0;
      },
      (root, settled) => {
        for (const pointer of watched) {
          const node = pointer === '' ? root : root.find(pointer);
          const shown = node
            ? (JSON.stringify(node.value) ?? 'undefined')
            : 'not mounted';
          observation.values.push(`${settled} ${pointer || '/'} = ${shown}`);
        }
      },
    );
  } finally {
    disarmEngineProbe();
  }
  return observation;
}
