import { afterEach, describe, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import {
  dispatchClear,
  dispatchMount,
  dispatchPop,
  dispatchPush,
  dispatchRemove,
} from '../../dispatch';
import { pinPresentReadings } from './fixtures/pinPresentReadings';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { runOnWaveReference } from './fixtures/runOnWaveReference';

afterEach(() => vi.restoreAllMocks());

/** One public array verb applied to the root of a mounted tree. */
type ClearStep = (root: DispatchTestNode) => unknown;

/**
 * Mount a form and apply array verbs through the public dispatchers, comparing every operation with the model's
 * reference and pinning each verb's result, which the reference does not publish.
 * @param schema - Authored record schema of the tree and the reference
 * @param input - Source mounted first
 * @param steps - Verbs applied in order
 * @param reference - The reference that judges the operations; `undefined` for a form outside the reference's subset (a `readOnly` expression on an item field)
 */
const replayClearHistory = (
  schema: BlueprintSchema,
  input: unknown,
  steps: readonly ClearStep[],
  reference:
    | typeof runOnStepReference
    | typeof runOnWaveReference
    | undefined = runOnStepReference,
): void => {
  const history = () => {
    const { root } = createDispatchTree(schema);
    dispatchMount(root, input, {
      deferValidation: true,
    });
    return steps.map((step) => step(root));
  };
  pinPresentReadings({
    results: reference ? reference(schema, history) : history(),
  });
};

/**
 * Object items whose third field carries the given controls.
 * @param controls - Controls of each item's `field`; empty for a static form
 * @returns Authored array schema
 */
const itemsWith = (controls: Record<string, unknown>): BlueprintSchema => ({
  type: 'array',
  items: {
    type: 'object',
    properties: {
      flag: { type: 'boolean' },
      key: { type: 'number' },
      field: { type: 'number', controls },
    },
  },
});

/** Gives no result without a key, so an item keeps the `field` it was given. */
const KEYED_FORMULA = '../key === undefined ? undefined : ../key + 1';

/** Clear, refill, clear again, pop a single item and remove the only item: every verb that empties the array. */
const EMPTYING: readonly ClearStep[] = [
  (root) => dispatchClear(root),
  (root) => dispatchClear(root),
  (root) => dispatchPush(root, { key: 7, field: 3 }),
  (root) => dispatchPush(root, { key: 8 }),
  (root) => dispatchClear(root),
  (root) => dispatchPush(root, { key: 9, field: 4 }),
  (root) => dispatchPop(root),
  (root) => dispatchPush(root, { flag: false, field: 5 }),
  (root) => dispatchRemove(root, 0),
];

/** Object items with values, latent gated fields, misfits and nested arrays. */
const MIXED_ITEMS = [
  { flag: true, key: 1, field: 10 },
  { flag: false, key: 2, field: 20 },
  { flag: true, key: 'wrong', field: 30 },
  { key: 4 },
];

describe('clear empties the host by host prefix with positional detached reads', () => {
  it('matches the predecessor on a static number array, including a refill and a single-item pop', () => {
    replayClearHistory(
      { type: 'array', items: { type: 'number' } },
      [5, 6, 7, 8, 9],
      [
        (root) => dispatchClear(root),
        (root) => dispatchPush(root, 1),
        (root) => dispatchPop(root),
        (root) => dispatchPush(root, 2),
        (root) => dispatchClear(root),
      ],
    );
  });

  it.each<[string, BlueprintSchema]>([
    ['plain object items', itemsWith({})],
    ['gate', itemsWith({ active: '../flag' })],
    ['expression', itemsWith({ readOnly: '../flag' })],
    ['derive', itemsWith({ derived: KEYED_FORMULA })],
    ['watch', itemsWith({ watch: ['../key'] })],
  ])(
    'matches the predecessor with %s, misfits and latent fields',
    (name, schema) => {
      const reference =
        name === 'derive'
          ? // A supplied value stays ahead of the formula for the input that brought it.
            runOnWaveReference
          : runOnStepReference;
      replayClearHistory(
        schema,
        MIXED_ITEMS,
        EMPTYING,
        name === 'expression' ? undefined : reference,
      );
    },
  );

  it('matches the predecessor for nested object items beneath an object root', () => {
    const list = (root: DispatchTestNode) =>
      root.children!.find((child) => child.name === 'list')!;
    replayClearHistory(
      {
        type: 'object',
        properties: {
          title: { type: 'string' },
          list: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                show: { type: 'boolean' },
                hidden: { type: 'string', controls: { active: '../show' } },
                tags: { type: 'array', items: { type: 'number' } },
              },
            },
          },
        },
      },
      {
        title: 't',
        list: [
          { name: 'a', show: true, hidden: 'x', tags: [1, 2] },
          { name: 'b', show: false, hidden: 'y', tags: ['bad'] },
          { name: 'c', tags: [] },
        ],
      },
      [
        (root) => dispatchClear(list(root)),
        (root) =>
          dispatchPush(list(root), { name: 'd', show: false, hidden: 'z' }),
        (root) => dispatchClear(list(root)),
      ],
    );
  });
});
