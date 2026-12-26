import type { Fn } from '@aileron/declare';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import { SCHEMA_GROUP } from '@/schema-form/core/engine/foundations/constants/schemaGroup';

import type { AnalysisContext } from '../../types/analysis';
import { readSchemaObject } from '../../utils/analyze/readSchemaObject';

/**
 * Visit every controls group that can hold executable controls: each declaration's own, then its `fields` entries'.
 * @param nodes - Completed templates; a declaration several of them share is visited once, at the first
 * @param visit - Receives the group and its location; a declaration that only validates is skipped
 */
export const visitControlGroups = (
  nodes: AnalysisContext['nodes'],
  visit: Fn<
    [
      controls: NonNullable<ReturnType<typeof readSchemaObject>['controls']>,
      path: string,
    ]
  >,
): void => {
  const visited = new Set<number>();
  for (let nodeIndex = 0; nodeIndex < nodes.length; nodeIndex++) {
    const declarations = nodes[nodeIndex].declarations;
    for (
      let declarationIndex = 0;
      declarationIndex < declarations.length;
      declarationIndex++
    ) {
      const declaration = declarations[declarationIndex];
      if (visited.has(declaration.id) || declaration.isValidationOnly) continue;
      visited.add(declaration.id);
      const controls = readSchemaObject(declaration.schema).controls;
      if (!controls) continue;
      const fields = controls.fields;
      for (
        let groupIndex = -1;
        groupIndex < (fields?.length ?? 0);
        groupIndex++
      ) {
        const groupControls =
          groupIndex < 0 ? controls : fields[groupIndex].controls;
        if (!groupControls) continue;
        const groupPath =
          groupIndex < 0
            ? appendSegment(declaration.schemaPath, SCHEMA_GROUP.controls)
            : appendSegment(
                appendSegment(
                  appendSegment(
                    appendSegment(declaration.schemaPath, SCHEMA_GROUP.controls),
                    CONTROL_KEY.fields,
                  ),
                  groupIndex,
                ),
                SCHEMA_GROUP.controls,
              );
        visit(groupControls, groupPath);
      }
    }
  }
};
