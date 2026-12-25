import { beforeEach, expect, it } from 'vitest';

import type { State } from '../../../../../structures/state/types/state';
import { setStored } from '../../../utils/cells/setStored';
import { createContainers } from '../../../utils/install/createContainers';
import { rollback } from '../../../utils/journal/rollback';
import { createState } from '../createState';
import { beginOperation } from '../writes/beginOperation';
import { compileForm } from './fixtures/createEngineState';

const { graph } = compileForm({
  type: 'object',
  properties: {
    o: {
      type: 'object',
      properties: {
        p: { type: 'object', properties: { d: { type: 'number' } } },
      },
    },
  },
});
const o = graph.childByKey[0]!.get('o')![0]!;
const p = graph.childByKey[o]!.get('p')![0]!;
const d = graph.childByKey[p]!.get('d')![0]!;
let state: State;
beforeEach(() => {
  state = createState(graph, { o: { p: { d: 1 } } }, undefined);
  beginOperation(state);
  createContainers(state, d);
});

it('gives an outer object a source again after a write took it away', () => {
  setStored(state, o, null);
  createContainers(state, d);
  expect(state.stored[o]).toEqual({});
});

it('checks the objects again after an input was undone', () => {
  setStored(state, o, null);
  beginOperation(state);
  createContainers(state, d);
  rollback(state, state.kind.length);
  expect(state.stored[o]).toBeNull();
  beginOperation(state);
  createContainers(state, d);
  expect(state.stored[o]).toEqual({});
});

it('walks the objects once while no source of an object changes', () => {
  setStored(state, d, 2);
  const { containerRevision } = state;
  state.stored[o] = null;
  createContainers(state, d);
  expect(state.stored[o]).toBeNull();
  expect(state.containerRevision).toBe(containerRevision);
});

/** `o` is a number or an object by the fragment that applies; `h` shows while `on` is 1. */
const choices = compileForm({
  type: 'object',
  properties: {
    on: { type: 'number' },
    h: {
      type: 'object',
      controls: { active: '/on === 1' },
      properties: { d: { type: 'number' } },
    },
  },
  allOf: [
    {
      controls: { active: '/on === 1' },
      properties: { o: { type: 'number' } },
    },
    {
      controls: { active: '/on === 2' },
      properties: {
        o: { type: 'object', properties: { d: { type: 'number' } } },
      },
    },
  ],
}).graph;

it('checks the objects again when an address of several types changes', () => {
  const form = createState(choices, { on: 2, o: { d: 1 } }, undefined);
  const twins = choices.childByKey[0]!.get('o')!;
  const object = twins.find((twin) => choices.childByKey[twin])!;
  const child = choices.childByKey[object]!.get('d')![0]!;
  expect(form.kind[form.slot[object]!]).not.toBe(form.kind[object]);
  beginOperation(form);
  createContainers(form, child);
  setStored(form, form.slot[object]!, null);
  createContainers(form, child);
  expect(form.stored[form.slot[object]!]).toEqual({});
});

it('parks an object for a hidden field in every layout step', () => {
  const form = createState(choices, { on: 0 }, undefined);
  const hidden = choices.childByKey[0]!.get('h')![0]!;
  const child = choices.childByKey[hidden]!.get('d')![0]!;
  beginOperation(form);
  for (const _ of [1, 2]) {
    createContainers(form, child);
    expect([...form.work.parked.keys()]).toEqual([hidden]);
    form.work.parked.clear();
  }
});
