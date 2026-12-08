import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldReading } from '../../../../settle/types/solvedState';
import { runScene } from '../corpus/runScene';
import type { CorpusScene } from '../corpus/types';
import { disarmEngineProbe, engineProbe } from '../probe/engineProbe';
import { compareReadings } from '../readings/compareReadings';
import { isSameContent } from '../readings/isSameContent';

/** What scene 1 records for one corpus scene. */
export interface JournalObservation {
  /** Changed readings outside the record, other than the extent case of sentence 9. */
  readonly differences: string[];
  /** Changed `output` or `localOutput` of an array item whose parent's extent moved. */
  readonly extentDifferences: string[];
  /** Changed `context` members outside the record, kept apart as the reviewer asked. */
  readonly contextDifferences: string[];
  /** Pointers recorded as computed, per Solve that had a predecessor. */
  readonly records: string[];
}

/** Options of one observation. */
export interface JournalOptions {
  /** Count a container reopened from its row as computed. */
  readonly isContainerRowComputed?: boolean;
  /** Changes the record before it is used, for a mutation run. */
  readonly editRecord?: (computed: Set<string>) => void;
}

/** Published pointer of a reading's address. */
export const readPointer = (reading: FieldReading): string =>
  joinPointer(reading.path.map(String));

/** Length of an array reading's published extent, when the reading is an array. */
const readExtent = (reading: FieldReading | undefined): number | undefined => {
  for (const value of [reading?.localOutput, reading?.output, reading?.value])
    if (Array.isArray(value)) return value.length;
  return undefined;
};

/** Keys of the handler context whose content differs between two readings. */
const readChangedContextKeys = (
  before: FieldReading,
  after: FieldReading,
): string[] =>
  [
    ...new Set([...Object.keys(before.context), ...Object.keys(after.context)]),
  ].filter(
    (key) =>
      !isSameContent(
        Reflect.get(before.context, key),
        Reflect.get(after.context, key),
      ),
  );

/**
 * Scene 1's probe: after each Solve with a predecessor, compare every live reading whose
 * pointer the record lacks with the predecessor's reading of the same lifetime.
 * @param scene - Corpus scene to run
 * @param options - Container split and an optional record mutation
 * @returns The differences, sorted into the three kinds the judge asserts
 */
export async function observeJournal(
  scene: CorpusScene,
  options: JournalOptions = {},
): Promise<JournalObservation> {
  const observation: JournalObservation = {
    differences: [],
    extentDifferences: [],
    contextDifferences: [],
    records: [],
  };
  let step = '';
  let solveInStep = 0;
  engineProbe.isContainerRowComputed = options.isContainerRowComputed;
  engineProbe.onSolve = ({ input, result, computed }) => {
    const at = `${step} solve ${++solveInStep}`;
    const previous = input.canonicalBindings?.previous;
    if (result.kind !== 'solved' || !previous) return;
    const record = new Set(computed);
    options.editRecord?.(record);
    observation.records.push(`${at}: ${[...record].sort().join(' ')}`);
    const { fields } = result.view;
    for (const [instance, reading] of fields) {
      const pointer = readPointer(reading);
      if (record.has(pointer)) continue;
      const before = previous.fields.get(instance);
      if (!before) {
        observation.differences.push(
          `${at} ${pointer || '/'} entered unrecorded`,
        );
        continue;
      }
      const parent =
        reading.parent === undefined ? undefined : fields.get(reading.parent);
      const isExtentMoved =
        parent?.isArrayBranch === true &&
        readExtent(parent) !== readExtent(previous.fields.get(reading.parent!));
      for (const { member, kind } of compareReadings(
        before,
        reading,
        (name) => name !== 'context',
      )) {
        const line = `${at} ${pointer || '/'} ${member} ${kind}`;
        if (isExtentMoved && (member === 'output' || member === 'localOutput'))
          observation.extentDifferences.push(line);
        else observation.differences.push(line);
      }
      for (const key of readChangedContextKeys(before, reading))
        observation.contextDifferences.push(
          `${at} ${pointer || '/'} context.${key}`,
        );
    }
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
