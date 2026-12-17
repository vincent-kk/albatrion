import { expect, it } from 'vitest';

import { compareStrategyHistory } from './fixtures/strategy/compareStrategyHistory';
import type { StrategyHistory } from './fixtures/strategy/types';

it('compares direct live children after a closed field departs', () => {
  const form: StrategyHistory = {
    name: 'closed child is absent',
    schema: {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        p: { type: 'string', controls: { active: '../open' } },
      },
    },
    data: { open: true, p: 'v' },
    operations: [{ path: '/open', value: false }],
    boundaries: 2,
  };
  expect(compareStrategyHistory(form).differences).toStrictEqual([]);
});

it('compares ordered attachments of the same live field', () => {
  const noop = () => ({});
  const form: StrategyHistory = {
    name: 'two authored attachments',
    schema: {
      type: 'object',
      properties: { x: { type: 'string', controls: { injectTo: noop } } },
      allOf: [{ properties: { x: { controls: { injectTo: noop } } } }],
    },
    data: { x: 'a' },
    operations: [],
    boundaries: 1,
  };
  expect(compareStrategyHistory(form).differences).toStrictEqual([]);
});

it('carries the default mark with a moved item', () => {
  const form: StrategyHistory = {
    name: 'marked item moves',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          x: { type: 'string', default: 'd' },
        },
      },
    },
    data: [{}],
    operations: [{ kind: 'insert', path: '', index: 0, value: { x: 'v' } }],
    boundaries: 2,
  };
  expect(compareStrategyHistory(form).differences).toStrictEqual([]);
});
