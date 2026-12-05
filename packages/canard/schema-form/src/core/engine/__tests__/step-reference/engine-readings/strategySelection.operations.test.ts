import { expect, it } from 'vitest';

import { createStrategyCallLog } from './fixtures/strategy/createStrategyCallLog';
import { createStrategyJudge } from './fixtures/strategy/createStrategyJudge';
import { replayReferenceStrategy } from './fixtures/strategy/replayReferenceStrategy';
import { strategyPropertyOverlay } from './fixtures/strategy/strategyPropertyOverlay';
import { branch, flag, terminal } from './fixtures/strategy/strategySchemas';
import { strategySwitchSchema } from './fixtures/strategy/strategySwitchSchema';
import type { StrategyHistory } from './fixtures/strategy/types';

/** Strict comparison for this set of histories. */
const expectStrategyHistory = createStrategyJudge('operations', 13);

it('observes each strategy and payload inside an outer batch', () => {
  expectStrategyHistory({
    name: 'close replace open in a batch',
    schema: strategySwitchSchema(branch, { sibling: { type: 'string' } }),
    data: { close: false, p: { x: 2 }, sibling: 'draft' },
    operations: [
      {
        kind: 'batch',
        writes: [
          { path: '/close', value: true },
          { path: '/p', value: { x: '3' } },
          { path: '/close', value: false },
        ],
      },
    ],
    boundaries: 5,
  });
});

it('folds unchanged opaque payload endpoints without delivering intermediate changes', () => {
  const log = createStrategyCallLog();
  expectStrategyHistory({
    name: 'opaque batch control',
    schema: {
      type: 'object',
      properties: {
        p: {
          ...terminal,
          controls: {
            injectTo: log.capture(() => ({})),
            resetInteraction: '../flag',
          },
        },
        flag: { ...flag, controls: { injectTo: log.capture(() => ({})) } },
      },
    },
    data: { p: { x: '2' }, flag: false },
    operations: [
      {
        kind: 'batch',
        writes: [
          { path: '/p', value: { x: '3' } },
          { path: '/flag', value: true },
          { path: '', value: { p: { x: '2' }, flag: false } },
        ],
      },
    ],
    boundaries: 5,
    takeCalls: log.take,
  });
});

it.each([false, true])(
  'composes a descendant written by the closing handler layer (child first: %s)',
  (childFirst) => {
    const log = createStrategyCallLog();
    expectStrategyHistory({
      name: 'handler layer writes close and child, child first ' + childFirst,
      schema: strategySwitchSchema(branch, {
        start: {
          type: 'boolean',
          controls: {
            injectTo: log.capture((value) => {
              if (value !== true) return {};
              return childFirst
                ? { '/p/x': 5, '/close': true }
                : { '/close': true, '/p/x': 5 };
            }),
          },
        },
      }),
      data: { close: false, start: false, p: { x: 2 } },
      operations: [
        { path: '/start', value: true },
        { path: '/close', value: false },
      ],
      boundaries: 3,
      takeCalls: log.take,
    });
  },
);

it('keeps surviving children when reaction layers close and reopen in one operation', () => {
  const log = createStrategyCallLog();
  expectStrategyHistory({
    name: 'provisional close and reopen',
    schema: strategySwitchSchema(
      {
        ...branch,
        properties: {
          ...branch.properties,
          hidden: { type: 'number', controls: { active: '/show' } },
        },
      },
      {
        show: flag,
        start: {
          ...flag,
          controls: {
            injectTo: log.capture((value) =>
              value === true ? { '/close': true } : {},
            ),
          },
        },
        relay: {
          ...flag,
          controls: {
            derived: '../close',
            injectTo: log.capture((value) =>
              value === true ? { '/close': false } : {},
            ),
          },
        },
      },
    ),
    data: { close: false, start: false, show: true, p: { x: 2, hidden: 7 } },
    operations: [
      { path: '/show', value: false },
      { path: '/start', value: true },
    ],
    boundaries: 3,
    takeCalls: log.take,
  });
});

it('refuses an entire handler return that names an opaque descendant', () => {
  const log = createStrategyCallLog();
  expectStrategyHistory({
    name: 'opaque target and reset barrier',
    schema: strategySwitchSchema(branch, {
      other: { type: 'number' },
      trigger: {
        type: 'number',
        controls: {
          injectTo: log.capture((value) =>
            value === 1 ? { '/p/x': 8, '/other': 5 } : {},
          ),
        },
      },
    }),
    data: { close: true, other: 2, trigger: 0, p: { x: 3 } },
    operations: [
      { path: '/p', value: { x: 7 } },
      { path: '/trigger', value: 1 },
      { path: '/p', value: { x: '6' } },
      { kind: 'reset', path: '/p/x' },
      { kind: 'reset', path: '/p' },
      { kind: 'form-reset', value: { close: false, p: { x: '4' } } },
    ],
    boundaries: 7,
    takeCalls: log.take,
  });
});

it('rebinds the moving row’s selector before deciding its property lifetime', () => {
  expectStrategyHistory({
    name: 'strategy on an aligned row',
    schema: { type: 'array', items: strategySwitchSchema(branch) },
    data: [
      { close: false, p: { x: 2 } },
      { close: true, p: { x: '3' } },
    ],
    operations: [
      {
        kind: 'insert',
        path: '',
        index: 0,
        value: { close: false, p: { x: 4 } },
      },
      { path: '/1/close', value: true },
      { path: '/2/close', value: false },
    ],
    boundaries: 4,
  });
});

it('opens an array item on its moving path', () => {
  expectStrategyHistory({
    name: 'strategy on list item',
    schema: {
      type: 'object',
      properties: {
        close: flag,
        items: {
          type: 'array',
          items: branch,
          allOf: [{ controls: { active: '/close' }, items: terminal }],
        },
      },
    },
    data: { close: false, items: [{ x: 2 }, { x: 3 }] },
    operations: [
      { path: '/close', value: true },
      { kind: 'insert', path: '/items', index: 0, value: { x: '4' } },
      { path: '/close', value: false },
    ],
    boundaries: 4,
  });
});

it('classifies an indirect selector that reads under its own opaque boundary', () => {
  expectStrategyHistory({
    name: 'opaque descendant feedback',
    schema: {
      type: 'object',
      properties: { p: branch, enabled: flag },
      allOf: [
        strategyPropertyOverlay(
          './enabled && typeof ./p/x === "number"',
          terminal,
        ),
      ],
    },
    data: { enabled: false, p: { x: '2' } },
    operations: [{ path: '/enabled', value: true }],
    boundaries: 2,
  });
});

it('recreates the virtual group only in the open committed shape', () => {
  expectStrategyHistory({
    name: 'opaque virtual tuple',
    schema: strategySwitchSchema({
      type: 'object',
      properties: { left: { type: 'number' }, right: { type: 'number' } },
      options: { virtual: { pair: { fields: ['left', 'right'] } } },
    }),
    data: { close: false, p: { left: 1, right: 2 } },
    operations: [
      { path: '/close', value: true },
      { path: '/p', value: { left: '3', right: '4' } },
      { path: '/close', value: false },
    ],
    boundaries: 4,
  });
});

it('keeps original alignment through a whole-value terminal array verb', () => {
  expectStrategyHistory({
    name: 'terminal array verb alignment',
    schema: strategySwitchSchema({ type: 'array', items: { type: 'number' } }),
    data: { close: true, p: [1, 2] },
    operations: [
      { kind: 'insert', path: '/p', index: 0, value: '4' },
      { kind: 'remove', path: '/p', index: 1 },
      { kind: 'reset', path: '/p' },
      { path: '/close', value: false },
    ],
    boundaries: 5,
  });
});

it('observes a never-held terminal-declaring tuple item before admission', () => {
  const form: StrategyHistory = {
    name: 'inactive terminal-declaring tuple insert',
    schema: {
      type: 'object',
      properties: {
        open: flag,
        list: {
          type: 'array',
          prefixItems: [
            {
              type: 'object',
              properties: { v: { type: 'string' } },
              options: { terminal: true },
              controls: { active: '../../open' },
            },
          ],
        },
      },
    },
    data: { open: true, list: [{ v: 'kept' }, 'tail'] },
    operations: [
      { path: '/open', value: false },
      { kind: 'insert', path: '/list', index: 0, value: { v: 'new' } },
      { path: '/open', value: true },
    ],
    boundaries: 4,
  };
  expectStrategyHistory(form);
  const [, , { final }] = replayReferenceStrategy(form);
  expect(final.readings.get('/list/0')).toMatchObject({
    isLive: false,
    keptStrategy: 'terminal',
    keptSource: { v: 'new' },
  });
});

it('keeps a compound merge at an inactive alternative after a scalar departure', () => {
  expectStrategyHistory({
    name: 'inactive merge after scalar departure',
    schema: {
      type: 'object',
      properties: { mode: { type: 'string' } },
      allOf: [
        {
          properties: {
            item: {
              type: 'object',
              controls: { active: '../mode === "object"' },
              properties: { leaf: { type: 'string' } },
            },
          },
        },
        {
          properties: {
            item: {
              type: 'string',
              controls: { active: '../mode === "string"' },
            },
          },
        },
      ],
    },
    data: { mode: 'string', item: 'old' },
    operations: [
      { path: '/mode', value: 'off' },
      { path: '', value: { item: { leaf: 'new' } }, merge: true },
      { path: '/mode', value: 'object' },
    ],
    boundaries: 4,
  });
});
