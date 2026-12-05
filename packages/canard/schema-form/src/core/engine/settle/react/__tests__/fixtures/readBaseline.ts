import type {
  Field,
  Reading,
} from '../../../../__tests__/step-reference/types';
import type { FieldReading, SolvedBaseline } from '../../../types/solvedState';
import { readFieldPath } from './readFieldPath';
import { toModelValue } from './toModelValue';

/**
 * Bind live reference readings to lifetime identities used by the reactions.
 * @param fields - Current occurrence layout for looking up slots.
 * @param readings - Solution indexed by instance before or after working writes.
 * @returns The reaction channels of this solution, with inert departure metadata.
 */
export function readBaseline(
  fields: readonly Field[],
  readings: ReadonlyMap<number, Reading>,
): SolvedBaseline {
  const root = fields[0];
  const output = toModelValue(root && readings.get(root.slot.instance)?.output);
  const context = {};
  const live = new Map<number, FieldReading>();
  for (const [index, field] of fields.entries()) {
    const { instance } = field.slot;
    const reading = readings.get(instance);
    if (!reading?.isLive) continue;
    if (reading.strategy === undefined)
      throw new Error('Expected a live strategy');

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
        schemaPath: field.template.schemaPath,
        jsonSchema: {},
        parentValue: null,
        parentJSONSchema: null,
        rootValue: output,
        rootJSONSchema: {},
        context,
      },
    });
  }
  return { output, fields: live, context };
}
