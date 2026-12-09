import { map } from '@winglet/common-utils/array';

import type { Dictionary } from '@aileron/declare';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { BlueprintGate, PropertyDeclaration } from '../../../types/node';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { createBlueprintGate } from './createBlueprintGate';

/**
 * Compile the active clause of each child-addressed control at its owner's frame.
 * @param owner - Declaration containing the fields groups and their enclosing gates.
 * @returns One optional gate per authored group, or undefined when there are no groups.
 */
export function collectFieldActiveGates(
  owner: Pick<PropertyDeclaration, 'schema' | 'schemaPath' | 'gates'>,
): readonly (BlueprintGate | undefined)[] | undefined {
  const groups = readSchemaObject(owner.schema).controls?.fields;
  if (!groups?.length) return;
  const path = appendSegment(
    appendSegment(owner.schemaPath, 'controls'),
    'fields',
  );
  return Object.freeze(
    map(
      groups,
      ({ controls }: { controls?: Dictionary<unknown> }, index: number) =>
        controls?.active === undefined
          ? undefined
          : createBlueprintGate({
              kind: 'active',
              schemaPath: appendSegment(
                appendSegment(appendSegment(path, index), 'controls'),
                'active',
              ),
              condition: controls.active,
              ...(owner.gates.length ? { appliesWhen: owner.gates } : {}),
            }),
    ),
  );
}
