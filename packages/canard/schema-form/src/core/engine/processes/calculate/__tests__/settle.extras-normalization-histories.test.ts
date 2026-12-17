import { describe, expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { WriteOption } from '../../../foundations/types/value';
import { dispatchMount, dispatchWriteInput } from '../../dispatch';
import { runOnStepReference } from './fixtures/runOnStepReference';

/**
 * Mount the first input and write the rest through the input entry while the reference follows every operation; the
 * caller's inputs must stay as they were given.
 * @param schema - Authored schema
 * @param inputs - Mounted input, then written inputs
 * @param option - Write option of the input at a position
 */
const writeInputs = (
  schema: BlueprintSchema,
  inputs: readonly unknown[],
  option: (index: number) => WriteOption,
) => {
  runOnStepReference(schema, () => {
    const { root } = createDispatchTree(schema);
    inputs.forEach((input, index) => {
      const before = structuredClone(input);
      if (index === 0) dispatchMount(root, input);
      else dispatchWriteInput(root, input, option(index));
      expect(input).toStrictEqual(before);
    });
  });
};

// The removed tests compared two extras copy routes of the earlier engine; each history is now compared with the reference.
describe('extras normalization histories settle as the reference does', () => {
  it('preserves frozen-input observations and references across extras normalization', () => {
    writeInputs(
      { type: 'object', properties: { known: { type: 'number' } } },
      [
        Object.freeze({ known: 1, absent: undefined }),
        Object.freeze(JSON.parse('{"__proto__":{"safe":true},"kept":2}')),
        Object.freeze({ kept: 3, appended: 4 }),
        Object.freeze({ kept: 3, appended: 4 }),
        Object.freeze({ known: 2 }),
        Object.freeze({}),
      ],
      (index) => (index === 2 ? WriteOption.Merge : WriteOption.Overwrite),
    );
  });

  it.each([false, true])(
    'retains full observations and deliveries with declared child=%s',
    (declared) => {
      writeInputs(
        {
          type: 'object',
          properties: {
            flag: { type: 'boolean' },
            h: {
              type: 'object',
              properties: declared ? { known: { type: 'number' } } : {},
              allOf: [
                {
                  controls: { active: '../flag' },
                  properties: { gated: { type: 'string' } },
                },
              ],
            },
          },
        },
        [
          {
            flag: true,
            h: JSON.parse(
              '{"known":1,"gated":"G","first":2,"__proto__":{"safe":true}}',
            ),
          },
          { flag: true, h: { known: 2, next: 3, first: 4 } },
          { flag: false, h: { last: 5 } },
          { flag: true, h: { known: 2, next: 3, first: 4, last: 5 } },
          { flag: true, h: { known: 2, next: 3, first: 4, last: 5 } },
          { flag: true, h: {} },
        ],
        (index) => (index < 4 ? WriteOption.Merge : WriteOption.Overwrite),
      );
    },
  );
});
