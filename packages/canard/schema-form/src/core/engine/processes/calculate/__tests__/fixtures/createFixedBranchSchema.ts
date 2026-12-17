import type { BlueprintSchema } from '../../../../structures/blueprint';

/**
 * Build a form whose live width and payload stay fixed while the authored `oneOf` branch count varies.
 * `kind` selects branch `kind_<index>` through an `active` equality; every branch has three defaulted payloads.
 * @param count - Number of branches; at least five when a history switches between `kind_0` and `kind_4`
 * @returns The authored schema
 */
export const createFixedBranchSchema = (count: number): BlueprintSchema => ({
  type: 'object',
  properties: {
    common: { type: 'string', default: 'shared' },
    kind: { type: 'string', default: 'kind_0' },
  },
  oneOf: Array.from({ length: count }, (_, index) => ({
    controls: { active: `./kind === 'kind_${index}'` },
    properties: {
      [`payload_${index}_a`]: { type: 'string', default: `a_${index}` },
      [`payload_${index}_b`]: { type: 'number', default: index },
      [`payload_${index}_c`]: { type: 'boolean', default: index % 2 === 0 },
    },
  })),
});
