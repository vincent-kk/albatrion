import { map } from '@winglet/common-utils/array';

import type { Dictionary } from '@aileron/declare';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import { SCHEMA_GROUP } from '@/schema-form/core/engine/foundations/constants/schemaGroup';

import {
  type BlueprintGate,
  type PropertyDeclaration,
  createBlueprintGate,
} from '../../../../../structures/blueprint';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { statesCondition } from '../../../utils/analyze/statesCondition';
import { listInheritedGates } from '../../../utils/children/listInheritedGates';

/**
 * Compile the active clause of each child-addressed control at its owner's frame. It waits for what makes the owner apply, and not for
 * what the parent of the field asks of it: below a field that this hides nothing shows.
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
  const appliesWhen = listInheritedGates(owner.gates);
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
              ...(appliesWhen.length ? { appliesWhen } : {}),
            });
      },
    ),
  );
}
