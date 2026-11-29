import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';

it('resets only the addressed subtree as a load and lets outside reactions write normally', () => {
  const schema = {
    properties: {
      group: {
        properties: {
          source: {
            controls: {
              injectTo:
                'v => v === 1 ? ({ "../fixed": 8, "../list": [7,8], "../../audit": v }) : ({})',
            },
          },
          fixed: {},
          list: { items: {} },
          fromDefault: { default: 'filled' },
          calculated: { controls: { derived: '../source * 2' } },
        },
      },
      audit: {},
    },
  };
  const edited = play(
    schema,
    { group: { source: 1, fixed: 3, list: [1], calculated: 9 }, audit: 0 },
    { path: '/group', value: { source: 2, fixed: 6, list: [9] } },
    { path: '/audit', value: 9 },
  );
  const reset = step(schema, edited.state, { kind: 'reset', path: '/group' });
  expect(reset.readings.get('')?.output).toEqual({
    group: {
      source: 1,
      fixed: 3,
      list: [1],
      fromDefault: 'filled',
      calculated: 9,
    },
    audit: 1,
  });
});

it('keeps snapshot entries with moved items and leaves whole-write growth empty', () => {
  const schema = {
    properties: { list: { items: { type: 'string' } }, other: {} },
  };
  const changed = play(
    schema,
    { list: ['a', 'b'], other: 'initial' },
    { kind: 'remove', path: '/list', index: 0 },
    { kind: 'push', path: '/list', value: 'c' },
    { path: '/list', value: ['x', 'y', 'z'] },
    { path: '/other', value: 'edited' },
  );
  expect(changed.state.loadSnapshot).toEqual({
    list: ['b', 'c', undefined],
    other: 'initial',
  });
  const item = step(schema, changed.state, { kind: 'reset', path: '/list/1' });
  expect(item.readings.get('/list')?.output).toEqual(['x', 'c', 'z']);
  const subtree = step(schema, item.state, { kind: 'reset', path: '/list' });
  expect(subtree.readings.get('')?.output).toEqual({
    list: ['b', 'c', null],
    other: 'edited',
  });
  const form = step(schema, subtree.state, { kind: 'reset', path: '' });
  expect(form.readings.get('')?.output).toEqual({
    list: ['b', 'c', null],
    other: 'initial',
  });
});
