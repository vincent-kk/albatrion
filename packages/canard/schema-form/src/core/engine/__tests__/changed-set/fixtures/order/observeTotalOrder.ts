import type { InstanceId } from '../../../../settle/types/address';
import type { SolveResult } from '../../../../settle/types/solve';
import { runScene } from '../corpus/runScene';
import type { CorpusScene } from '../corpus/types';
import { readPointer } from '../journal/observeJournal';
import { disarmEngineProbe, engineProbe } from '../probe/engineProbe';
import { compareKeys } from './compareWalkPosition';

/** What design 4 scene b records for one corpus scene. */
export interface TotalOrderObservation {
  /** Adjacent members whose order the comparator does not reproduce, or that it cannot key. */
  readonly mismatches: string[];
  /** Members the view cannot key, because their instance has no live reading in it. */
  readonly unkeyed: string[];
  /** Members checked per collection, so that an empty check is visible. */
  readonly checked: Record<string, number>;
}

/** A member with its pointer and sort key, or no key when the view has no reading for it. */
type Keyed = readonly [
  pointer: string,
  key: readonly (readonly number[])[] | undefined,
];

/** The instance a lineage advance belongs to. */
const readAdvanceInstance = (
  advance: Extract<SolveResult, { kind: 'solved' }>['lineageAdvances'][number],
): InstanceId | undefined =>
  advance.kind === 'created'
    ? advance.instance.source.instance
    : advance.kind === 'charged'
      ? advance.demand.instance
      : advance.source.instance;

/**
 * Scene b's probe: on every solved view, check that the comparator reproduces the iteration of
 * `view.fields` (strictly, so no tie is left to a stable sort), the injects (holder rank, then
 * nested item positions, then layout preorder, strictly), the derived advances (depth, then
 * walk order, departed keys last) and the lineage advances (walk order of their instance; a
 * tie allowed for several advances of one instance).
 * @param scene - Corpus scene to run
 * @returns Mismatches, unkeyed members and checked sizes
 */
export async function observeTotalOrder(
  scene: CorpusScene,
): Promise<TotalOrderObservation> {
  const observation: TotalOrderObservation = {
    mismatches: [],
    unkeyed: [],
    checked: {},
  };
  let step = '';
  let solveInStep = 0;
  const check = (
    at: string,
    collection: string,
    members: readonly Keyed[],
    isTieAllowed: boolean,
  ) => {
    observation.checked[collection] =
      (observation.checked[collection] ?? 0) + members.length;
    for (let index = 0; index < members.length; index++) {
      const [pointer, key] = members[index];
      if (!key) {
        observation.unkeyed.push(`${at} ${collection}: ${pointer}`);
        continue;
      }
      if (index === 0) continue;
      const [previousPointer, previousKey] = members[index - 1];
      if (!previousKey) continue;
      const order = compareKeys(previousKey, key);
      if (order > 0 || (order === 0 && !isTieAllowed))
        observation.mismatches.push(
          `${at} ${collection}: ${previousPointer} ${order === 0 ? 'ties' : 'before'} ${pointer}`,
        );
    }
  };
  engineProbe.onSolve = ({ result }) => {
    const at = `${step} solve ${++solveInStep}`;
    if (result.kind !== 'solved') return;
    const { view } = result;
    const keyOf = (
      instance: InstanceId | undefined,
      ...rest: (readonly number[])[]
    ): Keyed => {
      const reading =
        instance === undefined ? undefined : view.fields.get(instance);
      return reading
        ? [readPointer(reading) || '/', [reading.rank, ...rest]]
        : [`instance ${String(instance)}`, undefined];
    };
    check(
      at,
      'fields',
      [...view.fields.values()].map((reading) => [
        readPointer(reading) || '/',
        [reading.rank],
      ]),
      false,
    );
    check(
      at,
      'injects',
      view.injects.map(({ rule, arrayPositions, preorder }) =>
        keyOf(rule.instance, arrayPositions, [preorder]),
      ),
      false,
    );
    let isDepartedSeen = false;
    check(
      at,
      'derived advances',
      result.derivedAdvance.map(({ instance }): Keyed => {
        const reading = view.fields.get(instance);
        if (!reading) {
          isDepartedSeen = true;
          return [`departed ${instance}`, [[Number.MAX_SAFE_INTEGER]]];
        }
        const pointer = readPointer(reading) || '/';
        if (isDepartedSeen)
          return [`${pointer} after a departed key`, undefined];
        return [pointer, [[reading.path.length], reading.rank]];
      }),
      false,
    );
    check(
      at,
      'lineage advances',
      result.lineageAdvances.map((advance) => {
        const [pointer, key] = keyOf(readAdvanceInstance(advance));
        return [`${advance.kind} ${pointer}`, key];
      }),
      true,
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
