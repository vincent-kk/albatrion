import { isArray } from '@winglet/common-utils/filter';

import type { FieldNode } from '@/schema-form/core/surface';

import { isRecord } from '../step-reference/isRecord';
import { readEngineSettlement } from './readEngineSettlement';

/**
 * Read each published output, authored attachment and committed default mark.
 * @param root - Engine root with a completed settlement or diagnostic view.
 * @returns Observations indexed by published data address.
 */
export function readEngineCheckpoint(root: FieldNode) {
  const { baselineFields, publishedFields, memory } =
    readEngineSettlement(root);
  const entries = [...publishedFields].map(([instance, field]) => {
    if (
      !isRecord(field) ||
      !isRecord(field.context) ||
      typeof field.context.dataPath !== 'string' ||
      !isArray(field.injectDeclarations) ||
      !isArray(field.types)
    )
      throw new Error('Expected a published field reading');
    const mark = memory.get(instance);
    return [
      field.context.dataPath,
      {
        output: field.output,
        types: field.types,
        attachments: field.injectDeclarations,
        hasTakenDefault:
          baselineFields.has(instance) &&
          isRecord(mark) &&
          mark.hasTakenDefault === true,
      },
    ] as const;
  });
  const readings = new Map(entries);
  if (readings.size !== publishedFields.size)
    throw new Error('Multiple fields at one published address');
  return readings;
}
