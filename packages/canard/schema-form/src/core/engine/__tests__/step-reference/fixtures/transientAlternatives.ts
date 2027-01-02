import type { BlueprintSchema } from '../../../structures/blueprint';
import { itemFolds } from '../itemFolds';

/**
 * Open a numeric alternative, write to it, then close it in one operation.
 * @param path - Address shared by the alternatives.
 * @returns The phase field's schema.
 */
function phaseField(path: string): BlueprintSchema {
  return {
    type: 'number',
    controls: {
      inject: (value: unknown) => {
        if (value === 1) return { '/numeric': true, '/phase': 2 };
        if (value === 2) return { [path]: 7, '/phase': 3 };
        if (value === 3) return { '/numeric': false };
        return {};
      },
    },
  };
}

/** The same reaction sequence across an item fold and across two child addresses. */
export const transientAlternatives = [
  {
    name: 'item-fold-live-only-mid-operation',
    container: '/list',
    schema: {
      ...itemFolds,
      properties: {
        ...itemFolds.properties,
        phase: phaseField('/list/0'),
      },
    },
    initial: { numeric: true, list: [4], phase: 0 },
    intermediate: { numeric: false, list: ['7'], phase: 3 },
    reopened: [7],
  },
  {
    name: 'container-child-live-only-mid-operation',
    container: '/value',
    schema: {
      type: 'object',
      properties: {
        numeric: { type: 'boolean' },
        phase: phaseField('/value/0'),
      },
      allOf: [
        {
          controls: { active: '!./numeric' },
          properties: {
            value: { type: 'object', properties: { '0': { type: 'string' } } },
          },
        },
        {
          controls: { active: './numeric' },
          properties: {
            value: { type: 'array', items: { type: 'number' } },
          },
        },
      ],
    },
    initial: { numeric: true, value: [4], phase: 0 },
    intermediate: { numeric: false, phase: 3 },
    reopened: undefined,
  },
] satisfies {
  name: string;
  container: string;
  schema: BlueprintSchema;
  initial: Record<string, unknown>;
  intermediate: Record<string, unknown>;
  /** What the container shows once the first alternative applies again. */
  reopened: unknown;
}[];
