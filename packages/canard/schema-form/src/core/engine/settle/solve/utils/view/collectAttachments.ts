import type { BlueprintExpression } from '../../../../blueprint';
import type {
  FieldReading,
  InjectAttachment,
  SolvedView,
} from '../../../types/solvedState';
import type { ProjectedField } from '../../types/projectedField';
import { readSelectedControl } from '../selection/readSelectedControl';
import { readInjectHandler } from './readInjectHandler';

/**
 * List the cumulative rule attachments of one live field.
 * @param field - Field with complete selected declarations
 * @param reading - Currently published metadata and instance binding
 * @param expressions - Compiled controls from the current blueprint
 * @returns Injection and reset occurrences without executing either
 */
export const collectAttachments = (
  field: ProjectedField,
  reading: FieldReading,
  expressions: ReadonlyMap<string, BlueprintExpression>,
): { injects: InjectAttachment[]; resets: SolvedView['resetInteraction'] } => {
  const injects: InjectAttachment[] = [];
  const resets: SolvedView['resetInteraction'][number][] = [];
  const structural = field.selected.filter(
    ({ role }) => role === 'declaration',
  );
  const arrayPositions = field.source.path.filter(
    (name) => typeof name === 'number',
  );
  for (const declaration of field.selected) {
    if (declaration.context === 'declaration' && structural.length !== 1)
      continue;
    const injection = readSelectedControl([declaration], 'injectTo');
    if (injection) {
      const { schemaPath, value } = injection;
      const handler = readInjectHandler(value, expressions.get(schemaPath));
      if (handler)
        injects.push({
          rule: {
            instance: reading.instance,
            declaration: schemaPath,
            schemaPath,
          },
          order: declaration.order,
          preorder: declaration.id,
          arrayPositions,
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
        resets.push({
          rule: {
            instance: reading.instance,
            declaration: schemaPath,
            schemaPath,
          },
          predicate,
          context: { ...reading.context, schemaPath },
          ...(declaration.controlHost !== undefined && {
            host: declaration.controlHost,
          }),
        });
    }
  }
  return { injects, resets };
};
