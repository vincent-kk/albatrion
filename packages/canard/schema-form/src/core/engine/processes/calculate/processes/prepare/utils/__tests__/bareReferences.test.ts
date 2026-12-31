import { afterEach, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

import * as templates from '../compileGraph/utils/compileTemplates';

const root = { $ref: '#' };
const a = { $ref: '#/$defs/A' };
const b = { $ref: '#/$defs/B' };
const rows = (layout: object) => ({
  type: 'object',
  properties: { id: { type: 'number' }, rows: { type: 'array', ...layout } },
});
const nested = { id: 1, rows: [{ id: 2, rows: [{ id: 3 }] }] };
const tuple = { id: 1, rows: [{ id: 26 }, { id: 2, rows: [{ id: 26 }, { id: 3 }] }] };

afterEach(() => {
  vi.restoreAllMocks();
});

it.each([
  ['items pointing to the root', rows({ items: root }), nested, '/rows/0/rows/0/id'],
  [
    'items pointing to a definition that lists itself',
    { ...rows({ items: a }), $defs: { A: rows({ items: a }) } },
    nested,
    '/rows/0/rows/0/id',
  ],
  [
    'prefixItems and its tail',
    rows({ prefixItems: [root], items: root }),
    tuple,
    '/rows/1/rows/1/id',
  ],
  [
    'a tuple with additionalItems',
    rows({ items: [root], additionalItems: root }),
    tuple,
    '/rows/1/rows/1/id',
  ],
  [
    'a property pointing to the root below a list',
    rows({ items: { type: 'object', properties: { next: root } } }),
    { id: 1, rows: [{ next: { id: 2, rows: [{ next: { id: 3 } }] } }] },
    '/rows/0/next/rows/0/next/id',
  ],
  [
    'two definitions in a ring',
    { ...rows({ items: a }), $defs: { A: rows({ items: b }), B: rows({ items: a }) } },
    nested,
    '/rows/0/rows/0/id',
  ],
] as const)('ends compilation of bare references for %s', (_, schema, value, path) => {
  const compile = templates.compileTemplates;
  const calls = vi.spyOn(templates, 'compileTemplates');
  calls.mockImplementation((...parameters) => {
    if (calls.mock.calls.length > 32) throw Error('Unbounded template expansion');
    return compile(...parameters);
  });
  const form = nodeFromJSONSchema({
    jsonSchema: schema as AuthoredSchema,
    defaultValue: value as never,
  });
  expect(form.find(path)?.value).toBe(3);
  expect(form.outputValue).toEqual(value);
});
