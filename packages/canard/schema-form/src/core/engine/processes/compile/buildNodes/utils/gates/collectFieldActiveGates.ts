import { createBlueprintGate } from '../../../../../structures/blueprint';
import { map } from '@winglet/common-utils/array';

import type { Dictionary } from '@aileron/declare';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import { SCHEMA_GROUP } from '@/schema-form/core/engine/foundations/constants/schemaGroup';

import type {
  BlueprintGate,
  PropertyDeclaration,
} from '../../../../../structures/blueprint';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { statesCondition } from '../../../utils/analyze/statesCondition';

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
    appendSegment(owner.schemaPath, SCHEMA_GROUP.controls),
    CONTROL_KEY.fields,
  );
  return Object.freeze(
    map(
      groups,
      (group: { controls?: Dictionary<unknown> }, index: number) => {
        const active = group.controls?.active;
        return !statesCondition(active)
          ? undefined
          : createBlueprintGate({
              kind: CONTROL_KEY.active,
              schemaPath: appendSegment(
                appendSegment(appendSegment(path, index), SCHEMA_GROUP.controls),
                CONTROL_KEY.active,
              ),
              condition: active,
              isFieldsEntry: true,
              ...(owner.gates.length ? { appliesWhen: owner.gates } : {}),
            });
      },
    ),
  );
}
