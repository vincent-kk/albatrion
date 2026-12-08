import { expect, it, vi } from 'vitest';

import { defaultPlacements } from '../../../__tests__/step-reference/defaultPlacements';
import { step } from '../../../__tests__/step-reference/step';
import { readHandlerContext } from '../../utils/readings/readHandlerContext';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it.each([
  ['node', 'fields'],
  ['node', 'fragment'],
  ['fields', 'fragment'],
] as const)(
  'makes the same default available for %s and %s as the reference',
  (first, second) => {
    const schema = defaultPlacements(first, second);
    const actual = solve(makeSolveInput(schema, {}));
    const expected = step(schema, undefined, { kind: 'load', value: {} });
    expect(actual.kind).toBe('solved');
    if (actual.kind !== 'solved')
      throw new Error('Expected a complete solution');
    expect(
      actual.view.defaultPlaces.map(({ path, value }) => [path, value]),
    ).toEqual([[['value'], expected.readings.get('/value')?.value]]);
    expect(actual.view.output).toEqual({});
  },
);

it('returns a direct prerequisite for a latent default reached through a formula', () => {
  const schema = {
    type: 'object',
    properties: {
      ready: { type: 'boolean', default: true },
      mirror: { type: 'boolean', controls: { derived: '../ready' } },
      delayed: { type: 'string' },
    },
    allOf: [
      {
        controls: { active: './mirror === true' },
        properties: { delayed: { type: 'string', default: 'when ready' } },
      },
    ],
  };
  const actual = solve(makeSolveInput(schema, {}));
  expect(actual.kind).toBe('solved');
  if (actual.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(actual.view.defaultPlaces.map(({ path }) => path)).toEqual([
    ['ready'],
  ]);
  expect(actual.view.latentDefaultPlaces.map(({ path }) => path)).toEqual([
    ['ready'],
    ['delayed'],
  ]);
  expect(
    actual.view.defaultDependencies.map(({ waiting, prerequisite }) => [
      waiting,
      prerequisite,
    ]),
  ).toEqual([[['delayed'], ['ready']]]);
});

it('returns selected attachments and departure controls without running reactions', () => {
  const injectTo = vi.fn(() => ({ '/seed': 'unexpected' }));
  const schema = {
    type: 'object',
    properties: {
      seed: { type: 'string' },
      value: {
        type: 'string',
        controls: {
          injectTo,
          inactiveValue: 'old',
          unsetOnInactive: false,
          resetInteraction: true,
        },
      },
    },
  };
  const actual = solve(
    makeSolveInput(schema, { seed: 'input', value: 'held' }),
  );
  expect(actual.kind).toBe('solved');
  if (actual.kind !== 'solved') throw new Error('Expected a complete solution');
  const field = [...actual.view.fields.values()].find(
    ({ context }) => context.dataPath === '/value',
  );
  expect(field?.departure).toMatchObject({
    hasOwnSetting: true,
    inactiveValue: 'old',
    unsetOnInactive: false,
  });
  expect(field?.injectDeclarations).toEqual([
    '#/properties/value/controls/injectTo',
  ]);
  expect(actual.view.injects).toMatchObject([
    {
      context: {
        dataPath: '/value',
      },
    },
  ]);
  expect(
    readHandlerContext(actual.view, actual.view.injects[0].rule.instance).rootValue,
  ).toEqual({ seed: 'input', value: 'held' });
  expect(actual.view.resetInteraction).toMatchObject([{ predicate: true }]);
  expect(injectTo).not.toHaveBeenCalled();
});
