import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { ValidationMode } from '../foundations/types/state';
import { WriteOption } from '../foundations/types/value';

type Shape =
  | 'leaf'
  | 'leafUnderLiveParent'
  | 'leafUnderLeavingParent'
  | 'groupUnderLeavingParent';
type Policy = 'default' | 'unsetOnInactive' | 'inactiveValue';

const GATE = '/on === true';

const policyFor = (policy: Policy, resolved: string | object) =>
  policy === 'default'
    ? {}
    : policy === 'unsetOnInactive'
      ? { unsetOnInactive: true }
      : { inactiveValue: resolved };

const inject = (target: string) => ({
  type: 'string' as const,
  controls: { injectTo: (value: unknown) => ({ [target]: value }) },
});

const createSchema = (shape: Shape, policy: Policy): AuthoredSchema => {
  if (shape === 'leaf')
    return {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        y: {
          type: 'string',
          controls: { active: GATE, ...policyFor(policy, 'resolved') },
        },
        src: inject('../y'),
      },
    };
  if (shape === 'leafUnderLiveParent')
    return {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        o: {
          type: 'object',
          properties: {
            y: {
              type: 'string',
              controls: { active: GATE, ...policyFor(policy, 'resolved') },
            },
          },
        },
        src: inject('../o/y'),
      },
    };
  if (shape === 'leafUnderLeavingParent')
    return {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        o: {
          type: 'object',
          controls: { active: GATE, ...policyFor(policy, { y: 'resolved' }) },
          properties: { y: { type: 'string' } },
        },
        src: inject('../o/y'),
      },
    };
  return {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      o: {
        type: 'object',
        controls: {
          active: GATE,
          ...policyFor(policy, { a: 'resolved', b: 'resolved' }),
        },
        properties: { a: { type: 'string' }, b: { type: 'string' } },
        options: { virtual: { g: { fields: ['a', 'b'] } } },
      },
      src: {
        type: 'string',
        controls: {
          injectTo: (value: unknown) =>
            typeof value === 'string' ? { '../o/g': [value, `${value}b`] } : {},
        },
      },
    },
  };
};

const DEFAULT_VALUES: Record<Shape, Record<string, unknown>> = {
  leaf: { on: true, y: 'old' },
  leafUnderLiveParent: { on: true, o: { y: 'old' } },
  leafUnderLeavingParent: { on: true, o: { y: 'old' } },
  groupUnderLeavingParent: { on: true, o: { a: 'old', b: 'old' } },
};

/** Values the injection writes into fields that already departed in an earlier operation. */
const NAMED: Record<Shape, Record<string, unknown>> = {
  leaf: { '/y': 'new' },
  leafUnderLiveParent: { '/o/y': 'new' },
  leafUnderLeavingParent: { '/o/y': 'new' },
  groupUnderLeavingParent: { '/o/a': 'new', '/o/b': 'newb' },
};

const run = (
  shape: Shape,
  policy: Policy,
  mode: 'sequence' | 'batch' | 'merge',
) => {
  const root = nodeFromJSONSchema({
    jsonSchema: createSchema(shape, policy),
    defaultValue: DEFAULT_VALUES[shape],
    validationMode: ValidationMode.None,
  });
  if (mode === 'merge')
    root.setValue({ on: false, src: 'new' }, WriteOption.Merge);
  else {
    const calls = () => {
      root.find('/on')!.setValue(false);
      root.find('/src')!.setValue('new');
    };
    if (mode === 'batch') root.batch(calls);
    else calls();
  }
  return Object.fromEntries(
    root.inactiveValues.map(({ path, value }) => [path, value]),
  );
};

const ROWS = (
  [
    'leaf',
    'leafUnderLiveParent',
    'leafUnderLeavingParent',
    'groupUnderLeavingParent',
  ] as const
).flatMap((shape) =>
  (['default', 'unsetOnInactive', 'inactiveValue'] as const).map((policy) => ({
    shape,
    policy,
  })),
);

describe('an exit policy applies to a declarative write in the same operation (WRITE-079)', () => {
  it.each(ROWS)('$shape with the $policy policy', ({ shape, policy }) => {
    const sequence = run(shape, policy, 'sequence');
    expect(sequence).toMatchObject(NAMED[shape]);
    expect(run(shape, policy, 'batch')).toEqual(sequence);
    const mergeSource = {
      default: sequence,
      unsetOnInactive: {},
      inactiveValue: Object.fromEntries(
        Object.keys(NAMED[shape]).map((path) => [path, 'resolved']),
      ),
    };
    expect(run(shape, policy, 'merge')).toEqual(mergeSource[policy]);
  });
});

it.each([
  ['batch', 'new'],
  ['merge', 'listener'],
] as const)(
  'retains %s mode’s source after onInactive (WRITE-079)',
  (mode, retained) => {
    const root = nodeFromJSONSchema({
      jsonSchema: createSchema('leaf', 'default'),
      defaultValue: DEFAULT_VALUES.leaf,
      validationMode: ValidationMode.None,
    });
    root.find('/y')!.onInactive(() => 'listener');
    if (mode === 'merge')
      root.setValue({ on: false, src: 'new' }, WriteOption.Merge);
    else
      root.batch(() => {
        root.find('/on')!.setValue(false);
        root.find('/src')!.setValue('new');
      });
    expect(root.inactiveValues).toEqual([{ path: '/y', value: retained }]);
  },
);
