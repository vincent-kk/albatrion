import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';

/** A formula that watches a trailing position its array may hide. */
export const trimmedWatchSchema = {
  type: 'object',
  properties: {
    source: { type: 'string' },
    value: {
      type: 'string',
      controls: { derived: '../source', watch: ['../list/1'] },
    },
    list: {
      type: 'array',
      items: { type: 'string', nullable: true, options: { omitEmpty: false } },
      options: { omitTrailingEmpty: true },
    },
  },
} satisfies BlueprintSchema;
