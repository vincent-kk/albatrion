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

const GATE = '/on === true';

const inject = (target: string) => ({
  type: 'string' as const,
  controls: { inject: (value: unknown) => ({ [target]: value }) },
});

const createSchema = (shape: Shape): AuthoredSchema => {
  if (shape === 'leaf')
    return {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        y: { type: 'string', controls: { active: GATE } },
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
            y: { type: 'string', controls: { active: GATE } },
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
          controls: { active: GATE },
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
        controls: { active: GATE },
        properties: { a: { type: 'string' }, b: { type: 'string' } },
        options: { virtual: { g: { fields: ['a', 'b'] } } },
      },
      src: {
        type: 'string',
        controls: {
          inject: (value: unknown) =>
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

const run = (shape: Shape, mode: 'sequence' | 'batch' | 'merge') => {
  const root = nodeFromJSONSchema({
    jsonSchema: createSchema(shape),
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

const SHAPES = [
  'leaf',
  'leafUnderLiveParent',
  'leafUnderLeavingParent',
  'groupUnderLeavingParent',
] as const;

describe('a leaving field keeps a declarative write of the same operation (WRITE-079)', () => {
  it.each(SHAPES)('%s', (shape) => {
    const sequence = run(shape, 'sequence');
    expect(sequence).toMatchObject(NAMED[shape]);
    expect(run(shape, 'batch')).toEqual(sequence);
    expect(run(shape, 'merge')).toEqual(sequence);
  });
});
