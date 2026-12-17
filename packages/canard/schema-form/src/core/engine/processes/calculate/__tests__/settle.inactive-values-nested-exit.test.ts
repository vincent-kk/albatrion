import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';

describe('inactive values of a gated host and its gated child', () => {
  it('matches the latent publication while preserving a detached host own view', () => {
    const schema = {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        group: {
          type: 'object',
          controls: { active: '../open' },
          properties: {
            childOpen: { type: 'boolean' },
            leaf: { type: 'string' },
            hidden: { type: 'string', controls: { active: '../childOpen' } },
            list: { type: 'array', items: { type: 'string' } },
          },
        },
      },
    } satisfies AuthoredSchema;
    const root = nodeFromJSONSchema({ jsonSchema: schema });
    root.setValue({
      open: true,
      group: {
        childOpen: true,
        leaf: 'kept',
        hidden: 'hidden',
        list: ['item'],
      },
    });
    root.find('/group/childOpen')!.setValue(false);
    expect(root.inactiveValues).toEqual([
      { path: '/group/hidden', value: 'hidden' },
    ]);
    root.find('/open')!.setValue(false);
    const values = root.inactiveValues;
    expect(values).toEqual([
      { path: '/group/childOpen', value: false },
      { path: '/group/leaf', value: 'kept' },
      { path: '/group/hidden', value: 'hidden' },
      { path: '/group/list', value: ['item'] },
    ]);
    expect(root.inactiveValues).toBe(values);
  });
});
