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

/** What every form keeps of the field that left before the rule wrote. */
const KEPT: Record<Shape, Record<string, unknown>> = {
  leaf: { '/y': 'old' },
  leafUnderLiveParent: { '/o/y': 'old' },
  leafUnderLeavingParent: { '/o': { y: 'old' } },
  groupUnderLeavingParent: { '/o': { a: 'old', b: 'old' } },
};

/** What the rule writes where the field shows. */
const WRITTEN: Record<Shape, Record<string, unknown>> = {
  leaf: { y: 'new' },
  leafUnderLiveParent: { o: { y: 'new' } },
  leafUnderLeavingParent: { o: { y: 'new' } },
  groupUnderLeavingParent: { o: { a: 'new', b: 'newb' } },
};

const run = (
  shape: Shape,
  mode: 'sequence' | 'batch' | 'merge',
  on: boolean,
) => {
  const root = nodeFromJSONSchema({
    jsonSchema: createSchema(shape),
    defaultValue: DEFAULT_VALUES[shape],
    validationMode: ValidationMode.None,
  });
  if (mode === 'merge') root.setValue({ on, src: 'new' }, WriteOption.Merge);
  else {
    const calls = () => {
      root.find('/on')!.setValue(on);
      root.find('/src')!.setValue('new');
    };
    if (mode === 'batch') root.batch(calls);
    else calls();
  }
  return root;
};

const SHAPES = [
  'leaf',
  'leafUnderLiveParent',
  'leafUnderLeavingParent',
  'groupUnderLeavingParent',
] as const;
const MODES = ['sequence', 'batch', 'merge'] as const;

/** The input hides the field before the rule runs, so the rule finds a hidden field. */
describe('a rule leaves a field that the same input hides as it was', () => {
  it.each(SHAPES)('%s', (shape) => {
    for (const mode of MODES) {
      const root = run(shape, mode, false);
      const retained = root.inactiveValues.map(({ path, value }) => [
        path,
        value,
      ]);
      expect(Object.fromEntries(retained), mode).toEqual(KEPT[shape]);
      root.find('/on')!.setValue(true);
      expect(root.value, mode).toEqual({
        ...DEFAULT_VALUES[shape],
        src: 'new',
      });
      expect(run(shape, mode, true).value, mode).toEqual({
        on: true,
        src: 'new',
        ...WRITTEN[shape],
      });
    }
  });
});
