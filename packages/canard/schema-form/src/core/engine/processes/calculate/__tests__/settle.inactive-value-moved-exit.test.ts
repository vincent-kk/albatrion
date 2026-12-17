import { describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { InactiveValueContext } from '../../../foundations/types/controls';
import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';

describe('an inactive value resolver for an item that moves as it exits', () => {
  it('uses general slots for a moved exit and resolves its committed address', () => {
    const resolver = vi.fn((value: unknown, context: InactiveValueContext) => {
      expect(value).toBe('n1');
      expect(context.dataPath).toBe('/rows/1/note');
      return 'n1-exit';
    });
    const schema = {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              on: { type: 'boolean' },
              note: {
                type: 'string',
                controls: {
                  active: '../../0/on === true',
                  inactiveValue: resolver,
                },
              },
            },
          },
        },
      },
    } satisfies AuthoredSchema;
    const root = nodeFromJSONSchema({ jsonSchema: schema });
    root.setValue({
      rows: [
        { on: true, note: 'n0' },
        { on: false, note: 'n1' },
      ],
    });
    const rows = root.find('/rows')!;
    if (rows.type !== 'array') throw new Error('Expected array');
    rows.remove(0);
    expect(resolver).toHaveBeenCalledTimes(1);
    expect(root.inactiveValues).toEqual([
      { path: '/rows/0/note', value: 'n1-exit' },
    ]);
  });
});
