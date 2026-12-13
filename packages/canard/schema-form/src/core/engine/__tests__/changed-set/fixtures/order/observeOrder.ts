import type { InstanceId } from '../../../../settle/types/address';
import type { SolvedView } from '../../../../settle/types/solvedState';
import { comparePosition } from '../../../../settle/utils/order/comparePosition';
import { runScene } from '../corpus/runScene';
import type { CorpusScene } from '../corpus/types';
import { readPointer } from '../journal/observeJournal';
import { disarmEngineProbe, engineProbe } from '../probe/engineProbe';

/** What scene 2 records for one corpus scene. */
export interface OrderObservation {
  /** Adjacent pairs of a collection whose iteration order is not rank order. */
  readonly mismatches: string[];
  /** Collections checked, with their sizes, so that an empty check is visible. */
  readonly checked: Record<string, number>;
  /** Root and named containers' child names after each step. */
  readonly children: string[];
}

/** One member of an ordered collection: its pointer and rank. */
type Ranked = readonly [pointer: string, rank: readonly number[] | undefined];

/**
 * Scene 2's probe: on every solved view compare iteration order with rank order (comparePosition)
 * for `fields`, `injects`, `resetInteraction` and the flag evaluation hosts, and do the same for
 * the delivery's changed records using the ranks of the last solved view.
 * @param scene - Corpus scene to run
 * @param childrenOf - Container pointers whose child names are recorded after each step
 * @returns The mismatches, the checked collection sizes and the recorded child names
 */
export async function observeOrder(
  scene: CorpusScene,
  childrenOf: readonly string[] = [],
): Promise<OrderObservation> {
  const observation: OrderObservation = {
    mismatches: [],
    checked: {},
    children: [],
  };
  let step = '';
  let solveInStep = 0;
  let lastView: SolvedView | undefined;
  /** Record every adjacent pair that rank order would swap. */
  const check = (
    at: string,
    collection: string,
    members: readonly Ranked[],
  ) => {
    observation.checked[collection] =
      (observation.checked[collection] ?? 0) + members.length;
    for (let index = 1; index < members.length; index++) {
      const [leftPointer, left] = members[index - 1];
      const [rightPointer, right] = members[index];
      if (!left || !right || comparePosition(left, right) > 0)
        observation.mismatches.push(
          `${at} ${collection}: ${leftPointer || '/'} before ${rightPointer || '/'}`,
        );
    }
  };
  const rankOf = (view: SolvedView, instance: InstanceId): Ranked => {
    const reading = view.fields.get(instance);
    return reading
      ? [readPointer(reading), reading.rank]
      : [`instance ${instance}`, undefined];
  };
  const ranksByPointer = (view: SolvedView) =>
    new Map(
      [...view.fields.values()].map((reading) => [
        readPointer(reading),
        reading.rank,
      ]),
    );
  engineProbe.onSolve = ({ result, flagHosts }) => {
    const at = `${step} solve ${++solveInStep}`;
    if (result.kind !== 'solved') return;
    const { view } = result;
    lastView = view;
    const ranks = ranksByPointer(view);
    check(
      at,
      'fields',
      [...view.fields.values()].map((reading) => [
        readPointer(reading),
        reading.rank,
      ]),
    );
    check(
      at,
      'injects',
      view.injects.map(({ rule }) => rankOf(view, rule.instance)),
    );
    check(
      at,
      'resetInteraction',
      view.resetInteraction.map(({ rule }) => rankOf(view, rule.instance)),
    );
    check(
      at,
      'flag hosts',
      flagHosts.map((host) => [host, ranks.get(host)]),
    );
  };
  engineProbe.onDelivery = (paths) => {
    if (!lastView) return;
    const ranks = ranksByPointer(lastView);
    check(
      `${step} delivery`,
      'delivery changed',
      paths.map((path) => [path, ranks.get(path)]),
    );
  };
  try {
    await runScene(
      scene,
      (next) => {
        step = next;
        solveInStep = 0;
      },
      (root, settled) => {
        for (const pointer of childrenOf) {
          const node = pointer === '' ? root : root.find(pointer);
          const names = (node?.children ?? []).map(({ name }) => String(name));
          observation.children.push(
            `${settled} ${pointer || '/'}: ${names.join(',')}`,
          );
        }
      },
    );
  } finally {
    disarmEngineProbe();
  }
  return observation;
}
