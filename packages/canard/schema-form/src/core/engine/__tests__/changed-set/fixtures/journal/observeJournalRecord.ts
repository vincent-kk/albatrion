import { CheckpointReadings } from '../../../../settle/solve/utils/view/CheckpointReadings';
import type {
  FieldReading,
  SolvedBaseline,
} from '../../../../settle/types/solvedState';
import { runScene } from '../corpus/runScene';
import type { CorpusScene } from '../corpus/types';
import { disarmEngineProbe, engineProbe } from '../probe/engineProbe';

/** What the journal judge records for one corpus scene. */
export interface JournalRecordObservation {
  /** Pointers the probe recorded as computed and the journal lacks, or the reverse. */
  readonly computedMismatches: string[];
  /** Directory entries the journal lacks or holds beyond the view comparison. */
  readonly directoryMismatches: string[];
  /** Register targets the probe recorded as changed and the journal lacks, or the reverse. */
  readonly registerMismatches: string[];
  /** Register targets the probe recorded as changed in the compared Solves. */
  readonly registerTargets: number;
  /** Solved Solves compared, and the computed pointers the probe recorded in them. */
  readonly solves: number;
  readonly recorded: number;
  /** Solves whose predecessor view is a checkpoint view, so the directory part is compared. */
  readonly directorySolves: number;
}

/** Pointer of a live reading. */
const readPointer = (reading: FieldReading): string => reading.context.dataPath;

/** Lines naming what one side holds and the other lacks. */
const compareSets = (
  at: string,
  part: string,
  expected: ReadonlySet<string>,
  actual: ReadonlySet<string> | undefined,
): string[] => [
  ...[...expected]
    .filter((pointer) => !actual?.has(pointer))
    .map((pointer) => `${at} ${part} missing ${pointer || '/'}`),
  ...[...(actual ?? [])]
    .filter((pointer) => !expected.has(pointer))
    .map((pointer) => `${at} ${part} extra ${pointer || '/'}`),
];

/**
 * The directory changes between two checkpoint views, written from their definitions: an
 * occurrence entered when the predecessor had no reading of its lifetime, departed when this
 * view has none, and moved when it was live before and its publication position now holds a
 * different lifetime than the predecessor's position did.
 */
const readDirectoryChanges = (
  previous: SolvedBaseline,
  current: SolvedBaseline,
) => {
  const before = [...previous.fields.keys()];
  const after = [...current.fields.keys()];
  const entered = new Set<string>();
  const moved = new Set<string>();
  after.forEach((instance, ordinal) => {
    const reading = current.fields.get(instance);
    if (!reading) return;
    if (!previous.fields.has(instance)) entered.add(readPointer(reading));
    else if (before[ordinal] !== instance) moved.add(readPointer(reading));
  });
  const departed = new Set<string>();
  for (const instance of before)
    if (!current.fields.has(instance)) {
      const reading = previous.fields.get(instance);
      if (reading) departed.add(readPointer(reading));
    }
  return { entered, departed, moved };
};

/**
 * Run one scene under the probe and compare, in every solved Solve, the journal the Solve returns
 * with the probe's record of computed occurrences (a reopened container counted as computed) and of
 * changed register targets, and, where the predecessor is a checkpoint view, its directory part
 * with the view comparison.
 * @param scene - Corpus scene to run
 * @returns The mismatches and how much was compared
 */
export async function observeJournalRecord(
  scene: CorpusScene,
): Promise<JournalRecordObservation> {
  const observation = {
    computedMismatches: [] as string[],
    directoryMismatches: [] as string[],
    registerMismatches: [] as string[],
    registerTargets: 0,
    solves: 0,
    recorded: 0,
    directorySolves: 0,
  };
  let step = '';
  let solveInStep = 0;
  engineProbe.isContainerRowComputed = true;
  engineProbe.onSolve = ({ input, result, computed, registerTargets }) => {
    const at = `${step} solve ${++solveInStep}`;
    if (result.kind !== 'solved') return;
    const { journal } = result;
    observation.solves++;
    observation.recorded += computed.size;
    observation.computedMismatches.push(
      ...compareSets(at, 'computed', computed, journal?.computed),
    );
    observation.registerTargets += registerTargets.size;
    observation.registerMismatches.push(
      ...compareSets(at, 'registerTargets', registerTargets, journal?.registerTargets),
    );
    const previous = input.canonicalBindings?.previous;
    if (!(previous?.fields instanceof CheckpointReadings)) return;
    observation.directorySolves++;
    const expected = readDirectoryChanges(previous, result.view);
    for (const part of ['entered', 'departed', 'moved'] as const)
      observation.directoryMismatches.push(
        ...compareSets(at, part, expected[part], journal?.[part]),
      );
  };
  try {
    await runScene(scene, (next) => {
      step = next;
      solveInStep = 0;
    });
  } finally {
    disarmEngineProbe();
  }
  return observation;
}
