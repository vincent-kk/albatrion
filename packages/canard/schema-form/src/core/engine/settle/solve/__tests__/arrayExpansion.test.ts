import { expect, it, vi } from 'vitest';

import { compileSchema } from '../../../__tests__/step-reference/compileSchema';
import { createSlot } from '../../../__tests__/step-reference/createSlot';
import { solveLayout } from '../../../__tests__/step-reference/solveLayout';
import { step } from '../../../__tests__/step-reference/step';
import { solve } from '../solve';
import type { growArrayLayout } from '../utils/graph/growArrayLayout';
import { makeSolveInput } from './makeSolveInput';

const expansion = vi.hoisted(() => ({ charged: 0, inherited: 0 }));

vi.mock('../utils/graph/growArrayLayout', async (importOriginal) => {
  const actual = await importOriginal<{
    growArrayLayout: typeof growArrayLayout;
  }>();
  const observe: typeof growArrayLayout = (root, positions, counts) => {
    if (expansion.inherited > 0 && counts.size === 0)
      counts.set(root.source.slot, expansion.inherited);
    const result = actual.growArrayLayout(root, positions, counts);
    expansion.charged = counts.get(root.source.slot) ?? 0;
    return result;
  };
  return { ...actual, growArrayLayout: observe };
});

it('completes a growing array that needs six layout expansions', () => {
  const schema = {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        marked: { type: 'boolean', controls: { derived: 'true' } },
      },
    },
    controls: {
      derived:
        'Array.from({ length: Math.min(6, ((./) ?? []).filter((item) => item?.marked).length + 1) }, () => ({}))',
    },
  };
  const expected = step(schema, undefined, { kind: 'load', value: undefined });
  const actual = solve(makeSolveInput(schema, undefined));
  expect(expected.error).toBeUndefined();
  expect(actual.kind).toBe('solved');
  if (actual.kind !== 'solved') throw new Error('Expected complete solution');
  expect(actual.view.output).toEqual(expected.readings.get('')?.output);
  expect(actual.view.output).toHaveLength(6);
  expect(expansion.charged).toBe(6);
});

it.each([49, 50])(
  'applies the reference cap with %i prior expansions',
  (inherited) => {
    const schema = {
      type: 'array',
      items: { type: 'number' },
      controls: { derived: '[7]' },
    };
    let next = 0;
    const allocate = () => next++;
    const compiled = compileSchema(schema);
    const root = createSlot(compiled, allocate, new Map());
    const reference = solveLayout(
      compiled,
      root,
      {
        previous: new Map(),
        context: {},
        keys: new Map(),
        whole: new Set(),
        automatic: 'on',
        shuffle: (values) => [...values],
      },
      allocate,
      new Map(),
      new Map(),
      new Map([[root.id, inherited]]),
    );
    expansion.inherited = inherited;
    try {
      const actual = solve(makeSolveInput(schema, undefined));
      if (inherited === 49) {
        expect(reference.error).toBeUndefined();
        expect(actual.kind).toBe('solved');
        expect(expansion.charged).toBe(50);
        return;
      }
      expect(reference.error).toMatchObject({
        kind: 'solve',
        members: [{ path: '' }],
      });
      expect(actual).toMatchObject({
        kind: 'budget',
        failure: {
          kind: 'arrayExpansion',
          path: [],
          formula: { schemaPath: '#/controls/derived' },
        },
      });
      if (actual.kind !== 'budget' || actual.failure.kind !== 'arrayExpansion')
        throw new Error('Expected an array expansion failure');
      const { formula } = actual.failure;
      expect(
        actual.diagnostic.fields.get(formula.instance)?.context.dataPath,
      ).toBe(reference.error?.members[0]?.path);
      expect(actual.diagnostic.output).toEqual(
        reference.projection.readings.get('')?.output,
      );
    } finally {
      expansion.inherited = 0;
    }
  },
);
