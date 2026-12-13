import { comparePosition } from '../../../../settle/utils/order/comparePosition';
import { createFlagScene } from '../corpus/createFlagScene';
import { runScene } from '../corpus/runScene';
import { readPointer } from '../journal/observeJournal';
import { disarmEngineProbe, engineProbe } from '../probe/engineProbe';

/** Scene 5's record: the probe arguments with operation, Solve and host markers. */
export interface CallObservation {
  /** Markers and probe arguments in call order. */
  readonly sequence: unknown[];
  /** Per Solve, whether its flag hosts were evaluated in rank order. */
  readonly isRankOrder: boolean[];
}

/**
 * Run scene 5's form and record every `@.probe(k)` call between operation and Solve markers.
 * @returns The sequence and the rank-order verdict of each Solve
 */
export async function observeCalls(): Promise<CallObservation> {
  const sequence: unknown[] = [];
  const isRankOrder: boolean[] = [];
  engineProbe.onOperationStart = (input) =>
    sequence.push(`operation ${input.kind}`);
  engineProbe.onSolveStart = () => sequence.push('solve');
  engineProbe.onSolve = ({ result, flagHosts }) => {
    sequence.push(`hosts ${flagHosts.join(',')}`);
    if (result.kind !== 'solved') return;
    const ranks = new Map(
      [...result.view.fields.values()].map((reading) => [
        readPointer(reading),
        reading.rank,
      ]),
    );
    isRankOrder.push(
      flagHosts.every(
        (host, index) =>
          index === 0 ||
          comparePosition(ranks.get(flagHosts[index - 1])!, ranks.get(host)!) <
            0,
      ),
    );
  };
  try {
    await runScene(createFlagScene(sequence), (step) =>
      sequence.push(`step ${step}`),
    );
  } finally {
    disarmEngineProbe();
  }
  return { sequence, isRankOrder };
}
