import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type {
  Result,
  Schema,
  Value,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { callerWrite } from '../../utils/writes/callerWrite';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

/** A hidden list whose positions select a string fold or a number fold by `numeric`. */
const hiddenFolds = {
  type: 'object',
  properties: {
    open: { type: 'boolean' },
    numeric: { type: 'boolean' },
    list: {
      type: 'array',
      controls: { active: '../open' },
      allOf: [
        { controls: { active: '!../numeric' }, items: { type: 'string' } },
        { controls: { active: '../numeric' }, items: { type: 'number' } },
      ],
    },
  },
};

/**
 * One caller step: a write to a top-level field, a write to a position of `list`,
 * an insertion into `list`, or a subtree reset at the given segments.
 */
type Edit =
  | readonly ['open' | 'numeric' | 'a' | 'b' | 'trigger', boolean]
  | readonly ['root', Value]
  | readonly ['item', number, Value]
  | readonly ['insert', number, Value]
  | readonly ['reset', readonly (string | number)[]];

/**
 * Load the same value into the engine and the reference, then compare every step.
 * @param value - Loaded form value
 * @param edits - Caller steps in order
 * @param schema - Form with the desired authoring order
 */
const compareHistory = (
  value: Value,
  edits: readonly Edit[],
  schema: Schema = hiddenFolds,
) => {
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let reference: Result = step(schema, undefined, { kind: 'load', value });
  compareSettlementReading(
    state,
    settle(state, {
      kind: 'load',
      scope: 'mount',
      value,
      option: WriteOption.None,
    }),
    reference,
  );
  for (const edit of edits) {
    if (edit[0] === 'insert') {
      const [, index, inserted] = edit;
      reference = step(schema, reference.state, {
        kind: 'insert',
        path: '/list',
        index,
        value: inserted,
      });
      compareSettlementReading(
        state,
        settle(state, {
          kind: 'array',
          target: { path: ['list'] },
          operation: { kind: 'insert', index, value: inserted },
          option: WriteOption.None,
        }),
        reference,
      );
      continue;
    }
    if (edit[0] === 'reset') {
      const [, path] = edit;
      reference = step(schema, reference.state, {
        kind: 'reset',
        path: path.map((segment) => '/' + segment).join(''),
      });
      compareSettlementReading(
        state,
        settle(state, {
          kind: 'reset',
          target: { path },
          option: WriteOption.None,
        }),
        reference,
      );
      continue;
    }
    const path: readonly (string | number)[] =
      edit[0] === 'item' ? ['list', edit[1]] : edit[0] === 'root' ? [] : [edit[0]];
    const written = edit[0] === 'item' ? edit[2] : edit[1];
    reference = step(schema, reference.state, {
      path: path.map((segment) => '/' + segment).join(''),
      value: written,
    });
    compareSettlementReading(
      state,
      settle(state, {
        kind: 'write',
        write: callerWrite({ path }, written, WriteOption.None),
      }),
      reference,
    );
  }
};

it('enters a fold without a retained source empty and resumes the other fold on switch-back', () =>
  compareHistory({ open: true, numeric: false, list: ['A'] }, [
    ['open', false],
    ['numeric', true],
    ['open', true],
    ['numeric', false],
  ]));

it('gives the fold that enters a hidden position the value inserted there', () =>
  compareHistory({ open: true, numeric: true, list: [5, 7] }, [
    ['open', false],
    ['open', true],
    ['insert', 0, 20],
    ['numeric', false],
    ['numeric', true],
  ]));

it.each(['string', 'number'])(
  'keeps the last selected fold when the list exits with the %s fragment authored first',
  (first) => {
    const list = hiddenFolds.properties.list;
    compareHistory(
      { open: true, numeric: false, list: ['A'] },
      [
        ['numeric', true],
        ['open', false],
        ['open', true],
        ['numeric', false],
      ],
      {
        ...hiddenFolds,
        properties: {
          ...hiddenFolds.properties,
          list: {
            ...list,
            allOf: first === 'string' ? list.allOf : [...list.allOf].reverse(),
          },
        },
      },
    );
  },
);

it('binds a simultaneous whole write to the entering fold and preserves the departing source', () =>
  compareHistory(
    { a: false, b: true, list: [7] },
    [
      ['root', { a: true, b: false, list: ['first'] }],
      ['a', false],
      ['b', true],
    ],
    {
      type: 'object',
      properties: {
        a: { type: 'boolean' },
        b: { type: 'boolean' },
        list: {
          type: 'array',
          allOf: [
            { controls: { active: '../a' }, items: { type: 'string' } },
            { controls: { active: '../b' }, items: { type: 'number' } },
          ],
        },
      },
    },
  ));

it.each([false, true])(
  'keeps defaults out of an installed position when its fold enters (nullable=%s)',
  (nullable) => {
    const list = hiddenFolds.properties.list;
    compareHistory(
      {
        open: true,
        numeric: true,
        list: nullable ? [undefined, undefined, 12] : [12],
      },
      [
        ...(nullable ? [] : [['numeric', false] as const]),
        ['open', false],
        ['open', true],
        ['numeric', nullable ? false : true],
        ...(nullable ? [['numeric', true] as const] : []),
      ],
      {
        ...hiddenFolds,
        properties: {
          ...hiddenFolds.properties,
          list: {
            ...list,
            controls: { ...list.controls, unsetOnInactive: true },
            allOf: [
              {
                controls: { active: '../numeric' },
                items: {
                  type: nullable ? ['number', 'null'] : 'number',
                  controls: { unsetOnInactive: false },
                },
              },
              {
                controls: { active: '!../numeric' },
                items: {
                  type: nullable ? ['string', 'null'] : 'string',
                  default: 'held',
                  controls: { unsetOnInactive: false },
                },
              },
            ],
          },
        },
      },
    );
  },
);

it('keeps a rejected handler return from supplying an entering fold', () =>
  compareHistory(
    { open: true, numeric: false, trigger: false, list: ['A'] },
    [['trigger', true]],
    {
      ...hiddenFolds,
      properties: {
        ...hiddenFolds.properties,
        trigger: {
          type: 'boolean',
          controls: {
            injectTo: (value: unknown) =>
              value ? { '/list/0': 'rejected', '/absent': true } : undefined,
          },
        },
      },
      allOf: [
        {
          properties: {
            trigger: {
              controls: {
                injectTo: (value: unknown) =>
                  value ? { '/numeric': true } : undefined,
              },
            },
          },
        },
      ],
    },
  ));

it('compares a retained fold even when its current position publishes the same output', () => {
  const state = createSettlementState(blueprint(hiddenFolds), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const value = { open: true, numeric: false, list: ['A'] };
  const loaded = step(hiddenFolds, undefined, { kind: 'load', value });
  compareSettlementReading(
    state,
    settle(state, {
      kind: 'load',
      scope: 'mount',
      value,
      option: WriteOption.None,
    }),
    loaded,
  );
  const reference = step(hiddenFolds, loaded.state, {
    path: '/numeric',
    value: true,
  });
  const actual = settle(state, {
    kind: 'write',
    write: callerWrite({ path: ['numeric'] }, true, WriteOption.None),
  });
  compareSettlementReading(state, actual, reference);
  const retained = [...state.sources.values()].find(
    (source) =>
      source.path[0] === 'list' && source.path[1] === 0 && source.value === 'A',
  );
  if (!retained) throw Error('Expected the retained string fold');
  state.sources.set(retained.slot, { ...retained, value: 'changed' });
  expect(() => compareSettlementReading(state, actual, reference)).toThrow(
    '/list/0 source for item fold string',
  );
});

it.each([true, false])(
  'keeps the selected fold of a position visited only by a middle solution (previously bound=%s)',
  (open) =>
    compareHistory(
      { open, numeric: false, phase: 0, list: ['A'] },
      [
        ['open', false],
        ['root', { open: false, numeric: false, phase: 1 }],
      ],
      {
        ...hiddenFolds,
        properties: {
          ...hiddenFolds.properties,
          phase: {
            type: 'number',
            controls: {
              injectTo: (value: unknown) => {
                if (value === 1)
                  return { '/open': true, '/numeric': true, '/phase': 2 };
                if (value === 2) return { '/open': false };
                return undefined;
              },
            },
          },
        },
      },
    ),
);

/** An always-active list whose positions hold strings unless `numeric` selects numbers. */
const listedFolds = {
  type: 'object',
  properties: {
    numeric: { type: 'boolean' },
    list: {
      type: 'array',
      allOf: [
        { controls: { active: '!../numeric' }, items: { type: 'string' } },
        { controls: { active: '../numeric' }, items: { type: 'number' } },
      ],
    },
  },
};

it.each([
  ['current', []],
  ['current', ['list']],
  ['current', ['list', 0]],
  ['retained', []],
  ['retained', ['list']],
  ['retained', ['list', 0]],
] as const)(
  'initializes the %s string fold of a position covered by a reset at %j',
  (fold, scope) => {
    const list = listedFolds.properties.list;
    for (const allOf of [list.allOf, [...list.allOf].reverse()])
      compareHistory(
        { numeric: true, list: [5] },
        [
          ['numeric', false],
          ['item', 0, 'x'],
          ...(fold === 'retained' ? [['numeric', true] as const] : []),
          ['reset', scope],
          ['numeric', true],
          ['numeric', false],
        ],
        {
          ...listedFolds,
          properties: { ...listedFolds.properties, list: { ...list, allOf } },
        },
      );
  },
);

/**
 * Load `hiddenFolds`, switch the position to the number fold, and return both readings.
 * @returns The engine state, its last result and the reference result of the same step
 */
const switchToNumberFold = () => {
  const state = createSettlementState(blueprint(hiddenFolds), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const value = { open: true, numeric: false, list: ['A'] };
  settle(state, { kind: 'load', scope: 'mount', value, option: WriteOption.None });
  const reference = step(
    hiddenFolds,
    step(hiddenFolds, undefined, { kind: 'load', value }).state,
    { path: '/numeric', value: true },
  );
  const actual = settle(state, {
    kind: 'write',
    write: callerWrite({ path: ['numeric'] }, true, WriteOption.None),
  });
  compareSettlementReading(state, actual, reference);
  const retained = [...state.sources.values()].find(
    (source) => source.path[0] === 'list' && source.path[1] === 0 && source.value === 'A',
  );
  if (!retained) throw Error('Expected the retained string fold');
  return { state, actual, reference, retained };
};

it('refuses a position whose instance tree binds two current folds', () => {
  const { state, retained } = switchToNumberFold();
  state.sources.set(retained.slot, { ...retained, isCurrentItemFold: true });
  expect(() =>
    settle(state, {
      kind: 'write',
      write: callerWrite({ path: ['list', 0] }, 3, WriteOption.None),
    }),
  ).toThrow('An array position must bind at most one item fold');
});

it('compares the current flag where the reference keeps no fold and each fold key once', () => {
  const { state, actual, reference, retained } = switchToNumberFold();
  const copy = { ...retained, slot: retained.slot + '#copy' };
  state.sources.set(copy.slot, copy);
  expect(() => compareSettlementReading(state, actual, reference)).toThrow(
    '/list/0 second source for item fold string',
  );
  state.sources.delete(copy.slot);
  const single = {
    type: 'object',
    properties: { list: { type: 'array', items: { type: 'string' } } },
  };
  const plain = createSettlementState(blueprint(single), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const loaded = settle(plain, {
    kind: 'load',
    scope: 'mount',
    value: { list: ['A'] },
    option: WriteOption.None,
  });
  const expected = step(single, undefined, { kind: 'load', value: { list: ['A'] } });
  compareSettlementReading(plain, loaded, expected);
  const item = [...plain.sources.values()].find(({ path }) => path[1] === 0);
  if (!item) throw Error('Expected the list item source');
  plain.sources.set(item.slot, { ...item, isCurrentItemFold: true });
  expect(() => compareSettlementReading(plain, loaded, expected)).toThrow(
    '/list/0 current item fold without a reference fold',
  );
});

it.each([
  ['items', false],
  ['items', true],
  ['prefixItems', false],
  ['prefixItems', true],
] as const)(
  'publishes a %s position with two live item kinds as a type conflict (number first=%s)',
  (keyword, later) => {
    const first = { type: 'string' };
    const second = { type: 'number' };
    compareHistory(
      { a: !later, b: later, list: [later ? 7 : 'first'] },
      [[later ? 'a' : 'b', true], [later ? 'b' : 'a', false]],
      {
        type: 'object',
        properties: {
          a: { type: 'boolean' },
          b: { type: 'boolean' },
          list: {
            type: 'array',
            allOf: [
              {
                controls: { active: '../a' },
                [keyword]: keyword === 'items' ? first : [first],
              },
              {
                controls: { active: '../b' },
                [keyword]: keyword === 'items' ? second : [second],
              },
            ],
          },
        },
      },
    );
  },
);
