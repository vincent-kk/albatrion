import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../../../foundations/types/state';
import { WriteOption } from '../../../foundations/types/value';

it.each([
  { label: 'empty array', list: [] },
  { label: 'nonempty array', list: ['new'] },
  { label: 'omitted array', list: undefined },
])(
  'a hidden object keeps its loaded value across writes to its name ($label), batched or not',
  ({ list }) => {
    const run = (batch: boolean) => {
      const root = nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: {
            open: { type: 'boolean' },
            box: {
              type: 'object',
              properties: {
                held: {
                  type: 'object',
                  controls: { active: '/open === true' },
                  properties: {
                    a: { type: 'string' },
                    list: { type: 'array', items: { type: 'string' } },
                  },
                },
              },
            },
          },
        },
        defaultValue: {
          open: false,
          box: { held: { a: 'old', list: ['old'] } },
        },
        validationMode: ValidationMode.None,
      });
      const write = () => {
        root.find('/box')!.setValue({ held: { a: 'new', list } });
        root.setValue({ box: { held: {} } }, WriteOption.Merge);
      };
      if (batch) root.batch(write);
      else write();
      const inactive = root.inactiveValues;
      root.find('/open')!.setValue(true);
      return { inactive, value: root.find('/box/held')!.value };
    };
    expect(run(true)).toEqual(run(false));
    // The writes made an undeclared key of the box, which goes when the object opens.
    expect(run(true).value).toEqual({ a: 'old', list: ['old'] });
  },
);
