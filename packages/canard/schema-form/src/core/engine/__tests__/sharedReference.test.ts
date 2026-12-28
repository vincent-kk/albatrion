import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { openAnswerForm } from './fixtures/openAnswerForm';
import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const number = { type: 'number' } as const;
const ref = { $ref: '#/$defs/T' } as const;

it.each(['visible', 'readOnly', 'disabled'] as const)(
  'combines %s expressions only at the place that supplies a second one',
  (key) => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          a: number,
          h: number,
          left: { ...ref, controls: { [key]: '/h === 1' } },
          right: ref,
        },
        $defs: { T: { ...number, controls: { [key]: '/a === 1' } } },
      } as AuthoredSchema,
      defaultValue: { a: 1, h: 0, left: 4, right: 5 } as never,
    });
    const flag = { visible: 'isVisible', readOnly: 'isReadOnly', disabled: 'isDisabled' } as const;
    const flags = () => ['/left', '/right'].map((path) => root.find(path)![flag[key]]);
    expect(flags()).toEqual([key !== 'visible', true]);
    root.find('/h')!.setValue(1);
    expect(flags()).toEqual([true, true]);
    root.find('/a')!.setValue(0);
    expect(flags()).toEqual([key !== 'visible', false]);
    root.find('/h')!.setValue(0);
    expect(flags()).toEqual([false, false]);
  },
);

it('refuses a virtual group beside a fixed reference that needs both flag expressions', () => {
  const result = openAnswerForm({
    name: 'virtual group and combined flags',
    schema: {
      type: 'object',
      properties: {
        a: number,
        h: number,
        left: { ...ref, controls: { visible: '/h === 1' } },
        right: ref,
      },
      options: { virtual: { g: { fields: ['a', 'h'] } } },
      $defs: { T: { ...number, controls: { visible: '/a === 1' } } },
    },
    initial: { a: 1, h: 0 },
    steps: [],
    reads: [],
  });
  expect(typeof result === 'string' ? result : 'opened').toBe('virtualGroup');
});
