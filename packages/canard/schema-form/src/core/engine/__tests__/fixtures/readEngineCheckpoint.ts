import type { FieldNode } from '@/schema-form/core/surface';

import { readEngineSettlement } from './readEngineSettlement';

/**
 * Read each published output, authored attachment and committed default mark.
 * @param root - Engine root with a completed settlement or diagnostic view.
 * @returns Observations indexed by published data address.
 */
export function readEngineCheckpoint(root: FieldNode) {
  const { state } = readEngineSettlement(root);
  const fields = (state.diagnostic ?? state.baseline).fields;
  const readings = new Map(
    [...fields].map(([instance, field]) => [
      field.context.dataPath,
      {
        output: field.output,
        types: field.types,
        attachments: field.injectDeclarations,
        hasTakenDefault:
          state.baseline.fields.has(instance) &&
          state.memory.get(instance)?.hasTakenDefault === true,
      },
    ]),
  );
  if (readings.size !== fields.size)
    throw new Error('Multiple fields at one published address');
  return readings;
}
