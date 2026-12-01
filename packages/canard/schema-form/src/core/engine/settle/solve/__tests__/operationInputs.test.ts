import { expect, it } from 'vitest';

import type { FieldMemory } from '../../types/fieldMemory';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';
import { expectReferenceState } from './reference/expectReferenceState';
import { recordFirstReferenceSolves } from './reference/recordFirstReferenceSolves';

const { step } = await import('../../../__tests__/step-reference/step');

it('invalidates an unchanged formula key when an effective ancestor was written', () => {
  const schema = {
    type: 'object',
    properties: {
      seed: { type: 'string' },
      box: {
        type: 'object',
        properties: {
          text: { type: 'string', controls: { derived: '../../seed' } },
        },
      },
    },
  };
  const input = makeSolveInput(schema, {
    seed: 'computed',
    box: {},
  });
  const root = input.blueprint.root;
  const box = root.childEntries.find(({ name }) => name === 'box')?.node;
  const text = box?.childEntries.find(({ name }) => name === 'text')?.node;
  if (!box || !text) throw new Error('Expected analyzed field binding');
  const parentSlot = input.resolveSourceSlot(['box'], box.id, 'root');
  const slot = input.resolveSourceSlot(['box', 'text'], text.id, parentSlot);
  const memory: FieldMemory = {
    isEdited: false,
    isTouched: false,
    resetInteractionDecisions: [],
    derivedKey: {
      declaration: '#/properties/box/properties/text/controls/derived',
      inputs: ['computed'],
    },
  };
  const working = {
    ...input,
    nextInstance: 2,
    previouslyLiveInstances: new Set([1]),
    memory: new Map([[1, memory]]),
    sources: new Map([
      ...input.sources,
      [
        slot,
        {
          slot,
          parentSlot,
          path: ['box', 'text'],
          instance: 1,
          template: text.id,
          value: 'held',
        },
      ] as const,
    ]),
  };
  const held = solve(working);
  const reset = solve({ ...working, invalidatedAncestors: [['box']] });
  expect(held).toMatchObject({
    kind: 'solved',
    view: { output: { box: { text: 'held' } } },
  });
  expect(reset).toMatchObject({
    kind: 'solved',
    view: { output: { box: { text: 'computed' } } },
    derivedAdvance: [{ instance: 1, value: 'computed' }],
  });
});

it('inherits source and write lineage when charging one more recursive occurrence', () => {
  const schema = {
    $ref: '#/$defs/link',
    $defs: {
      link: {
        type: 'object',
        properties: {
          again: { type: 'boolean' },
          next: {
            $ref: '#/$defs/link',
            controls: { active: '../again === true' },
          },
        },
      },
    },
  };
  const declaration = '#/$defs/link/properties/next/controls/active';
  const input = makeSolveInput(schema, { again: true, next: { again: true } });
  const root = input.sources.get('root');
  if (!root || root.storage === 'split')
    throw new Error('Expected an unsplit installed root source');
  const working = {
    ...input,
    sources: new Map([['root', { ...root, instance: 0 }]]),
    nextInstance: 1,
  };
  const witness = {
    kind: 'budget',
    failure: {
      kind: 'lineage',
      members: [{ declaration, materializedPath: ['next', 'next'] }],
    },
  };
  expect(solve(working).kind).toBe('solved');
  expect(
    solve({
      ...working,
      lineage: new Map([[0, new Map([[declaration, 64]])]]),
    }),
  ).toMatchObject(witness);
  const write = {
    path: [],
    writeOrdinal: 0,
    inheritedCounts: new Map([[declaration, 64]]),
  };
  expect(
    solve({ ...working, provenance: [{ ...write, suppliedPaths: [] }] }),
  ).toMatchObject(witness);
  expect(
    solve({
      ...working,
      provenance: [{ ...write, path: ['next', 'again'], suppliedPaths: [] }],
    }),
  ).toMatchObject(witness);
  const absent = solve({
    ...working,
    provenance: [{ ...write, suppliedPaths: [] }],
  });
  const rejected = solve({
    ...working,
    sources: new Map([
      [
        'root',
        {
          ...root,
          instance: 0,
          value: { again: true, next: { again: true, next: 'bad' } },
        },
      ],
    ]),
    provenance: [{ ...write, suppliedPaths: [['next', 'next']] }],
  });
  expect(rejected.kind).toBe(absent.kind);
  expect(rejected).toMatchObject(witness);
  expect(
    solve({
      ...working,
      sources: new Map([
        [
          'root',
          {
            ...root,
            instance: 0,
            value: {
              again: true,
              next: { again: true, next: { again: false } },
            },
          },
        ],
      ]),
      provenance: [{ ...write, suppliedPaths: [['next', 'next']] }],
    }).kind,
  ).toBe('solved');
});

it('compares real reference reaction writes carrying inherited lineage', () => {
  const schema = {
    type: 'object',
    properties: {
      trigger: {
        type: 'string',
        controls: {
          injectTo: (value: unknown) =>
            value === 'go' ? { '../rows': [{}] } : {},
        },
      },
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: { value: { type: 'number', controls: { derived: '9' } } },
        },
      },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { trigger: 'stop' },
  });
  let inherited = 0;
  recordFirstReferenceSolves(
    () => step(schema, loaded.state, { path: '/trigger', value: 'go' }),
    () => {},
    (incoming, facts) => {
      const { input, actual } = expectReferenceState(
        schema,
        incoming,
        facts,
        'lineage after a real reaction write',
      );
      expect(input.lineage.size).toBeGreaterThan(0);
      expect(
        input.provenance.some(
          ({ inheritedCounts, suppliedPaths }) =>
            inheritedCounts.has('#/properties/trigger/controls/injectTo') &&
            suppliedPaths.length > 0,
        ),
      ).toBe(true);
      expect(actual).toMatchObject({
        kind: 'solved',
        view: { output: { rows: [{ value: 9 }] } },
      });
      inherited++;
    },
  );
  expect(inherited).toBe(1);
});
