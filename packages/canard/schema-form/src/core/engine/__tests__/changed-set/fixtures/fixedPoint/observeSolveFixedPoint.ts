import type { SolveInput } from '../../../../settle/types/solve';
import { runScene } from '../corpus/runScene';
import type { CorpusScene } from '../corpus/types';
import { readPointer } from '../journal/observeJournal';
import { disarmEngineProbe, engineProbe } from '../probe/engineProbe';
import { isSameContent } from '../readings/isSameContent';

/** What design 4 scene m records for one scene. */
export interface SolveFixedPointObservation {
  /** Reading members a Solve with nothing held does not reproduce, by step, Solve and address. */
  readonly differences: string[];
  /** Solves compared, so that an empty comparison is visible. */
  readonly solves: number;
}

/** The same input with nothing held: no canonical bindings, and fresh copies of its collections. */
const readUnheldInput = (input: SolveInput): SolveInput => {
  const copy: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input))
    copy[key] =
      value instanceof Map
        ? new Map(value)
        : value instanceof Set
          ? new Set(value)
          : value;
  return { ...(copy as unknown as SolveInput), canonicalBindings: undefined };
};

/**
 * Scene m's probe: after every Solve that held something, run the same input with nothing held
 * and compare every member of every reading by content.
 * @param scene - Scene to run
 * @returns The differing members and the number of Solves compared
 */
export async function observeSolveFixedPoint(
  scene: CorpusScene,
): Promise<SolveFixedPointObservation> {
  const observation = { differences: [] as string[], solves: 0 };
  let step = '';
  let solveInStep = 0;
  engineProbe.onSolve = ({ input, result }) => {
    const at = `${step} solve ${++solveInStep}`;
    if (result.kind !== 'solved' || !input.canonicalBindings) return;
    const fresh = engineProbe.actualSolve!(readUnheldInput(input));
    observation.solves++;
    if (fresh.kind !== 'solved') {
      observation.differences.push(`${at} unheld Solve ends in ${fresh.kind}`);
      return;
    }
    const again = fresh.view.fields;
    for (const [instance, reading] of result.view.fields) {
      const pointer = readPointer(reading) || '/';
      const other = again.get(instance);
      if (!other) {
        observation.differences.push(`${at} ${pointer} absent unheld`);
        continue;
      }
      for (const member of new Set([
        ...Object.keys(reading),
        ...Object.keys(other),
      ]))
        if (
          !isSameContent(
            Reflect.get(reading, member),
            Reflect.get(other, member),
          )
        )
          observation.differences.push(`${at} ${pointer} ${member}`);
    }
    for (const instance of again.keys())
      if (!result.view.fields.has(instance))
        observation.differences.push(`${at} instance ${instance} only unheld`);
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
