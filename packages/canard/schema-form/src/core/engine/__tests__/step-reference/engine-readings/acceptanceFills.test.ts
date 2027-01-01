import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

import { reloadFieldNodeForm } from '../../../../surface';
import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';
import { step } from '../step';
import type { Operation, Write } from '../types';

/** Compare completed writes, fills and retained raw terminal sources. */
function compareHistory(
  schema: AuthoredSchema & Record<string, unknown>,
  source: unknown,
  operations: readonly Operation[],
  final: unknown,
) {
  const { root, thrownErrors } = startSceneRun({ schema }, source);
  expect(thrownErrors).toEqual([]);
  let reference = step(schema, undefined, { kind: 'load', value: source });
  const compare = () => {
    expect(reference.error).toBeUndefined();
    expect(root.outputValue).toEqual(reference.readings.get('')?.output);
    for (const [path, reading] of reference.readings) {
      const node = path ? root.find(path) : root;
      if (node?.strategy === 'terminal' && reading.isLive)
        expect(node.source, path).toEqual(reading.keptSource);
    }
  };
  const write = ({ path, value }: Write) =>
    (path ? root.find(path)! : root).setValue(value);
  compare();
  for (const operation of operations) {
    if (!('kind' in operation)) write(operation);
    else if (operation.kind === 'load')
      reloadFieldNodeForm(root, operation.value);
    else if (operation.kind === 'reset')
      root.find(operation.path)!.resetSubtree();
    else if (operation.kind === 'batch')
      root.batch(() => {
        for (const member of operation.writes)
          if (!('kind' in member)) write(member);
      });
    else throw new Error('Unsupported operation ' + operation.kind);
    reference = step(schema, reference.state, operation);
    compare();
  }
  expect(root.outputValue).toEqual(final);
  return root;
}

it('replaces a rejected number only at the field with an appearance default', () => {
  compareHistory(
    {
      type: 'object',
      properties: {
        filled: { type: 'number', default: 7 },
        unfilled: { type: 'number' },
      },
    },
    { filled: 'bad', unfilled: 'bad' },
    [],
    { filled: 7 },
  );
});

it('keeps a rejected source written to an established field', () => {
  compareHistory(
    { type: 'object', properties: { n: { type: 'number', default: 7 } } },
    { n: 5 },
    [{ path: '/n', value: 'bad' }],
    {},
  );
});

it('keeps null above a child default when no type excludes it', () => {
  const schema = {
    type: 'object',
    properties: {
      box: { properties: { n: { type: 'number', default: 3 } } },
    },
  };
  const value = { box: null };
  const reference = step(schema, undefined, { kind: 'load', value });
  expect(reference.error).toBeUndefined();
  expect(reference.readings.get('')?.output).toEqual({ box: { n: 3 } });
  const { root, thrownErrors } = startSceneRun({ schema }, value);
  expect(thrownErrors).toEqual([]);
  expect(root.outputValue).toEqual(value);
  expect(root.find('/box/n')).toBeNull();
});

it('admits a child default when an explicit object type rejects null', () => {
  compareHistory(
    {
      type: 'object',
      properties: {
        box: { type: 'object', properties: { n: { type: 'number', default: 3 } } },
      },
    },
    { box: null },
    [],
    { box: { n: 3 } },
  );
});

it('keeps accepted null whole and admits no child', () => {
  const root = compareHistory(
    {
      type: 'object',
      properties: {
        box: {
          type: 'object',
          nullable: true,
          properties: { n: { type: 'number', default: 3 } },
        },
      },
    },
    { box: null },
    [],
    { box: null },
  );
  expect(root.find('/box/n')).toBeNull();
});

it('replaces the rejected portions and extra keys when a load handler injects an object', () => {
  const { root, thrownErrors } = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: {
          box: {
            type: 'object',
            properties: {
              keep: { type: 'number' },
              fill: { type: 'number' },
              leave: { type: 'number' },
            },
          },
          trigger: {
            type: 'number',
            controls: {
              inject: () => ({ '/box': { keep: 8, fill: 9, extra: 10 } }),
            },
          },
        },
      },
    },
    { box: { keep: '2', fill: 'bad', leave: 'also bad' } },
  );
  expect(thrownErrors).toEqual([]);
  expect(root.outputValue).toEqual({ box: { keep: 2, fill: 9, extra: 10 } });
  expect(root.find('/box/leave')?.source).toBeUndefined();
});

it('honors installed array extent while replacing a rejected item', () => {
  compareHistory(
    {
      type: 'object',
      properties: {
        list: { type: 'array', items: { type: 'number' }, default: [8, 9, 10] },
      },
    },
    { list: ['2', 'bad'] },
    [],
    { list: [2, 9] },
  );
});

it('takes a newly selected default on reload and keeps the live field until then', () => {
  compareHistory(
    {
      type: 'object',
      properties: { choose: { type: 'boolean' }, p: { type: 'number' } },
      allOf: [
        {
          controls: { active: './choose === true' },
          properties: { p: { type: 'number', default: 7 } },
        },
      ],
    },
    { choose: false, p: 'bad' },
    [
      { path: '/choose', value: true },
      { kind: 'load', value: { choose: true, p: 'bad' } },
    ],
    { choose: true, p: 7 },
  );
});

it('fills on readmission in a batch after live narrowing leaves the source unread', () => {
  compareHistory(
    {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        narrow: { type: 'boolean' },
        p: {
          type: ['string', 'number'],
          default: 0,
          controls: { active: '../open === true' },
        },
      },
      allOf: [
        {
          controls: { active: './narrow === true' },
          properties: { p: { type: 'number' } },
        },
      ],
    },
    { open: true, narrow: false, p: 'abc' },
    [
      { path: '/narrow', value: true },
      {
        kind: 'batch',
        writes: [
          { path: '/open', value: false },
          { path: '/open', value: true },
        ],
      },
      { path: '/narrow', value: false },
    ],
    { open: true, narrow: false, p: 0 },
  );
});

it('releases a formula when selected kinds reject its loaded source', () => {
  compareHistory(
    {
      type: 'object',
      properties: {
        narrow: { type: 'boolean' },
        n: { type: ['string', 'number'], controls: { derived: '7' } },
      },
      allOf: [
        {
          controls: { active: './narrow === true' },
          properties: { n: { type: 'number' } },
        },
      ],
    },
    { narrow: true, n: 'bad' },
    [],
    { narrow: true, n: 7 },
  );
});

it('replaces a rejected branch source supplied when the field appears', () => {
  compareHistory(
    {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        box: {
          type: 'object',
          default: { n: 7 },
          properties: { n: { type: 'number' } },
          controls: { active: '../open === true' },
        },
      },
    },
    { open: false },
    [{ path: '', value: { open: true, box: 'bad' } }],
    { open: true, box: { n: 7 } },
  );
});

it('protects a reset source in a handler write to an enclosing address', () => {
  compareHistory(
    {
      type: 'object',
      properties: {
        box: {
          type: 'object',
          properties: {
            n: {
              type: 'number',
              controls: {
                inject: () => ({ '/box': { n: 9, other: 2 } }),
              },
            },
            other: { type: 'number' },
          },
        },
      },
    },
    { box: { n: 1, other: 3 } },
    [{ kind: 'reset', path: '/box/n' }],
    { box: { n: 1, other: 2 } },
  );
});
