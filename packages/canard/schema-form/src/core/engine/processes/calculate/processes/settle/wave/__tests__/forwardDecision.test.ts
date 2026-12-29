import { expect, it } from 'vitest';

import { blueprint } from '@/schema-form/core/engine/processes/compile';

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
    enclosing,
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
    enclosing: [2],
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
      matchesGate({ solved: [], contentTemplate: [] }, instance, { occurrence: 0, negated: false }, read),
    ).toBe(true);
  expect(asked).toEqual([2]);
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
  const supplier = map.forwarded!.get(local)!;
  expect(state.extReaders[supplier]?.has(map[local])).toBe(true);
  for (const decision of [true, undefined, false, undefined, true]) {
    state.solved[supplier] = decision;
    state.work.heap.push(map[local]);
    evaluateStructure(state);
    expect(state.solved[map[local]]).toBe(decision);
    expect(matchesGate(state, map, { occurrence: local, negated: false })).toBe(decision === true);
    expect(matchesGate(state, map, { occurrence: local, negated: true })).toBe(decision === false);
  }
});
