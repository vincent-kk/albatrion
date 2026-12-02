import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { step } from './step';

it('moves derived keys and default marks with the surviving item through both edits', () => {
  const schema = {
    type: 'array',
    items: {
      properties: {
        x: { type: JSON_VALUE_TYPES },
        d: { type: JSON_VALUE_TYPES, controls: { derived: '../x * 2' } },
        label: { type: JSON_VALUE_TYPES, default: 'default' },
      },
    },
  };
  const edited = play(
    schema,
    [{ x: 1 }, { x: 2 }],
    { path: '/1/d', value: 99 },
    { path: '/1/label', value: undefined },
  );
  const formula = edited.state.sources.children.get('1')?.children.get('d');
  const label = edited.state.sources.children.get('1')?.children.get('label');
  if (!formula || !label) throw new Error('expected item slots');
  const removed = step(schema, edited.state, {
    kind: 'remove',
    path: '',
    index: 0,
  });
  const inserted = step(schema, removed.state, {
    kind: 'insert',
    path: '',
    index: 0,
    value: { x: 5 },
  });
  for (const [path, state] of [
    ['/0', removed],
    ['/1', inserted],
  ] as const) {
    expect(state.readings.get(path)?.output).toEqual({ x: 2, d: 99 });
    expect(state.state.memory.keys.get(formula.id)?.inputs).toEqual([2]);
    expect(state.state.memory.marks.has(label.id)).toBe(true);
  }
  const reset = step(schema, inserted.state, { kind: 'reset', path: '/0' });
  expect(reset.readings.get('/0')?.output).toEqual({
    x: 5,
    d: 10,
    label: 'default',
  });
});
