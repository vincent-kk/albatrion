// Contract review of slice 6 S3b, claim 1 (finding H1), part 1b: forms built to give the preceding
// bindings a stale answer and then reach that slot while the answered lifetime's present place is not
// reached. Each scene records, per Solve with a preceding view, the stale answers, the premise (a
// stale answer at a reached slot whose lifetime the pass did not publish), the product close's
// departures, the lifetimes the product and the frozen walk lose, and judge W's differences.
import { describe, expect, it, vi } from 'vitest';

import { observeStaleSlots } from './fixtures/claims/observeStaleSlots';
import { STALE_SLOT_PINS } from './fixtures/claims/staleSlotPins';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusScene } from './fixtures/corpus/types';
import { requireAt, writeAt } from './fixtures/corpus/writeAt';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(async () => {
  await import('./fixtures/fullWalk/installFullWalkProbe');
  await import('./fixtures/claims/installStaleSlotProbe');
});

const item = { type: 'object', properties: { v: { type: 'string' } } } as const;
const listForm = {
  type: 'object',
  properties: { list: { type: 'array', items: item }, x: { type: 'number' } },
} as const;
const three = { list: [{ v: 'a' }, { v: 'b' }, { v: 'c' }], x: 0 };
const removeAt = (index: number): CorpusScene['steps'][number] => [
  `/list remove(${index})`,
  (root) => requireAt(root, '/list').remove!(index),
];

const scenes: Readonly<Record<string, CorpusScene>> = {
  B1: {
    name: 'B1 remove(0) then a write to another field',
    mount: () => mountForm(listForm, three),
    steps: [removeAt(0), writeAt('/x', 1), writeAt('/x', 2)],
  },
  B2: {
    name: 'B2 remove(0) then a write inside the items now at the vacated indexes',
    mount: () => mountForm(listForm, three),
    steps: [removeAt(0), writeAt('/list/1/v', 'z'), writeAt('/list/0/v', 'y')],
  },
  B2b: {
    name: 'B2b remove(1) then push into the vacated last index, then a write inside it',
    mount: () => mountForm(listForm, three),
    steps: [
      removeAt(1),
      ['/list push', (root) => requireAt(root, '/list').push!({ v: 'n' })],
      writeAt('/list/2/v', 'z'),
    ],
  },
  B3: {
    name: 'B3 swap of two items by a list write, then a leaf write in one of them',
    mount: () => mountForm(listForm, three),
    steps: [
      writeAt('/list', [{ v: 'b' }, { v: 'a' }, { v: 'c' }]),
      writeAt('/list/0/v', 'z'),
      writeAt('/list/1/v', 'y'),
      writeAt('/x', 1),
    ],
  },
  B4: {
    name: 'B4 a typed slot (string or object) switched away and back, then unrelated and inner writes',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            u: { type: ['object', 'string'], properties: { k: { type: 'string' } } },
            x: { type: 'number' },
          },
        },
        { u: { k: 'a' }, x: 0 },
      ),
    steps: [writeAt('/u', 's'), writeAt('/u', { k: 'b' }), writeAt('/x', 1), writeAt('/u/k', 'c')],
  },
  B4b: {
    name: 'B4b a oneOf slot (object or null) switched away and back, then unrelated and inner writes',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            u: {
              oneOf: [
                { type: 'object', properties: { a: { type: 'number' } } },
                { type: 'null' },
              ],
            },
            x: { type: 'number' },
          },
        },
        { u: { a: 1 }, x: 0 },
      ),
    steps: [writeAt('/u', null), writeAt('/u', { a: 2 }), writeAt('/x', 1), writeAt('/u/a', 3)],
  },
  B5: {
    name: 'B5 insert at the front, then a write to a later item and another field',
    mount: () => mountForm(listForm, three),
    steps: [
      ['/list insert(0)', (root) => requireAt(root, '/list').insert!(0, { v: 'n' })],
      writeAt('/list/3/v', 'z'),
      writeAt('/list/1/v', 'y'),
      writeAt('/x', 1),
    ],
  },
  B6: {
    name: 'B6 items with a gated member: remove(0) where the first item hides it, then writes',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            list: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  on: { type: 'boolean' },
                  v: { type: 'string', controls: { active: '../on' } },
                },
              },
            },
            x: { type: 'number' },
          },
        },
        { list: [{ on: false, v: 'a' }, { on: true, v: 'b' }, { on: false, v: 'c' }], x: 0 },
      ),
    steps: [
      removeAt(0),
      writeAt('/list/1/on', true),
      writeAt('/x', 1),
      writeAt('/list/0/on', false),
      writeAt('/list/0/on', true),
    ],
  },
  B7: {
    name: 'B7 nested arrays: remove(0) on the outer list, then writes inside the inner lists',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            list: {
              type: 'array',
              items: {
                type: 'object',
                properties: { inner: { type: 'array', items: item } },
              },
            },
            x: { type: 'number' },
          },
        },
        {
          list: [
            { inner: [{ v: 'a0' }, { v: 'a1' }] },
            { inner: [{ v: 'b0' }, { v: 'b1' }] },
            { inner: [{ v: 'c0' }] },
          ],
          x: 0,
        },
      ),
    steps: [
      removeAt(0),
      writeAt('/list/0/inner/1/v', 'z'),
      writeAt('/list/1/inner/0/v', 'y'),
      ['/list/0/inner remove(0)', (root) => requireAt(root, '/list/0/inner').remove!(0)],
      writeAt('/list/0/inner/0/v', 'w'),
      writeAt('/x', 1),
    ],
  },
  B8: {
    name: 'B8 remove(0), commits of another field, then a write inside an item',
    mount: () => mountForm(listForm, three),
    steps: [removeAt(0), writeAt('/x', 1), writeAt('/x', 2), writeAt('/x', 3), writeAt('/list/1/v', 'z')],
  },
  B9: {
    name: 'B9 a derived mirror of the list: remove(0) and writes run a second Solve in one operation',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            list: { type: 'array', items: item },
            mirror: { type: 'array', items: item, controls: { derived: '../list' } },
            x: { type: 'number' },
          },
        },
        three,
      ),
    steps: [removeAt(0), writeAt('/list/1/v', 'z'), writeAt('/x', 1), writeAt('/list/0/v', 'y')],
  },
  B10: {
    name: 'B10 remove(0) and a write inside the moved item in one batch, then another field',
    mount: () => mountForm(listForm, three),
    steps: [
      [
        '/list remove(0) and /list/1/v <- "z" in one batch',
        (root) =>
          root.batch!(() => {
            requireAt(root, '/list').remove!(0);
            requireAt(root, '/list/1/v').setValue('z');
          }),
      ],
      writeAt('/x', 1),
      writeAt('/list/0/v', 'y'),
    ],
  },
  B11: {
    name: 'B11 a oneOf of two objects sharing a member name: switched away and back, then writes',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            u: {
              type: 'object',
              controls: { discriminator: 'kind' },
              properties: { kind: { type: 'string', enum: ['A', 'B'] } },
              oneOf: [
                { properties: { kind: { const: 'A' }, k: { type: 'string' }, a: { type: 'number' } } },
                { properties: { kind: { const: 'B' }, k: { type: 'number' }, b: { type: 'number' } } },
              ],
            },
            x: { type: 'number' },
          },
        },
        { u: { kind: 'A', k: 's', a: 1 }, x: 0 },
      ),
    steps: [
      writeAt('/u/kind', 'B'),
      writeAt('/u/kind', 'A'),
      writeAt('/x', 1),
      writeAt('/u/k', 't'),
      writeAt('/u/a', 2),
    ],
  },
  B12: {
    name: 'B12 items of a type union (object or string) moved by remove(0), then writes inside them',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            list: {
              type: 'array',
              items: { type: ['object', 'string'], properties: { v: { type: 'string' } } },
            },
            x: { type: 'number' },
          },
        },
        { list: ['s', { v: 'b' }, 't', { v: 'd' }], x: 0 },
      ),
    steps: [removeAt(0), writeAt('/list/0/v', 'z'), writeAt('/x', 1), writeAt('/list/2/v', 'y'), writeAt('/list/1', { v: 'n' })],
  },
  B13: {
    name: 'B13 remove(0), a write inside a moved item, then a subtree reset of the list and writes',
    mount: () => mountForm(listForm, three),
    steps: [
      removeAt(0),
      writeAt('/list/0/v', 'z'),
      ['/list resetSubtree()', (root) => requireAt(root, '/list').resetSubtree!()],
      writeAt('/list/1/v', 'y'),
      writeAt('/x', 1),
    ],
  },
  B14: {
    name: 'B14 items with a derived member: remove(0), then writes inside the moved items and beside',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            list: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  v: { type: 'string' },
                  w: { type: 'string', controls: { derived: "../v + '!'" } },
                },
              },
            },
            x: { type: 'number' },
          },
        },
        three,
      ),
    steps: [removeAt(0), writeAt('/list/1/v', 'z'), writeAt('/x', 1), writeAt('/list/0/v', 'y')],
  },
  B15: {
    name: 'B15 a list inside a gated branch: remove(0), then the gate off and on, then a write inside an item',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            box: {
              type: 'object',
              controls: { active: '../on' },
              properties: { list: { type: 'array', items: item } },
            },
            x: { type: 'number' },
          },
        },
        { on: true, box: { list: [{ v: 'a' }, { v: 'b' }, { v: 'c' }] }, x: 0 },
      ),
    steps: [
      ['/box/list remove(0)', (root) => requireAt(root, '/box/list').remove!(0)],
      writeAt('/on', false),
      writeAt('/x', 1),
      writeAt('/on', true),
      writeAt('/box/list/1/v', 'z'),
    ],
  },
};

describe('claim 1b: forms that give a stale answer and reach its slot, against the frozen walk', () => {
  it.each(Object.keys(scenes))('%s', async (key) => {
    const observed = await observeStaleSlots(scenes[key]);
    dumpObserved(`scene ${key}`, observed);
    expect(observed).toEqual(STALE_SLOT_PINS.scenes[key]);
  });
});
