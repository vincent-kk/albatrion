import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import * as compiler from '../../../../prepare/utils/compileGraph';
import { compileRoot } from '../../../../prepare/utils/compileGraph/utils/compileRoot';
import { readAdmissionFeatures } from '../../../../prepare/utils/compileGraph/utils/readAdmissionFeatures';
import { isAttached } from '../../../wave/utils/observe/isAttached';
import { followInjectionPath } from '../../../wave/utils/request/followInjectionPath';
import { compileForm } from './fixtures/createEngineState';
import { NUMBER, mount, run } from './fixtures/drawnInputs';

beforeEach(() => {
  vi.spyOn(compiler, 'compileGraph').mockImplementation((input) =>
    compileRoot(input, readAdmissionFeatures(input.root)),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
});

const ref = { $ref: '#/$defs/N' };
const gate = { controls: { active: '/on === 1' } };
const open = (fields: object, on = 0) => {
  const schema = {
    type: 'object',
    properties: { on: NUMBER, top: ref, z: { ...NUMBER, ...gate } },
    $defs: {
      N: {
        type: ['object', 'null'],
        properties: { next: ref, v: NUMBER, ...fields },
      },
    },
  };
  const top = { v: 1, next: { v: 2, next: { v: 3, next: null } } };
  return mount(compileForm(schema as Parameters<typeof compileForm>[0]), {
    on,
    top,
  });
};
const toggle = (engine: ReturnType<typeof mount>, value: number) =>
  run(engine, {
    kind: 'write',
    target: { segments: ['on'] },
    origin: 'call',
    mode: 'replace',
    value,
  });

it.each(['active', 'derived'])(
  'retries a failing %s inside the same named region',
  (rule) => {
    const controls = { [rule]: '../v === 2 ? missing.name : 1' };
    const engine = open({ a: { ...NUMBER, controls } });
    const state = engine.state!;
    const ids = [...state.pending];
    expect(ids).toHaveLength(1);
    expect(isAttached(state, ids[0])).toBe(true);
    expect(state.template[ids[0]].pointer[state.local[ids[0]]]).toBe('/a');
    toggle(engine, 1);
    expect([...state.pending]).toEqual(ids);
  },
);

it('keeps a failed decision on the shell while its parent stays attached', () => {
  const active = '../v === 1 ? missing.name : false';
  const engine = open({ next: { ...ref, controls: { active } } });
  const state = engine.state!;
  const ids = [...state.pending];
  expect(ids).toHaveLength(1);
  expect(isAttached(state, ids[0])).toBe(true);
  toggle(engine, 1);
  expect([...state.pending]).toEqual(ids);
});

it('drops a pending formula when its recursive parent closes', () => {
  const controls = { derived: '../v === 2 ? missing.name : 1' };
  const engine = open(
    { next: { ...ref, ...gate }, a: { ...NUMBER, controls } },
    1,
  );
  expect(engine.state!.pending.size).toBe(1);
  toggle(engine, 0);
  expect(engine.state!.pending.size).toBe(0);
  toggle(engine, 2);
  expect(engine.state!.pending.size).toBe(0);
});

it('leaves failed decisions below a closed list out of the retry set', () => {
  const rows = {
    type: 'array',
    ...gate,
    items: {
      type: 'object',
      properties: {
        x: { ...NUMBER, controls: { active: 'missing.name' } },
        rows: { $ref: '#/properties/rows' },
      },
    },
  };
  const schema = { type: 'object', properties: { on: NUMBER, rows } };
  const engine = mount(
    compileForm(schema as Parameters<typeof compileForm>[0]),
    {
      on: 0,
      rows: [{ x: 1 }],
    },
  );
  expect(engine.state!.liveCount).toBe(2);
  expect(engine.state!.pending.size).toBe(0);
});

it.each([2, 513])(
  'resolves %i hidden steps without opening the target',
  (distance) => {
    const state = open({ next: { ...ref, ...gate } }).state!;
    const path = ['top', ...Array<string>(distance).fill('next'), 'v'];
    const before = state.liveCount;
    const target = followInjectionPath(state, path);
    expect(target?.path).toEqual(path);
    expect(target?.field).toBeDefined();
    expect(state.liveCount).toBe(before);
  },
);
