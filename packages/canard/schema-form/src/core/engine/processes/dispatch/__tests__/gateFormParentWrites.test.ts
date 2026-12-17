import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import { SetValueOption } from '@/schema-form/core/surface';
import type { JSONSchema } from '@/schema-form/types';

import { ValidationMode } from '../../../foundations/types/state';

/** Value of the form with only the selected arm's properties present. */
interface FormValue {
  /** Gate selector shared by both arms. */
  kind?: 'A' | 'B';
  /** Value of the first arm. */
  x?: string;
  /** Value of the second arm. */
  y?: number;
}

/** Selector definition shared by all five encodings of the same gates. */
const kind = { type: 'string', enum: ['A', 'B'] } satisfies JSONSchema;
/** Named properties of the first arm. */
const first = { x: { type: 'string' } } satisfies Record<string, JSONSchema>;
/** Named properties of the second arm. */
const second = { y: { type: 'number' } } satisfies Record<string, JSONSchema>;
/** Explicit active selectors used by the three composition forms. */
const arms = [
  { controls: { active: './kind === "A"' }, properties: first },
  { controls: { active: './kind === "B"' }, properties: second },
] satisfies JSONSchema[];

/** Shared object and selector for each form. */
const base = { type: 'object', properties: { kind } } satisfies JSONSchema;

/** Mount a gate form with the first arm selected and an initial child value. */
const mount = (jsonSchema: JSONSchema) =>
  nodeFromJSONSchema({
    jsonSchema,
    defaultValue: { kind: 'A', x: 'kept' },
    validationMode: ValidationMode.None,
    validator: createTestValidator(),
  });

/** Capture the value and retained sources after one completed operation. */
const read = (root: ReturnType<typeof mount>) => ({
  value: root.value,
  inactive: root.inactiveValues.map(({ path, value }) => ({ path, value })),
});

describe.each([
  {
    gate: 'controls.active',
    schema: {
      ...base,
      properties: {
        kind,
        x: { ...first.x, controls: { active: '../kind === "A"' } },
        y: { ...second.y, controls: { active: '../kind === "B"' } },
      },
    },
  },
  { gate: 'gated allOf', schema: { ...base, allOf: arms } },
  { gate: 'oneOf', schema: { ...base, oneOf: arms } },
  { gate: 'anyOf', schema: { ...base, anyOf: arms } },
  {
    gate: 'if/then/else',
    schema: {
      ...base,
      if: { properties: { kind: { const: 'A' } }, required: ['kind'] },
      then: { properties: first },
      else: { properties: second },
    },
  },
] satisfies { gate: string; schema: JSONSchema }[])('$gate', ({ schema }) => {
  it.each([
    {
      operation: 'a whole parent write',
      write: (root: ReturnType<typeof mount>) =>
        root.setValue({ kind: 'B', y: 1 }),
    },
    {
      operation: 'a parent updater',
      write: (root: ReturnType<typeof mount>) =>
        root.setValue((previous: FormValue | undefined) => ({
          ...previous,
          y: 1,
        })),
    },
    {
      operation: 'a parent merge',
      write: (root: ReturnType<typeof mount>) =>
        root.setValue({ y: 1 }, SetValueOption.Merge),
    },
  ])(
    'retains the hidden arm through $operation and restores its value on return',
    ({ write }) => {
      const root = mount(schema);
      expect(read(root)).toEqual({
        value: { kind: 'A', x: 'kept' },
        inactive: [],
      });

      root.find('/kind')!.setValue('B');
      expect(read(root)).toEqual({
        value: { kind: 'B' },
        inactive: [{ path: '/x', value: 'kept' }],
      });

      write(root);
      expect(read(root)).toEqual({
        value: { kind: 'B', y: 1 },
        inactive: [{ path: '/x', value: 'kept' }],
      });

      root.find('/kind')!.setValue('A');
      expect(read(root)).toEqual({
        value: { kind: 'A', x: 'kept' },
        inactive: [{ path: '/y', value: 1 }],
      });
    },
  );
});
