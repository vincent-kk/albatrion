import { describe, expect, it } from 'vitest';

import {
  type SceneStep,
  compareWithWaveForm,
} from '../../../__tests__/fixtures/compareWithWaveForm';

const number = { type: 'number' };
/** A declaration of a field that states an `active`. */
const shownWhen = (active: string, declaration: object = {}) => ({
  ...declaration,
  controls: { active },
});
/** An object whose fragments contribute to its properties. */
const objectOf = (
  properties: Record<string, unknown>,
  ...allOf: Record<string, unknown>[]
) => ({ type: 'object', properties, allOf });

// filid:contract settle-active-conjunction
describe('every applied active of a field', () => {
  it.each<
    [string, Record<string, unknown>, unknown, SceneStep[], readonly string[]]
  >([
    [
      'holds for the field, a plain fragment and an applied fragment together',
      objectOf(
        {
          a: number,
          b: number,
          c: number,
          p: shownWhen('../a === 1', number),
        },
        { properties: { p: shownWhen('../b === 1') } },
        {
          controls: { active: './c === 1' },
          properties: { p: shownWhen('../b === 2') },
        },
      ),
      { a: 1, b: 0, c: 0, p: 9 },
      [
        { set: ['b', 1] },
        { set: ['c', 1] },
        { set: ['b', 2] },
        { set: ['c', 0] },
      ],
      ['/p'],
    ],
    [
      'decides a field that only fragments declare',
      objectOf(
        { a: number, b: number },
        { controls: { active: './a === 1' }, properties: { p: number } },
        {
          controls: { active: './b === 1' },
          properties: { p: shownWhen('../a === 0', number) },
        },
      ),
      { a: 1, b: 0, p: 3 },
      [{ set: ['b', 1] }, { set: ['a', 0] }, { set: ['b', 0] }],
      ['/p'],
    ],
    [
      'leaves the active of a fragment on the field itself to that fragment',
      objectOf({
        a: number,
        b: number,
        p: {
          ...number,
          controls: { active: '../a === 1' },
          allOf: [{ controls: { active: '../b === 1' }, default: 5 }],
        },
      }),
      { a: 0, b: 1 },
      [{ set: ['a', 1] }, { set: ['b', 0] }],
      ['/p'],
    ],
    [
      'reads each condition from its declaration below an object',
      objectOf(
        {
          a: number,
          b: number,
          p: {
            type: 'object',
            properties: { x: number },
            controls: { active: '../a === 1' },
          },
        },
        {
          properties: {
            p: {
              controls: { active: '../b === 1' },
              properties: { x: shownWhen('../../b === 1'), y: number },
            },
          },
        },
      ),
      { a: 1, b: 0, p: { x: 1, y: 2 } },
      [{ set: ['b', 1] }, { set: ['a', 0] }, { set: ['a', 1] }],
      ['/p', '/p/x', '/p/y'],
    ],
    [
      'decides array items',
      objectOf({
        a: number,
        b: number,
        rows: {
          type: 'array',
          items: shownWhen('../../a === 1', number),
          allOf: [{ items: shownWhen('../../b === 1') }],
        },
      }),
      { a: 1, b: 0, rows: [1, 2] },
      [
        { set: ['b', 1] },
        { push: ['rows', 3] },
        { set: ['a', 0] },
        { set: ['a', 1] },
      ],
      ['/rows', '/rows/0', '/rows/2'],
    ],
    [
      'fills a default of an applied fragment once the field shows',
      objectOf(
        { a: number, b: number, p: shownWhen('../a === 1', number) },
        {
          controls: { active: './b === 1' },
          properties: { p: { default: 8 } },
        },
      ),
      { a: 0, b: 1 },
      [{ set: ['a', 1] }, { set: ['b', 0] }],
      ['/p'],
    ],
  ])('%s', (_title, schema, initial, steps, watch) => {
    compareWithWaveForm(schema, initial, steps, watch);
  });

  it('shows a field with the flags its fragments gained while it was hidden', () => {
    const root = compareWithWaveForm(
      objectOf(
        { a: number, b: number, p: shownWhen('../a === 1', number) },
        {
          controls: { active: './b === 1' },
          required: ['p'],
          properties: { p: { controls: { readOnly: true } } },
        },
      ),
      { a: 0, b: 0 },
      [{ set: ['b', 1] }, { set: ['a', 1] }],
      ['/p'],
    );
    expect(root.find('/p')).toMatchObject({
      isRequired: true,
      isReadOnly: true,
    });
    root.find('/a')?.setValue(0);
    root.find('/b')?.setValue(0);
    root.find('/a')?.setValue(1);
    expect(root.find('/p')).toMatchObject({
      isRequired: false,
      isReadOnly: false,
    });
  });

  it('hides a discriminator field without making its branches decide its liveness', () => {
    const root = compareWithWaveForm(
      {
        type: 'object',
        controls: { discriminator: 'kind' },
        properties: {
          on: number,
          kind: shownWhen('../on === 1', { type: 'string' }),
        },
        oneOf: [
          { properties: { kind: { const: 'x' }, v: number } },
          { properties: { kind: { const: 'y' } } },
        ],
      },
      { on: 1, kind: 'x', v: 2 },
      [],
      ['/kind', '/v'],
    );
    root.find('/on')?.setValue(0);
    expect(root.find('/kind')).toBeNull();
    expect(root.find('/v')).toBeNull();
    root.find('/on')?.setValue(1);
    expect(root.find('/kind')?.value).toBe('x');
    expect(root.find('/v')?.value).toBe(2);
  });
});

describe('several handlers on one field', () => {
  it('runs only the one beside the reference', () => {
    const calls: string[] = [];
    const handler = (name: string) => ({
      inject: (value: unknown) => {
        calls.push(name + ' ' + String(value));
        return {};
      },
    });
    const root = compareWithWaveForm(
      {
        type: 'object',
        $defs: { target: { type: 'number', controls: handler('target') } },
        properties: {
          a: { $ref: '#/$defs/target', controls: handler('use') },
          b: { $ref: '#/$defs/target' },
        },
      },
      { a: 1, b: 2 },
      [],
      ['/a', '/b'],
    );
    calls.length = 0;
    root.find('/a')?.setValue(3);
    root.find('/b')?.setValue(4);
    expect(calls).toEqual(['use 3', 'target 4']);
  });
});
