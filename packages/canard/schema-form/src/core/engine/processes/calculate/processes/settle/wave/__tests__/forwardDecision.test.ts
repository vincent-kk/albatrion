import { expect, it } from 'vitest';

import { blueprint } from '@/schema-form/core/engine/processes/compile';

import type { Graph } from '../../../../structures/graph/types/graph';
import type { InstanceMap } from '../../../../structures/state/types/occurrenceTable';
import { matchesGate } from '../../../../structures/state/utils/selections/matchesGate';
import { buildGraphInput } from '../../../prepare/utils/buildGraphInput';
import { compileRoot } from '../../../prepare/utils/compileGraph/utils/compileRoot';
import { readAdmissionFeatures } from '../../../prepare/utils/compileGraph/utils/readAdmissionFeatures';
import { createEngineState } from '../../operate/utils/__tests__/fixtures/createEngineState';
import { run } from '../../operate/utils/__tests__/fixtures/drawnInputs';
import { createSettlementWork } from '../../operate/utils/createSettlementWork';
import { evaluateStructure } from '../utils/structure/evaluateStructure';

const ref = { $ref: '#/$defs/N' };
const v = { type: 'number' };

it('reads the conditions behind an answer where they are read otherwise than they are in effect', () => {
  const enclosing: InstanceMap = [2, 3, 4];
  const instance: InstanceMap = [5];
  const gate = (occurrence: number, negated = false) => ({
    occurrence,
    negated,
  });
  instance.place = {
    enclosingInstance: enclosing,
    questions: new Map([[0, 0]]),
    answers: [
      { occurrence: 9, conditionLists: [[gate(0), gate(1)], [gate(2, true)]] },
    ],
  };
  const state = { solved: [] as unknown[], contentTemplate: [] };
  state.solved[5] = true;
  const matches = (decided?: Readonly<Record<number, boolean>>) =>
    matchesGate(state, instance, gate(0), decided && ((id) => decided[id]));
  expect(matches()).toBe(true);
  expect(matches({})).toBe(false);
  expect(matches({ 2: true })).toBe(false);
  expect(matches({ 2: true, 3: true })).toBe(true);
  expect(matches({ 4: true })).toBe(false);
  expect(matches({ 4: false })).toBe(true);
});

it('asks the conditions behind each answer once in one reading', () => {
  const asked: number[] = [];
  const instance: InstanceMap = [5];
  instance.place = {
    enclosingInstance: [2],
    questions: new Map([[0, 0]]),
    answers: [
      { occurrence: 9, conditionLists: [[{ occurrence: 0, negated: false }]] },
    ],
  };
  const read = Object.assign((id: number) => asked.push(id) > 0, {
    answers: new Map(),
  });
  for (let time = 0; time < 3; time++)
    expect(
      matchesGate(
        { solved: [], contentTemplate: [] },
        instance,
        { occurrence: 0, negated: false },
        read,
      ),
    ).toBe(true);
  expect(asked).toEqual([2]);
});

it('asks the conditions behind a joined one once in a reading of its own', () => {
  const asked: number[] = [];
  const instance: InstanceMap = [0, 1, 2, 3];
  const joined = { occurrence: 3, negated: false };
  const graph: Pick<Graph, 'joinedGates'> = {
    joinedGates: new Map([
      [3, [[{ occurrence: 1, negated: true }], [{ occurrence: 2, negated: false }]]],
    ]),
  };
  const state = {
    // In effect the joined condition does not hold.
    solved: [undefined, true, false, false],
    contentTemplate: [graph as Graph],
  };
  const read = (decided: Readonly<Record<number, boolean>>) =>
    Object.assign((id: number) => (asked.push(id), decided[id]), {
      answers: new Map(),
    });
  expect(matchesGate(state, instance, joined)).toBe(false);
  expect(matchesGate(state, instance, joined, read({ 1: true, 2: false }))).toBe(false);
  const earlier = read({ 1: true, 2: true });
  asked.length = 0;
  for (let time = 0; time < 3; time++)
    expect(matchesGate(state, instance, joined, earlier)).toBe(true);
  expect(asked).toEqual([1, 2]);
  const refused = { ...joined, isRefused: true as const };
  expect(matchesGate(state, instance, refused, earlier)).toBe(false);
  expect(matchesGate(state, instance, refused, read({ 1: true, 2: false }))).toBe(true);
  // Without a decision a joined condition and a single one do not hold, and both are refused.
  for (const occurrence of [2, 3]) {
    const single = { occurrence, negated: false };
    expect(matchesGate(state, instance, single, read({}))).toBe(false);
    expect(matchesGate(state, instance, { ...single, isRefused: true }, read({}))).toBe(true);
  }
});

it.each([
  [false, true],
  [true, false],
])('refuses a condition that does not choose its piece, also without a decision: negated %s', (negated, chooses) => {
  const instance: InstanceMap = [0, 1];
  const refused = { occurrence: 1, negated, isRefused: true as const };
  for (const decision of [true, false, undefined]) {
    const state = { solved: [undefined, decision], contentTemplate: [] };
    expect(matchesGate(state, instance, refused)).toBe(decision !== chooses);
    expect(matchesGate(state, instance, refused, () => decision)).toBe(
      decision !== chooses,
    );
  }
});

it('forwards an undecided condition of a recursive property to the fields below it without satisfying either polarity', () => {
  const object = { type: ['object', 'null'], properties: { v, next: ref } };
  const branch = { ...ref, controls: { active: '../v === 1' } };
  const input = buildGraphInput(blueprint({
    type: 'object',
    properties: { top: ref },
    $defs: { N: { ...object, properties: { v, branch } } },
  } as Parameters<typeof blueprint>[0]));
  const compiled = compileRoot(input, readAdmissionFeatures(input.root));
  if (typeof compiled === 'string') throw Error(compiled);
  const engine = createEngineState(compiled);
  const value = { top: { v: 1, branch: { v: 0, branch: null } } };
  const result = run(engine, { kind: 'load', scope: 'mount', value });
  if (!engine.state) throw Error(result.kind);
  const state = { ...engine.state, work: createSettlementWork(engine.state.rank) };
  const held = state.instanceMap[0][compiled.graph.key.indexOf('branch')];
  const graph = state.contentTemplate[held];
  const map = state.contentMap[held];
  const [local] = [...graph.answers!.keys()];
  const supplier = map.forwardedAnswers!.get(local)!;
  expect(state.extReaders[supplier]?.has(map[local])).toBe(true);
  for (const decision of [true, undefined, false, undefined, true]) {
    state.solved[supplier] = decision;
    state.work.heap.push(map[local]);
    evaluateStructure(state, false);
    expect(state.solved[map[local]]).toBe(decision);
    expect(matchesGate(state, map, { occurrence: local, negated: false })).toBe(decision === true);
    expect(matchesGate(state, map, { occurrence: local, negated: true })).toBe(decision === false);
  }
});
