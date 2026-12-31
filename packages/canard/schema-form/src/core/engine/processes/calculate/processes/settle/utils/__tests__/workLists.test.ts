import { expect, it } from 'vitest';

import type { SettlementWork } from '../../../../structures/state/types/settlementWork';
import type { State } from '../../../../structures/state/types/state';
import type { WorkList } from '../../../../structures/state/types/workList';
import { OccurrenceHeap } from '../lists/OccurrenceHeap';
import { OccurrenceList } from '../lists/OccurrenceList';
import { OccurrenceMap } from '../lists/OccurrenceMap';

/** A state in which 4 has ended, and a reader that ends another entry and adds one at the turn of a third. */
const prepare = (turn: number, ending: number, add: () => void = () => {}) => {
  const ended = new Set([4]);
  const given: number[] = [];
  const read = (_: State, id: number): void => {
    given.push(id);
    if (id !== turn) return;
    ended.add(ending);
    add();
  };
  const state = { depth: [0, 1, 1, 0, 0, 1], work: { endedOccurrences: ended } };
  return { state: state as unknown as State, given, read };
};

it('takes what matches in the order it was added, asks at each turn what has ended, and takes what came meanwhile', () => {
  const list = new OccurrenceList([3, 4, 1, 2]);
  const { state, given, read } = prepare(3, 2, () => list.add(0));
  list.takeEach(state, read, undefined, (id) => id !== 1);
  expect(given).toEqual([3, 0]);
  expect([...list]).toEqual([1]);
});

it('asks of no entry that has ended whether to take it, and takes it off', () => {
  const list = new OccurrenceList([4, 3]);
  const { state, given, read } = prepare(-1, -1);
  const asked: number[] = [];
  const refuse = (id: number): boolean => {
    asked.push(id);
    return false;
  };
  list.takeEach(state, read, undefined, refuse);
  expect([asked, given, [...list]]).toEqual([[3], [], [3]]);
});

it('gives each reader the context itself', () => {
  const context = {};
  const contexts: unknown[] = [];
  const keep = (_state: State, _id: number, given: object): void =>
    void contexts.push(given);
  const { state } = prepare(-1, -1);
  new OccurrenceList([1]).takeEach(state, keep, context);
  new OccurrenceList([1]).takeByDepth(state, keep, context);
  new OccurrenceList([1]).showEach(state, keep, context);
  expect(contexts).toHaveLength(3);
  for (const given of contexts) expect(given).toBe(context);
});

it('takes an outer entry first, asks at each turn what has ended, and leaves what came meanwhile', () => {
  const list = new OccurrenceList([1, 4, 2, 5, 3]);
  const { state, given, read } = prepare(3, 2, () => list.add(0));
  list.takeByDepth(state, read, undefined);
  expect(given).toEqual([3, 1, 5]);
  expect([...list]).toEqual([0]);
});

it('shows what has not ended and leaves every entry', () => {
  const list = new OccurrenceList([3, 4, 1]);
  const { state, given, read } = prepare(3, 1);
  list.showEach(state, read, undefined);
  expect(given).toEqual([3]);
  expect([...list]).toEqual([3, 4, 1]);
});

it('takes each entry with its value and asks at each turn what has ended', () => {
  const map = new OccurrenceMap([
    [3, 'c'],
    [1, 'a'],
    [2, 'b'],
  ]);
  const values: string[] = [];
  const { state, given, read } = prepare(3, 1);
  map.takeEach(
    state,
    (_, id, value, context) => {
      read(state, id);
      values.push(value + context);
    },
    '!',
  );
  expect([given, values]).toEqual([
    [3, 2],
    ['c!', 'b!'],
  ]);
  expect(map.size).toBe(0);
});

it('moves the value of an occurrence that is about to end, also an undefined one', () => {
  const map = new OccurrenceMap<number | undefined>([
    [1, undefined],
    [2, 7],
    [3, 8],
  ]);
  map.move(1, 5);
  map.move(2, 3);
  map.move(6, 0);
  expect([...map]).toEqual([
    [3, 7],
    [5, undefined],
  ]);
});

it('takes the lowest rank first, asks at each turn what has ended, and takes what came meanwhile', () => {
  const heap = new OccurrenceHeap([5, 1, 3, 2, 4]);
  for (const id of [0, 2, 1, 4]) heap.push(id);
  const { state, given, read } = prepare(1, 2, () => heap.push(3));
  heap.takeEach(state, read);
  expect(given).toEqual([1, 3, 0]);
  expect(heap.size).toBe(0);
});

/** Checked by the type check alone: a list of work cannot be read without asking what has ended. */
it('has a type that no loop and no copy can read', () => {
  const readDirectly = (work: SettlementWork, list: WorkList) => {
    // @ts-expect-error A list of work has no iterator.
    for (const _ of work.layoutQueue);
    // @ts-expect-error Neither has a list with values.
    for (const _ of work.selectedFacts);
    // @ts-expect-error Nor the ordered queue.
    for (const _ of work.heap);
    // @ts-expect-error The ordered queue gives nothing out by itself.
    work.heap.pop();
    // @ts-expect-error A value is given out with the question alone.
    work.selectedFacts.get(1);
    // @ts-expect-error So is the answer whether one waits.
    work.arrivals.has(1);
    // @ts-expect-error A copy would be read without the question.
    new Set<number>(list);
    // @ts-expect-error So would every entry given to a function that does not ask.
    list.forEach(() => {});
  };
  expect(readDirectly).toBeTypeOf('function');
});
