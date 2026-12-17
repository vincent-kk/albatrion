import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';

/** A condition that attaches calculations to two fields that are already live. */
export const liveRuleSchema = {
  type: 'object',
  properties: {
    flag: { type: 'boolean' },
    source: { type: 'string' },
    target: { type: 'string' },
    receipt: { type: 'string' },
  },
  allOf: [
    {
      controls: { active: './flag' },
      properties: {
        target: { type: 'string', controls: { derived: '../source' } },
        source: {
          type: 'string',
          controls: { injectTo: (value: unknown) => ({ '../receipt': value }) },
        },
      },
    },
  ],
} satisfies BlueprintSchema;
