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
  const { publishedFields } = readEngineSettlement(root);
  const entries = [...publishedFields].map(([, field]) => {
    if (
      !isRecord(field) ||
      !isRecord(field.context) ||
      typeof field.context.dataPath !== 'string' ||
      !isArray(field.injectDeclarations) ||
      !isArray(field.types)
    )
      throw new Error('Expected a published field reading');
    return [
      field.context.dataPath,
      {
        output: field.output,
        types: field.types,
        attachments: field.injectDeclarations,
        get hasTakenDefault(): boolean {
          throw new Error('Settlement observation unavailable: committed default mark');
        },
      },
    ] as const;
  });
  const readings = new Map(entries);
  if (readings.size !== publishedFields.size)
    throw new Error('Multiple fields at one published address');
  return readings;
}
