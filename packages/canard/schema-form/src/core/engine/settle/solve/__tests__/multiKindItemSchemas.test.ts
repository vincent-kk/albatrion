import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../types/jsonSchema';

/** The wildcard declaration supplies a union at every position. */
const items = {
  type: ['string', 'number'],
  title: 'Item',
} satisfies AuthoredSchema;

it('publishes each multi-kind item schema as if its routes were solved alone', () => {
  const base = { type: 'array', items } satisfies AuthoredSchema;
  const withFirstPosition = {
    ...base,
    allOf: [
      {
        controls: { active: '../narrow' },
        prefixItems: [{ type: 'number', maximum: 10 }],
      },
    ],
  } satisfies AuthoredSchema;

  /** Mount the same host pattern with the array's desired authored routes. */
  const mount = (list: AuthoredSchema, values: readonly unknown[]) =>
    nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { narrow: { type: 'boolean' }, list },
      },
      defaultValue: { narrow: true, list: values },
    });
  const both = mount(withFirstPosition, [2, 'tail']);
  const first = mount(withFirstPosition, [2]);
  const tail = mount(base, ['tail']);

  const schema0 = both.find('/list/0')?.jsonSchema;
  const schema1 = both.find('/list/1')?.jsonSchema;
  expect(schema0).toStrictEqual(first.find('/list/0')?.jsonSchema);
  expect(schema1).toStrictEqual(tail.find('/list/0')?.jsonSchema);
  expect(schema0).toMatchObject({ type: ['number'], maximum: 10 });
  expect(schema1).toMatchObject({ type: ['string', 'number'] });
});

/** Wildcard item facets shared by the prefix and tail positions. */
const sharedFacetList = {
  type: ['array', 'boolean'],
  anyOf: [{ items }],
} satisfies AuthoredSchema;

/**
 * Mount the wildcard item declaration at two positions.
 * @param includeOverlay - Whether a gated prefix shape is authored at the first position.
 * @returns The field tree with the wildcard enabled and the prefix gate closed.
 */
const mountItemFacets = (includeOverlay: boolean) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { base: { type: 'boolean' }, overlay: { type: 'boolean' } },
      allOf: [
        {
          controls: { active: './base' },
          properties: { list: sharedFacetList },
        },
        ...(includeOverlay
          ? ([
              {
                controls: { active: './overlay' },
                properties: {
                  list: {
                    type: 'array',
                    prefixItems: [
                      {
                        controls: { active: '/overlay' },
                        type: ['number', 'array'],
                      },
                    ],
                  },
                },
              },
            ] satisfies AuthoredSchema[])
          : []),
      ],
    },
    defaultValue: { base: true, overlay: false, list: [2, 'tail'] },
  });

it('computes each item kind when two positions share the same selected item facets', () => {
  const both = mountItemFacets(true);
  const baseOnly = mountItemFacets(false);
  expect(both.find('/list/1')?.jsonSchema).toStrictEqual(
    baseOnly.find('/list/0')?.jsonSchema,
  );
  expect(both.find('/list/1')?.jsonSchema).toMatchObject({
    type: ['string', 'number'],
    title: 'Item',
  });
});

describe('pending decision A117: an alternative-carried item declaration beside a second shape reads every kind', () => {
  // The model gives ['string', 'number']. This row changes with the unit that settles A117.
  it('publishes the current schema for /list/0', () => {
    const both = mountItemFacets(true);
    expect(both.find('/list/0')?.jsonSchema).toMatchObject({
      type: ['object', 'array', 'string', 'number', 'integer', 'boolean'],
      nullable: true,
      title: 'Item',
    });
  });
});
