import { isArray } from '@winglet/common-utils/filter';

import { generateForm } from '../../../../__tests__/step-reference/generateForm';
import { isRecord } from '../../../../__tests__/step-reference/isRecord';

/**
 * Supplement a generated history with rare, actually exercised reaction shapes.
 * @param seed - Scalar form seed, with no structural conflicts at reserved test keys.
 * @returns The original workload with an independent default-opened branch and callback writes.
 */
export function generateReactionForm(
  seed: number,
): ReturnType<typeof generateForm> {
  const form = generateForm(seed);
  const { properties, allOf } = form.schema;
  return {
    ...form,
    schema: {
      ...form.schema,
      properties: {
        ...(isRecord(properties) ? properties : {}),
        readiness: { type: 'string', default: 'ready' },
        sensor: {
          type: 'string',
          controls: {
            injectTo(value: unknown) {
              if (value === 'fail') throw new Error('unavailable sensor');
              return [
                ['../record', undefined],
                ['../marker', seed],
              ];
            },
          },
        },
        marker: { type: 'number' },
      },
      allOf: [
        ...(isArray(allOf) ? allOf : []),
        {
          controls: { active: './readiness === "ready"' },
          properties: { openedChoice: { type: 'number', default: seed } },
        },
      ],
    },
    operations: [
      ...form.operations.slice(0, 1),
      { operation: { path: '/sensor', value: 'fail' } },
      { operation: { path: '/sensor', value: 'recover' } },
      ...form.operations.slice(1),
    ],
  };
}
