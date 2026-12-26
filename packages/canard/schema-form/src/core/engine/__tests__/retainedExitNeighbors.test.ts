import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { ValidationMode } from '../foundations/types/state';
import { WriteOption } from '../foundations/types/value';

const schema: AuthoredSchema = {
  type: 'object',
  properties: {
    open: { type: 'boolean' },
    o: {
      type: 'object',
      controls: { active: '/open === true' },
      properties: {
        y: { type: 'string', default: 'default' },
        z: { type: 'string' },
      },
    },
  },
};

const createRoot = () =>
  nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: { open: true, o: { y: 'initial', z: 'sibling' } },
    validationMode: ValidationMode.None,
  });

it('keeps a leaving field’s pre-settlement source when no write names it', () => {
  const root = createRoot();
  root.find('/open')!.setValue(false);
  expect(root.inactiveValues).toContainEqual({
    path: '/o',
    value: { y: 'initial', z: 'sibling' },
  });
});

it('keeps the retained value of an inactive object through a later Merge', () => {
  const root = createRoot();
  root.find('/open')!.setValue(false);
  root.setValue({ o: { y: 'later' } }, WriteOption.Merge);
  expect(root.inactiveValues).toEqual([
    { path: '/o', value: { y: 'initial', z: 'sibling' } },
  ]);
  // A value written to an inactive field shows as an undeclared key until the field applies again.
  expect(root.outputValue).toEqual({ open: false, o: { y: 'later' } });
  root.find('/open')!.setValue(true);
  expect(root.outputValue).toEqual({
    open: true,
    o: { y: 'initial', z: 'sibling' },
  });
});

it.each([null, 'scalar'])(
  'writes one key after a whole object replacement by %s',
  (replacement) => {
    const root = createRoot();
    root.find('/o')!.setValue(replacement);
    expect(root.find('/o')!.outputValue).toBe(undefined);
    root.setValue({ o: { y: 'later' } }, WriteOption.Merge);
    expect(root.find('/o')!.value).toEqual({ y: 'later' });
  },
);
