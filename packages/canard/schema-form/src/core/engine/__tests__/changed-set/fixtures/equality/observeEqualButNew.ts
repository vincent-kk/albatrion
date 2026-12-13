import type { FieldReading } from '../../../../settle/types/solvedState';
import { runScene } from '../corpus/runScene';
import type { CorpusScene } from '../corpus/types';
import { readPointer } from '../journal/observeJournal';
import { disarmEngineProbe, engineProbe } from '../probe/engineProbe';
import { isSameProducedValue } from './isSameProducedValue';

/** Reading members that hold model values. */
const MODEL_VALUE_MEMBERS = [
  'value',
  'output',
  'localOutput',
  'layoutSource',
  'terminalSource',
] as const;

/** What design 4 scene e records for one corpus scene. */
export interface EqualButNewObservation {
  /** Unrecorded readings whose model value is a new object, with the strict verdict. */
  readonly unrecorded: string[];
  /** Model values of recorded readings that are new objects equal under the strict comparator. */
  readonly recordedEqual: number;
  /** Model values of recorded readings that are new objects with different content. */
  readonly recordedChanged: number;
}

/** The model value a member holds; a terminal source is a record around one. */
const readModelValue = (reading: FieldReading, member: string): unknown => {
  const value: unknown = Reflect.get(reading, member);
  return member === 'terminalSource'
    ? (value as FieldReading['terminalSource'])?.value
    : value;
};

/**
 * Scene e's probe: after each Solve with a predecessor, every model value that is not the
 * predecessor's object is judged by the strict producing comparator. Readings outside the
 * projector record are listed (they are scene 1's identity-only changes); recorded ones are
 * counted as equal or changed.
 * @param scene - Corpus scene to run
 * @param isSame - Comparator under judgment, the strict producing equality by default
 * @returns The listed and counted model values
 */
export async function observeEqualButNew(
  scene: CorpusScene,
  isSame: (left: unknown, right: unknown) => boolean = isSameProducedValue,
): Promise<EqualButNewObservation> {
  const observation = {
    unrecorded: [] as string[],
    recordedEqual: 0,
    recordedChanged: 0,
  };
  let step = '';
  let solveInStep = 0;
  engineProbe.onSolve = ({ input, result, computed }) => {
    const at = `${step} solve ${++solveInStep}`;
    const previous = input.canonicalBindings?.previous;
    if (result.kind !== 'solved' || !previous) return;
    for (const [instance, reading] of result.view.fields) {
      const before = previous.fields.get(instance);
      if (!before) continue;
      const pointer = readPointer(reading);
      for (const member of MODEL_VALUE_MEMBERS) {
        const left = readModelValue(before, member);
        const right = readModelValue(reading, member);
        if (Object.is(left, right)) continue;
        const isEqual = isSame(left, right);
        if (!computed.has(pointer))
          observation.unrecorded.push(
            `${at} ${pointer || '/'} ${member} ${isEqual ? 'strictly equal' : 'differs'}`,
          );
        else if (isEqual) observation.recordedEqual++;
        else observation.recordedChanged++;
      }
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
