import { runScene } from '../corpus/runScene';
import type { CorpusScene } from '../corpus/types';
import { readPointer } from '../journal/observeJournal';
import { disarmEngineProbe, engineProbe } from '../probe/engineProbe';

/** What design 4 scene g records for one corpus scene. */
export interface FlagChangeObservation {
  /** Readings whose flags changed with no string flag control evaluated at them or an owner. */
  readonly uncontrolled: string[];
  /** Readings whose flags changed, so that an empty check is visible. */
  readonly changed: number;
}

/** Whether `host` is `pointer` or one of its ancestors. */
const isAtOrAbove = (host: string, pointer: string) =>
  host === pointer || host === '' || pointer.startsWith(`${host}/`);

/**
 * Scene g's probe: after each Solve with a predecessor, every live reading whose flags differ
 * from the predecessor's must have had a string flag control evaluated in that Solve, hosted at
 * the reading or at an owner above it (an owner declares flags for its children).
 * @param scene - Corpus scene to run
 * @returns The changed readings without such a control, and the number of changed readings
 */
export async function observeFlagChanges(
  scene: CorpusScene,
): Promise<FlagChangeObservation> {
  const observation = { uncontrolled: [] as string[], changed: 0 };
  let step = '';
  let solveInStep = 0;
  engineProbe.onSolve = ({ input, result, flagHosts }) => {
    const at = `${step} solve ${++solveInStep}`;
    const previous = input.canonicalBindings?.previous;
    if (result.kind !== 'solved' || !previous) return;
    for (const [instance, reading] of result.view.fields) {
      const before = previous.fields.get(instance);
      if (
        !before ||
        JSON.stringify(before.flags) === JSON.stringify(reading.flags)
      )
        continue;
      observation.changed++;
      const pointer = readPointer(reading);
      if (!flagHosts.some((host) => isAtOrAbove(host, pointer)))
        observation.uncontrolled.push(
          `${at} ${pointer || '/'} ${JSON.stringify(before.flags)} -> ${JSON.stringify(reading.flags)}`,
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
