import { expect, it } from 'vitest';

import { compareStrategyHistory } from '../step-reference/engine-readings/fixtures/strategy/compareStrategyHistory';
import { causalBudgetRows } from '../step-reference/fixtures/causalBudgetRows';
import { spySettlement } from './engine/spySettlement';
import { runForm } from './runForm';
import type { ProbeForm } from './types';

/** Writing close removes a leaf; writing close again has no net change. */
const gate = {
  name: 'leaf departure delivery',
  schema: {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      s: { type: 'string', controls: { active: '../open' } },
    },
  },
  data: { open: true, s: 'a' },
  operations: [
    { path: '/open', value: false },
    { path: '/open', value: false },
  ],
} satisfies ProbeForm;

/** Change the kinds of an occurrence that survives selection. */
const narrowing: ProbeForm = {
  name: 'surviving union kinds delivery',
  schema: {
    type: 'object',
    properties: {
      narrow: { type: 'boolean' },
      x: { type: ['number', 'string'] },
    },
    allOf: [
      {
        controls: { active: './narrow' },
        properties: { x: { type: 'number' } },
      },
    ],
  },
  data: { narrow: false, x: 2 },
  operations: [{ path: '/narrow', value: true }],
};

it('compares strategy value delivery multiplicity and change payloads', () => {
  const observed = compareStrategyHistory({
    ...gate,
    boundaries: 3,
  });
  expect(observed.differences).toStrictEqual([]);
});

it.each([gate, narrowing])(
  'compares event evidence and root payloads for $name',
  (form) => {
    const spies = spySettlement();
    try {
      const observed = runForm(form, spies);
      expect(observed.differences).toStrictEqual([]);
    } finally {
      spies.restore();
    }
  },
);

it('compares departure and entry at a reused array address', () => {
  const spies = spySettlement();
  try {
    const observed = runForm(
      {
        name: 'array address reused at insertion',
        schema: { type: 'array', items: { type: 'number' } },
        data: [2, 3],
        operations: [{ kind: 'insert', path: '', index: 0, value: 1 }],
      },
      spies,
    );
    expect(
      observed.differences.filter(
        ({ channel }) => channel === 'edge replacement',
      ),
    ).toStrictEqual([]);
  } finally {
    spies.restore();
  }
});

it('compares both strategy budget reports of a batch in member order', () => {
  const observed = compareStrategyHistory({
    name: 'two append chain refusals',
    schema: {
      type: 'object',
      properties: { a: causalBudgetRows(1), b: causalBudgetRows(1) },
    },
    data: { a: { rows: [] }, b: { rows: [] } },
    operations: [
      {
        kind: 'batch',
        writes: [
          { kind: 'push', path: '/a/rows', value: 0 },
          { kind: 'push', path: '/b/rows', value: 0 },
        ],
      },
    ],
    boundaries: 4,
  });
  expect(observed.differences).toStrictEqual([]);
});
