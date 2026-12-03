import { expect, it } from 'vitest';

import { compareStrategyHistory } from './fixtures/strategy/compareStrategyHistory';
import type { StrategyHistory } from './fixtures/strategy/types';

it('publishes a title change without changing accepted types', () => {
  const form: StrategyHistory = {
    name: 'title overlay',
    schema: {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        x: { type: 'string', title: 'first' },
      },
      allOf: [
        {
          controls: { active: './open' },
          properties: { x: { title: 'second' } },
        },
      ],
    },
    data: { open: false, x: 'a' },
    operations: [{ path: '/open', value: true }],
    boundaries: 2,
  };
  const result = compareStrategyHistory(form);
  expect(
    result.differences.filter(({ channel }) => channel === 'schemaEvents'),
  ).toStrictEqual([]);
});

it('publishes a departure once and stays silent on an unchanged child list', () => {
  const form: StrategyHistory = {
    name: 'idempotent close',
    schema: {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        p: { type: 'string', controls: { active: '../open' } },
      },
    },
    data: { open: true, p: 'v' },
    operations: [
      { path: '/open', value: false },
      { path: '/open', value: false },
    ],
    boundaries: 3,
  };
  const result = compareStrategyHistory(form);
  expect(
    result.differences.filter(({ channel }) => channel === 'childrenEvents'),
  ).toStrictEqual([]);
});
