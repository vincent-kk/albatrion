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
import { decideBoundGate } from '../utils/structure/decideBoundGate';
import { decideGate } from '../utils/structure/decideGate';

const ref = { $ref: '#/$defs/N' };
const v = { type: 'number' };

it('uses a decided negative supplier even if another branch is undecided in the current or former layout', () => {
  const instance: InstanceMap = [2];
  instance.gateSuppliers = new Map([[0, [2, 3]]]);
  const required = { occurrence: 0, negated: true };
  const state = { solved: [undefined, undefined, undefined, false] };
  expect(matchesGate(state, instance, required)).toBe(true);
  expect(matchesGate(state, instance, required, () => undefined)).toBe(false);
  expect(matchesGate(state, instance, required, (id) => id === 2 ? false : undefined)).toBe(true);
  expect(matchesGate(state, instance, { occurrence: 0, negated: false })).toBe(false);
});

it.each(['direct', 'bound'])('forwards an undecided %s condition without satisfying either polarity', (kind) => {
  const object = { type: ['object', 'null'], properties: { v, next: ref } };
  const branch = { ...(kind === 'direct' ? object : ref), controls: { active: '../v === 1' } };
  const input = buildGraphInput(blueprint({
    type: 'object',
    properties: { top: ref },
    $defs: { N: { ...object, properties: { v, branch } } },
  } as Parameters<typeof blueprint>[0]));
  const compiled = compileRoot(input, readAdmissionFeatures(input.root));
  if (typeof compiled === 'string') throw Error(compiled);
  const engine = createEngineState(compiled);
  const value = { top: { v: 1, branch: kind === 'direct' ? { v: 0, next: null } : { v: 0, branch: null } } };
  const result = run(engine, { kind: 'load', scope: 'mount', value });
  if (!engine.state) throw Error(result.kind);
  const state = { ...engine.state, work: createSettlementWork(engine.state.rank) };
  const outer = compiled.graph;
  const slot = outer.key.indexOf('branch');
  const held = state.instanceMap[0][slot];
  const graph = state.template[held];
  const map = state.instanceMap[held];
  const supplier = state.instanceMap[0][kind === 'direct'
    ? outer.ownGate[slot]
    : [...outer.boundGates!].find(([, gate]) => gate.host === slot)![0]];
  const local = kind === 'direct'
    ? graph.ownGate[0]
    : [...graph.boundGates!].find(([, gate]) => gate.host === 0)![0];
  expect(state.extReaders[supplier]?.has(map[local])).toBe(true);
  for (const decision of [true, undefined, false, undefined, true]) {
    state.solved[supplier] = decision;
    if (kind === 'direct') decideGate(state, map[local]);
    else decideBoundGate(state, map[local], graph.boundGates!.get(local)!);
    expect(state.solved[map[local]]).toBe(decision);
    expect(matchesGate(state, map, { occurrence: local, negated: false })).toBe(decision === true);
    expect(matchesGate(state, map, { occurrence: local, negated: true })).toBe(decision === false);
  }
});
