// Frozen for judge W from src/core/engine/settle/solve/utils/view/collectAttachments.ts at 544b08ba1.
import type { BlueprintExpression } from '@/schema-form/core/engine/blueprint';
import type {
  FieldReading,
  InjectAttachment,
  SolvedView,
} from '@/schema-form/core/engine/settle/types/solvedState';
import type { ProjectedField } from '@/schema-form/core/engine/settle/solve/types/projectedField';
import { readSelectedControl } from '../selection/readSelectedControl';
import { readInjectHandler } from './readInjectHandler';

/**
 * List the cumulative rule attachments of one live field.
 * @param field - Field with complete selected declarations
 * @param reading - Metadata and instance binding of the live field
 * @param expressions - Compiled controls from the current blueprint
 * @returns Injection and reset occurrences without executing either, absent for an unattached field
 */
export const collectAttachments = (
  field: ProjectedField,
  reading: Pick<FieldReading, 'instance' | 'context'>,
  expressions: ReadonlyMap<string, BlueprintExpression>,
):
  | {
      injects?: InjectAttachment[];
      resets?: SolvedView['resetInteraction'][number][];
    }
  | undefined => {
  let injects: InjectAttachment[] | undefined;
  let resets: SolvedView['resetInteraction'][number][] | undefined;
  let arrayPositions: number[] | undefined;
  for (const declaration of field.facets) {
    const injection = readSelectedControl([declaration], 'injectTo');
    if (injection) {
      const { schemaPath, value } = injection;
      const handler = readInjectHandler(value, expressions.get(schemaPath));
      if (handler)
        (injects ??= []).push({
          rule: {
            instance: reading.instance,
            declaration: schemaPath,
            schemaPath,
          },
          order: declaration.order,
          preorder: declaration.id,
          arrayPositions: (arrayPositions ??= field.source.path.filter(
            (name) => typeof name === 'number',
          )),
          handler,
          context: reading.context,
        });
    }
    const reset = readSelectedControl([declaration], 'resetInteraction');
    if (reset) {
      const { schemaPath, value } = reset;
      const predicate =
        typeof value === 'boolean' ? value : expressions.get(schemaPath);
      if (predicate !== undefined)
        (resets ??= []).push({
          rule: {
            instance: reading.instance,
            declaration: schemaPath,
            schemaPath,
          },
          predicate,
          reportingDeclaration: declaration,
          context: { ...reading.context, schemaPath },
          ...(declaration.controlHost !== undefined && {
            host: declaration.controlHost,
          }),
        });
    }
  }
  return injects || resets ? { injects, resets } : undefined;
};
