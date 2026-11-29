import { expect, it, vi } from 'vitest';

import { play } from './play';
import type { HandlerContext } from './types';

it('passes effective schemas and the same solved output to every handler of the layer', () => {
  const writer = vi.fn(() => ({ '/target': 'returned' }));
  const reader = vi.fn(
    (_value: unknown, _context: HandlerContext) => undefined,
  );
  const result = play(
    {
      type: 'object',
      properties: {
        box: {
          type: 'object',
          properties: {
            write: { type: 'string', controls: { injectTo: writer } },
            read: {
              type: ['string', 'number'],
              controls: { injectTo: reader },
            },
          },
          allOf: [
            {
              controls: { active: true },
              properties: { read: { type: 'number', minimum: 1 } },
            },
          ],
        },
        target: { type: 'string' },
      },
    },
    { box: { write: 'start', read: '3' } },
  );
  expect(writer).toHaveBeenCalledOnce();
  expect(reader).toHaveBeenCalledExactlyOnceWith(
    3,
    expect.objectContaining({
      dataPath: '/box/read',
      schemaPath: '#/properties/box/properties/read',
      jsonSchema: expect.objectContaining({ type: ['number'], minimum: 1 }),
      parentValue: { write: 'start', read: 3 },
      parentJSONSchema: expect.objectContaining({ type: 'object' }),
      rootValue: { box: { write: 'start', read: 3 } },
      rootJSONSchema: expect.objectContaining({ type: 'object' }),
      context: {},
    }),
  );
  expect(result.readings.get('/target')?.output).toBe('returned');
});
