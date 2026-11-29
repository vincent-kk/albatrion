import { isPlainObject } from '@winglet/common-utils/filter';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { BoundDeclaration } from '../../types/boundDeclaration';

/**
 * Preserve the direct active clause when a reused edge also carries it from an ancestor.
 * @param declaration - Authored contribution bound at its blueprint data address
 * @returns Contribution containing both inherited and direct occurrences where applicable
 */
export const restoreOwnGate = (
  declaration: BoundDeclaration,
): BoundDeclaration => {
  const { schema, schemaPath, path, gates, controlHost } = declaration;
  if (
    controlHost !== undefined ||
    typeof schema !== 'object' ||
    !isPlainObject(schema.controls) ||
    schema.controls.active === undefined
  )
    return declaration;
  const activePath = appendSegment(
    appendSegment(schemaPath, 'controls'),
    'active',
  );
  const matches = gates.filter(
    (gate) => gate.kind === 'active' && gate.schemaPath === activePath,
  );
  if (matches.length === 0 || matches.some((gate) => gate.hostPath === path))
    return declaration;
  return {
    ...declaration,
    gates: [...gates, { ...matches[0], hostPath: path }],
  };
};
