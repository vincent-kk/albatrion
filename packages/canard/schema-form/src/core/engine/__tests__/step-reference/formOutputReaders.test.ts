import { expect, it } from 'vitest';

import { play } from './play';

it('reads an output-trimmed position as absent in both gates and formulas', () => {
  const result = play(
    {
      type: 'object',
      properties: {
        list: {
          type: 'array',
          items: {
            type: 'string',
            nullable: true,
            options: { omitEmpty: false },
          },
          options: { omitTrailingEmpty: true },
        },
        gate: { type: 'string', controls: { active: '../list/1 === null' } },
        formula: {
          type: 'string',
          controls: {
            derived: '../list/1 === undefined ? "absent" : "present"',
          },
        },
      },
    },
    { list: ['first', null], gate: 'present' },
  );
  expect(result.readings.get('/list/1')?.output).toBeUndefined();
  expect(result.readings.get('')?.output).toEqual({
    list: ['first'],
    formula: 'absent',
  });
});

it('reads the same empty object position in a gate, formula and handler', () => {
  const result = play(
    {
      type: 'object',
      properties: {
        list: {
          type: 'array',
          items: {
            type: 'object',
            properties: { name: { type: 'string' } },
            controls: { injectTo: () => undefined },
          },
        },
        gate: {
          type: 'string',
          controls: { active: '../list/0 === undefined' },
        },
        formula: {
          type: 'string',
          controls: {
            derived: '../list/0 === undefined ? "absent" : "present"',
          },
        },
      },
    },
    { list: [{}], gate: 'absent' },
  );
  expect(result.readings.get('')?.output).toEqual({
    list: [{}],
    formula: 'present',
  });
  expect(result.calls.map(({ path, value }) => ({ path, value }))).toEqual([
    { path: '/list/0', value: {} },
  ]);
});

it('composes empty containers without erasing the source presence of a supplied object', () => {
  const result = play(
    {
      type: 'object',
      properties: {
        absent: { type: 'object' },
        supplied: { type: 'object' },
        shown: { type: 'object', options: { omitEmpty: false } },
        nil: { type: 'object', nullable: true },
        leaves: { type: 'array', items: { type: 'string' } },
        objects: { type: 'array', items: { type: 'object' } },
        arrays: {
          type: 'array',
          items: { type: 'array', items: { type: 'string' } },
        },
      },
    },
    {
      supplied: {},
      nil: null,
      leaves: [undefined],
      objects: [undefined],
      arrays: [undefined],
    },
  );
  expect(result.readings.get('/absent')).toMatchObject({
    output: undefined,
    value: {},
    keptSource: undefined,
  });
  expect(result.readings.get('/supplied')).toMatchObject({
    output: undefined,
    value: {},
    keptSource: {},
  });
  expect(result.readings.get('')?.output).toEqual({
    shown: {},
    nil: null,
    leaves: [null],
    objects: [{}],
    arrays: [[]],
  });
  expect(play({ type: 'object' }, undefined).readings.get('')?.output).toEqual(
    {},
  );
  expect(
    play({ type: 'array', items: { type: 'string' } }, undefined).readings.get(
      '',
    )?.output,
  ).toEqual([]);
});
