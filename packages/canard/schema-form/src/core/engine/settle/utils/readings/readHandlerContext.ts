import type { InstanceId } from '../../types/address';
import type { HandlerContext, SolvedBaseline } from '../../types/solvedState';

/**
 * Read the handler context of one live occurrence from a sealed view, when a handler or a
 * resolver is about to be called. The reading keeps only its own coordinates; the root value,
 * the form context, the root schema and the parent's value and schema are read by key from the
 * same view, so every member describes that one view. Keys follow the model's order, `context`
 * last.
 * @param view - Sealed view the handler observes: the firing Solve's view for an injection, the
 *   preceding successful commit for a departure resolver
 * @param instance - Lifetime of the occurrence, live in `view`
 * @returns A fresh context object; the caller isolates its values before a user call
 * @throws When `view` has no reading for `instance`, lacks the reading's parent or has no root
 *   schema, none of which happens for an occurrence live in `view`
 */
export function readHandlerContext(
  view: SolvedBaseline,
  instance: InstanceId,
): HandlerContext {
  const reading = view.fields.get(instance);
  if (!reading) throw new Error(`The view has no reading for ${instance}`);
  const parent =
    reading.parent === undefined ? undefined : view.fields.get(reading.parent);
  if (reading.parent !== undefined && !parent)
    throw new Error(`The view lacks the parent of ${reading.context.dataPath}`);
  const { dataPath, schemaPath, jsonSchema } = reading.context;
  const { rootJSONSchema } = view;
  if (rootJSONSchema === undefined)
    throw new Error(`The view of ${dataPath} has no root schema`);
  return {
    dataPath,
    schemaPath,
    jsonSchema,
    parentValue: parent ? parent.output : null,
    parentJSONSchema: parent ? parent.context.jsonSchema : null,
    rootValue: view.output,
    rootJSONSchema,
    context: view.context,
  };
}
