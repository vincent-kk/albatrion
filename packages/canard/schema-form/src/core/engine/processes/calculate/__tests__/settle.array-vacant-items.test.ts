import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '../../../../../__tests__/fixtures/nodeFromJSONSchema';
import {
  type SceneStep,
  compareWithWaveForm,
} from '../../../__tests__/fixtures/compareWithWaveForm';

/** An object whose `rows` hold the given items, beside other properties. */
const rowsOf = (items: unknown, properties: Record<string, unknown> = {}) => ({
  type: 'object',
  properties: { ...properties, rows: { type: 'array', items } },
});
const name = { properties: { name: { type: 'string' } } };
/** A handler puts the form in the compile mode that accepts output options. */
const handler = { type: 'number', controls: { inject: () => ({}) } };

// filid:contract settle-array-vacant-items
describe('array items without a value', () => {
  it.each<[string, unknown, unknown, SceneStep[], string[]]>([
    [
      'an object item starts as an object and stays vacant once cleared and moved',
      rowsOf({ type: 'object', ...name }),
      { rows: [] },
      [
        { push: ['rows'] },
        { insert: ['rows', 0] },
        { set: [['rows', 0], undefined] },
        { insert: ['rows', 0, { name: 'a' }] },
        { remove: ['rows', 0] },
      ],
      ['/rows/0', '/rows/1', '/rows/1/name'],
    ],
    [
      'an item without an authored type stays vacant until a child is written',
      rowsOf(name),
      { rows: [] },
      [{ push: ['rows'] }, { set: [['rows', 0, 'name'], 'b'] }],
      ['/rows/0', '/rows/0/name'],
    ],
    [
      'a nullable item stays vacant and keeps null',
      rowsOf({ type: ['object', 'null'], ...name }, { a: handler }),
      { rows: [null, {}, undefined] },
      [{ push: ['rows'] }],
      ['/rows/0', '/rows/1', '/rows/2', '/rows/3'],
    ],
    [
      'an array item starts as an array and a supplied hole stays vacant',
      rowsOf({ type: 'array', items: { type: 'string' } }),
      { rows: [undefined, []] },
      [{ push: ['rows'] }, { set: [['rows', 2], undefined] }],
      ['/rows/0', '/rows/1', '/rows/2'],
    ],
    [
      'the default of a string item fills an inserted row and does not refill a cleared row',
      rowsOf({ type: 'string', default: 'd' }),
      { rows: [] },
      [
        { push: ['rows'] },
        { set: [['rows', 0], ''] },
        { set: [['rows', 0], undefined] },
        { insert: ['rows', 0] },
      ],
      ['/rows/0', '/rows/1'],
    ],
    [
      'the default of a child comes before the empty start of its item',
      rowsOf({
        type: 'object',
        properties: { name: { type: 'string', default: 'd' } },
      }),
      { rows: [] },
      [{ push: ['rows'] }, { insert: ['rows', 0, { name: 'a' }] }],
      ['/rows/0', '/rows/0/name', '/rows/1', '/rows/1/name'],
    ],
    [
      'an explicit omitEmpty of an object or array item leaves its position',
      rowsOf(
        { type: 'object', ...name, options: { omitEmpty: true } },
        {
          a: handler,
          lists: {
            type: 'array',
            items: {
              type: 'array',
              items: { type: 'string' },
              options: { omitEmpty: true },
            },
          },
        },
      ),
      { rows: [{}, { name: 'a' }], lists: [[], ['b']] },
      [
        { push: ['rows', {}] },
        { set: [['rows', 1, 'name'], undefined] },
        { push: ['lists', []] },
      ],
      ['/rows', '/rows/0', '/rows/1', '/lists', '/lists/0', '/lists/2'],
    ],
    [
      'a row its kind cannot read is vacant until a child or a readable source supplies a value',
      rowsOf(
        { type: 'object', ...name },
        {
          lists: {
            type: 'array',
            items: { type: 'array', items: { type: 'string' } },
          },
        },
      ),
      { rows: ['a', null], lists: ['a', null] },
      [
        { set: [['rows', 0, 'name'], 'b'] },
        { set: [['rows', 1], {}] },
        { set: [['rows', 1], 'c'] },
        { set: [['lists', 0], []] },
        { set: [['lists', 0], {}] },
        { set: ['lists', ['d', ['e']]] },
      ],
      ['/rows', '/rows/0', '/rows/1', '/lists', '/lists/0', '/lists/1'],
    ],
    [
      'an explicit omitEmpty leaves the position and trimming shortens the output only',
      rowsOf(
        { type: 'string', options: { omitEmpty: true } },
        {
          a: handler,
          box: {
            type: 'array',
            options: { omitTrailingEmpty: true },
            items: { type: 'object' },
          },
        },
      ),
      { rows: ['', 'x', undefined], box: [{}, {}] },
      [{ push: ['rows', ''] }, { set: [['rows', 1], ''] }, { push: ['box'] }],
      ['/rows', '/rows/0', '/box', '/box/0'],
    ],
    [
      'a formula reads the empty string and the vacancy apart',
      rowsOf(
        { type: 'string' },
        {
          first: {
            type: 'number',
            controls: {
              derived: "../rows/0 === undefined ? 1 : ../rows/0 === '' ? 2 : 3",
            },
          },
        },
      ),
      { rows: [undefined] },
      [
        { set: [['rows', 0], ''] },
        { set: [['rows', 0], 'x'] },
        { set: [['rows', 0], undefined] },
      ],
      ['/first', '/rows/0'],
    ],
    [
      'an inactive item leaves its position',
      {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          rows: {
            type: 'array',
            items: {
              type: 'object',
              ...name,
              controls: { active: '../../on === true' },
            },
          },
        },
      },
      { on: true, rows: [{ name: 'a' }, undefined] },
      [
        { set: ['on', false] },
        { push: ['rows'] },
        { set: ['on', true] },
        { push: ['rows'] },
      ],
      ['/rows/0', '/rows/1', '/rows/2', '/rows/3'],
    ],
  ])('%s', (_title, schema, initial, steps, watch) => {
    compareWithWaveForm(
      schema as Record<string, unknown>,
      initial,
      steps,
      watch,
    );
  });

  it('shows a handler and the output the same rows when the only child of a row loses its value', () => {
    const text = { type: 'string' };
    const root = nodeFromJSONSchema({
      jsonSchema: rowsOf(
        {
          type: 'object',
          properties: {
            size: { type: 'number', controls: { derived: '../../../source' } },
          },
        },
        {
          source: text,
          seen: text,
          copy: {
            ...text,
            controls: {
              derived: '../source',
              inject: (_: unknown, { rootValue }: { rootValue: any }) => ({
                '../seen': JSON.stringify(rootValue.rows),
              }),
            },
          },
        },
      ) as any,
      defaultValue: { source: '5', rows: [undefined, 'unreadable'] } as any,
    }) as any;
    for (const source of ['x', '6', 'y']) {
      root.find('/source').setValue(source);
      const { seen, rows } = root.outputValue;
      expect(seen, source).toBe(JSON.stringify(rows));
    }
  });

  it('keeps the array and the untouched rows by reference while another row is cleared', () => {
    const root = compareWithWaveForm(
      rowsOf({ type: 'object', ...name }),
      { rows: [{ name: 'a' }, undefined, { name: 'c' }] },
      [],
      ['/rows'],
    );
    const before = root.find('/rows')?.outputValue as unknown[];
    expect(root.find('/rows')?.outputValue).toBe(before);
    expect(root.find('/rows')?.source).toBe(root.find('/rows')?.source);
    root.find('/rows/2')?.setValue(undefined);
    const after = root.find('/rows')?.outputValue as unknown[];
    expect(after).toStrictEqual([{ name: 'a' }, undefined, undefined]);
    expect(after[0]).toBe(before[0]);
    expect(root.find('/rows/2')?.source).toBeUndefined();
    root.find('/rows/1')?.setValue(undefined);
    expect(root.find('/rows')?.outputValue).toBe(after);
  });
});
