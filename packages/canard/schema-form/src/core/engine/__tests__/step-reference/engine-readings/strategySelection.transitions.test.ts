import { it } from 'vitest';

import { createStrategyJudge } from './fixtures/strategy/createStrategyJudge';
import { strategyPropertyOverlay } from './fixtures/strategy/strategyPropertyOverlay';
import { branch, flag, terminal } from './fixtures/strategy/strategySchemas';
import { strategySwitchSchema } from './fixtures/strategy/strategySwitchSchema';
import type { StrategyHistory } from './fixtures/strategy/types';

/** Strict comparison for this set of histories. */
const expectStrategyHistory = createStrategyJudge('transitions', 27);

it('consumes hidden child sources while retaining accepted readings and extras', () => {
  expectStrategyHistory({
    name: 'close consumes hidden ownership',
    schema: strategySwitchSchema(
      {
        type: 'object',
        properties: {
          converted: { type: 'number' },
          rejected: { type: 'number' },
          hidden: {
            type: 'number',
            controls: { active: '/show', inactiveValue: 6 },
          },
          inner: terminal,
        },
      },
      { show: flag },
    ),
    data: {
      close: false,
      show: true,
      p: {
        converted: '2',
        rejected: 'bad',
        hidden: 7,
        extra: 9,
        inner: { x: 'z' },
      },
    },
    operations: [
      { path: '/show', value: false },
      { path: '/close', value: true },
      { path: '/close', value: false },
      { path: '/show', value: true },
    ],
    boundaries: 5,
  });
});

it('installs effective whole replacements without composing their new interior', () => {
  expectStrategyHistory({
    name: 'whole replacement during close',
    schema: strategySwitchSchema(branch),
    data: { close: false, p: { x: 2, extra: 8 } },
    operations: [
      { path: '', value: { close: true, p: { x: '3' } } },
      { path: '/p', value: { extra: 9 } },
      { path: '/close', value: false },
    ],
    boundaries: 4,
  });
});

it.each([undefined, 7])(
  'protects accepted entry data and permits an appearance default of %s',
  (defaultValue) => {
    expectStrategyHistory({
      name: 'entry protection with default ' + defaultValue,
      schema: strategySwitchSchema({
        type: 'object',
        properties: {
          x: { type: 'number', default: defaultValue },
          converted: { type: 'number', default: 8 },
          zero: { type: 'number', default: 1 },
          text: { type: 'string', default: 'filled' },
        },
      }),
      data: { close: true, p: { x: 'bad', converted: '2', zero: 0, text: '' } },
      operations: [
        { path: '/close', value: false },
        { path: '/close', value: true },
        { path: '/close', value: false },
        { kind: 'reset', path: '/p' },
      ],
      boundaries: 5,
    });
  },
);

it.each([undefined, 7])(
  'opens a cleared live host with only its child default %s',
  (defaultValue) => {
    expectStrategyHistory({
      name: 'opening host default with child ' + defaultValue,
      schema: strategySwitchSchema({
        type: 'object',
        default: { x: 1 },
        controls: { injectTo: () => ({}), resetInteraction: true },
        properties: { x: { type: 'number', default: defaultValue } },
      }),
      data: { close: true, p: { x: 2 } },
      operations: [
        { path: '/p', value: undefined },
        { path: '/close', value: false },
      ],
      boundaries: 3,
    });
  },
);

it.each([null, new Date(0), 'word'])(
  'keeps the accepted atomic input %s whole across both strategies',
  (value) => {
    expectStrategyHistory({
      name:
        'accepted atomic ' + (value instanceof Date ? 'Date' : String(value)),
      schema: strategySwitchSchema({
        ...branch,
        type: ['object', 'string', 'null'],
      }),
      data: { close: true, p: value },
      operations: [
        { path: '/close', value: false },
        { path: '/close', value: true },
      ],
      boundaries: 3,
    });
  },
);

it('keeps the stored spelling when a converted scalar opens', () => {
  expectStrategyHistory({
    name: 'opening converted host',
    schema: strategySwitchSchema(
      {
        ...branch,
        type: ['object', 'number', 'string'],
        allOf: [{ controls: { active: '../narrow' }, type: 'number' }],
      },
      { narrow: flag },
    ),
    data: { close: true, narrow: true, p: '1.0' },
    operations: [
      { path: '/p', value: 1 },
      { path: '/p', value: '1.0' },
      { path: '/close', value: false },
      { path: '/narrow', value: false },
    ],
    boundaries: 5,
  });
});

it('judges rejection again when a branch composition becomes its source', () => {
  expectStrategyHistory({
    name: 'rejected host closes then opens',
    schema: strategySwitchSchema(branch),
    data: { close: false, p: { x: 1 } },
    operations: [
      { path: '/p', value: 9 },
      { path: '/close', value: true },
      { path: '/p', value: 9 },
      { path: '/close', value: false },
    ],
    boundaries: 5,
  });
});

it('preserves local empty object text through the terminal payload', () => {
  expectStrategyHistory({
    name: 'root closes over omitted text',
    schema: {
      type: 'object',
      properties: { text: { type: 'string', default: 'filled' } },
      allOf: [{ controls: { active: '@.close' }, options: { terminal: true } }],
    },
    context: { close: false },
    data: { text: '' },
    operations: [
      { kind: 'context', value: { close: true } },
      { kind: 'context', value: { close: false } },
    ],
    boundaries: 3,
  });
});

it('carries an omitted empty string before inserting any list placeholder', () => {
  expectStrategyHistory({
    name: 'list closes over omitted text',
    schema: strategySwitchSchema({ type: 'array', items: { type: 'string' } }),
    data: { close: false, p: ['', 'a'] },
    operations: [
      { path: '/close', value: true },
      { path: '/close', value: false },
    ],
    boundaries: 3,
  });
});

it.each([false, true])(
  'reopens a null placeholder with nullable set to %s',
  (nullable) => {
    expectStrategyHistory({
      name: 'terminal array placeholder nullable ' + nullable,
      schema: strategySwitchSchema({
        type: 'array',
        items: { type: 'number', nullable, default: 7 },
        options: { omitTrailingEmpty: true },
      }),
      data: { close: false, p: [1, 2, 3] },
      operations: [
        { path: '/p', value: [1, 'bad', 3] },
        { path: '/close', value: true },
        { path: '/close', value: false },
        { path: '/close', value: true },
        { path: '/p', value: [1, null, 3] },
        { path: '/close', value: false },
      ],
      boundaries: 7,
    });
  },
);

it('fills the fixed extent of a tuple at closure', () => {
  expectStrategyHistory({
    name: 'closing tuple with an unread position',
    schema: strategySwitchSchema({
      type: 'array',
      prefixItems: [{ type: 'number' }, { type: 'number' }],
    }),
    data: { close: false, p: [] },
    operations: [
      { path: '/p/1', value: 3 },
      { path: '/close', value: true },
      { path: '/close', value: false },
    ],
    boundaries: 4,
  });
});

it.each([false, true])(
  'remembers the retained strategy when opening is %s',
  (opening) => {
    expectStrategyHistory({
      name: 'revived host opens ' + opening,
      schema: {
        type: 'object',
        properties: {
          show: flag,
          q: {
            type: 'object',
            controls: { active: '../show' },
            properties: { p: { ...branch, default: { x: 1 } } },
            allOf: [strategyPropertyOverlay('@.close', terminal)],
          },
        },
      },
      context: { close: opening },
      data: { show: true, q: { p: { x: 2 } } },
      operations: [
        ...(opening ? [{ path: '/q/p', value: 9 }] : []),
        { path: '/show', value: false },
        { kind: 'context', value: { close: !opening } },
        { path: '/show', value: true },
      ],
      boundaries: opening ? 5 : 4,
    });
  },
);

it('replaces the node type before considering the selected strategy', () => {
  expectStrategyHistory({
    name: 'object branch to terminal array replacement',
    schema: {
      type: 'object',
      properties: { close: flag },
      allOf: [
        strategyPropertyOverlay('!./close', {
          type: 'object',
          properties: { '0': { type: 'number' } },
        }),
        strategyPropertyOverlay('./close', {
          type: 'array',
          options: { terminal: true },
          items: { type: 'number' },
        }),
      ],
    },
    data: { close: false, p: { '0': 2 } },
    operations: [
      { path: '/close', value: true },
      { path: '/close', value: false },
      { path: '', value: { close: true, p: [4] } },
      { path: '/close', value: false },
    ],
    boundaries: 5,
  });
});

it('introduces child formulas and attachments only when their branch opens', () => {
  expectStrategyHistory({
    name: 'opaque children acquire formula and handler on entry',
    schema: strategySwitchSchema(
      {
        type: 'object',
        properties: {
          x: {
            type: 'number',
            default: 7,
            controls: {
              derived: '/seed',
              injectTo: (value: unknown) => ({ '/seen': value }),
            },
          },
          later: { type: 'number', controls: { derived: '/seed' } },
        },
      },
      { seed: { type: 'number' }, seen: { type: 'number' } },
    ),
    data: { close: true, seed: 1, p: { x: 'bad', later: '2' } },
    operations: [
      { path: '/seed', value: 3 },
      { path: '/close', value: false },
      { path: '/seed', value: 4 },
      { path: '/close', value: true },
    ],
    boundaries: 5,
  });
});

it('fills a rejected source on entry after declining to refill the live narrowed field', () => {
  expectStrategyHistory({
    name: 'narrowing and reappearance default opportunity',
    schema: strategySwitchSchema(
      {
        type: 'object',
        properties: {
          x: {
            type: ['string', 'number'],
            default: 7,
            allOf: [{ controls: { active: '/narrow' }, type: 'number' }],
          },
        },
      },
      { narrow: flag },
    ),
    data: { close: false, narrow: false, p: { x: 'bad' } },
    operations: [
      { path: '/narrow', value: true },
      { path: '/narrow', value: false },
      { path: '/close', value: true },
      { path: '/narrow', value: true },
      { path: '/close', value: false },
    ],
    boundaries: 6,
  });
});

it('keeps a rejected whole replacement supplied at the closing boundary', () => {
  expectStrategyHistory({
    name: 'rejected whole payload supplied at closure',
    schema: strategySwitchSchema(branch),
    data: { close: false, p: { x: 1 } },
    operations: [
      { path: '', value: { close: true, p: 9 } },
      { path: '/close', value: false },
    ],
    boundaries: 3,
  });
});

it('distinguishes a terminal first load from closing an initialized branch', () => {
  expectStrategyHistory({
    name: 'opaque first load and initialized closure',
    schema: strategySwitchSchema({
      type: 'object',
      properties: { x: { type: 'number', default: 8 } },
    }),
    data: { close: true },
    operations: [
      { kind: 'form-reset', value: { close: false } },
      { path: '/close', value: true },
    ],
    boundaries: 3,
  });
});

/** The same property can close under an arm and subsequently lose its admission. */
const gatedBranch = {
  type: 'object',
  controls: { active: '/show' },
  properties: { x: { type: 'number' }, list: { type: 'array' } },
} satisfies StrategyHistory['schema'];

/** This arm reuses the same owner while closing its child layout. */
const gatedTerminal = {
  ...gatedBranch,
  options: { terminal: true },
} satisfies StrategyHistory['schema'];

/** The two arms use the same discriminator values for all three authored forms. */
const ownershipArms = {
  oneOf: {
    controls: { discriminator: 'kind' },
    oneOf: [
      { properties: { kind: { const: 'a' }, p: gatedTerminal } },
      { properties: { kind: { const: 'b' }, p: gatedBranch } },
    ],
  },
  conditional: {
    if: { properties: { kind: { const: 'a' } }, required: ['kind'] },
    then: { properties: { p: gatedTerminal } },
    else: { properties: { p: gatedBranch } },
  },
  anyOf: {
    anyOf: [
      strategyPropertyOverlay('./kind === "a"', gatedTerminal),
      strategyPropertyOverlay('./kind === "b"', gatedBranch),
    ],
  },
} satisfies Record<string, StrategyHistory['schema']>;

it.each(Object.entries(ownershipArms))(
  'retains a hidden terminal owner through %s, a merge, and branch readmission',
  (form, arms) => {
    expectStrategyHistory({
      name: 'kept terminal merges under ' + form,
      schema: {
        type: 'object',
        properties: { kind: { type: 'string' }, show: flag },
        ...arms,
      },
      data: { kind: 'b', show: true, p: { x: 1, list: [] } },
      operations: [
        { path: '/kind', value: 'a' },
        { path: '/show', value: false },
        { path: '', value: { p: { x: 9 } }, merge: true },
        { path: '/kind', value: 'b' },
        { path: '/show', value: true },
      ],
      boundaries: 6,
    });
  },
);

it('keeps a closed array item whole while its shape is inactive', () => {
  expectStrategyHistory({
    name: 'kept terminal array item switches while hidden',
    schema: {
      type: 'object',
      properties: {
        kind: { type: 'string' },
        show: flag,
        list: {
          type: 'array',
          items: {
            ...gatedBranch,
            allOf: [
              {
                controls: { active: '/kind === "a"' },
                options: { terminal: true },
              },
            ],
          },
        },
      },
    },
    data: { kind: 'b', show: true, list: [{ x: 1, list: [] }] },
    operations: [
      { path: '/kind', value: 'a' },
      { path: '/show', value: false },
      { path: '', value: { list: [{ x: 9 }] }, merge: true },
      { path: '/kind', value: 'b' },
      { path: '/show', value: true },
    ],
    boundaries: 6,
  });
});
