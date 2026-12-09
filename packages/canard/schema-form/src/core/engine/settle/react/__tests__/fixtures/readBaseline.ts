import { handlerContext } from '../../../../__tests__/step-reference/handlerContext';
import type { Projection } from '../../../../__tests__/step-reference/project';
import type {
  Field,
  FormContext,
  Reading,
} from '../../../../__tests__/step-reference/types';
import type { FieldReading, SolvedBaseline } from '../../../types/solvedState';
import { readFieldPath } from './readFieldPath';
import { readHandlerContext } from './readHandlerContext';
import { toModelValue } from './toModelValue';

/**
 * Bind live reference readings to lifetime identities used by the reactions.
 * @param fields - Current occurrence layout for looking up slots.
 * @param readings - Solution indexed by instance before or after working writes.
 * @param solved - The reference's projection and form context of this solution, when a handler
 *   context is read from it: each reading then carries the reference's schema coordinates and the
 *   view its root schema and form context. Without it schemas are empty and the form context is `{}`.
 * @returns The reaction channels of this solution, with inert departure metadata.
 */
export function readBaseline(
  fields: readonly Field[],
  readings: ReadonlyMap<number, Reading>,
  solved?: { readonly projection: Projection; readonly context: FormContext },
): SolvedBaseline {
  const root = fields[0];
  const output = toModelValue(root && readings.get(root.slot.instance)?.output);
  const readContext = (field: Field) =>
    solved &&
    readHandlerContext(handlerContext(field, solved.projection, solved.context));
  const rootContext = root && readContext(root);
  const context = rootContext ? rootContext.context : {};
  const live = new Map<number, FieldReading>();
  for (const [index, field] of fields.entries()) {
    const { instance } = field.slot;
    const reading = readings.get(instance);
    if (!reading?.isLive) continue;
    if (reading.strategy === undefined)
      throw new Error('Expected a live strategy');

    const coordinates = readContext(field);
    live.set(instance, {
      instance,
      // Reactions never read the selected template; publication does.
      template: 0,
      strategy: reading.strategy,
      parent: field.parent?.slot.instance,
      path: readFieldPath(field),
      // The reference lists fields in layout preorder, so its index orders like the engine's rank.
      rank: [index],
      types: reading.types,
      value: toModelValue(reading.value),
      output: toModelValue(reading.output),
      flags: { visible: true, readOnly: false, disabled: false },
      injectDeclarations: reading.handlers?.map(String) ?? [],
      departure: {
        hasOwnSetting: false,
        declaration: String(field.template.order),
        reportingDeclaration: { id: field.template.order, order: [] },
      },
      context: {
        dataPath: field.path,
        schemaPath: coordinates?.schemaPath ?? field.template.schemaPath,
        jsonSchema: coordinates?.jsonSchema ?? {},
      },
    });
  }
  return {
    output,
    fields: live,
    context,
    rootJSONSchema: rootContext ? rootContext.rootJSONSchema : {},
  };
}
