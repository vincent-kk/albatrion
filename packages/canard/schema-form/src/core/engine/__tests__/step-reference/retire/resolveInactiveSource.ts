import { clone } from '@winglet/common-utils/object';

import { callbackContext } from '../callbackContext';
import { pointer } from '../pointer';
import { readFormOutput } from '../readFormOutput';
import type {
  DeclarationFailure,
  Field,
  InactiveResolver,
  State,
  Value,
} from '../types';

/**
 * Resolve the replacement source using the departing instance's previous commit.
 * @param before - Last successful state of the form.
 * @param field - Lifetime ending in this operation.
 * @param declaration - Static replacement or authored resolver.
 * @param declarationPath - Authored location of the selected inactive rule.
 * @param listeners - Pure resolvers attached to that lifetime in registration order.
 * @param recordFailure - Operation-local callback for thrown resolver evaluations.
 * @returns Last supplied listener result, the declaration result, or absence.
 */
export function resolveInactiveSource(
  before: State | undefined,
  field: Field,
  declaration: Value,
  declarationPath: string | undefined,
  listeners: readonly InactiveResolver[] | undefined,
  recordFailure: (failure: DeclarationFailure) => void,
): Value {
  if (!listeners?.length && typeof declaration !== 'function')
    return declaration;
  const { instance } = field.slot;
  const previous = [...(before?.committed ?? [])].find(
    ([, reading]) => reading.instance === instance,
  );
  if (!before || !previous) return undefined;
  const [dataPath] = previous;
  const rootValue = before.committed.get('')?.output;
  const callbacks = before.committedCallbacks;
  const schema = callbacks?.schemas.get(dataPath);
  const parentSchema =
    dataPath === ''
      ? null
      : (callbacks?.schemas.get(pointer(dataPath, '..'))?.jsonSchema ??
        field.parent?.template.schema ??
        null);
  const inputs = callbackContext(
    dataPath,
    schema ?? {
      schemaPath: field.template.schemaPath,
      jsonSchema: field.template.schema,
    },
    parentSchema,
    {
      rootValue,
      rootJSONSchema: callbacks?.schemas.get('')?.jsonSchema ?? {},
      context: callbacks?.context ?? before.context,
    },
  );
  const held = readFormOutput(rootValue, dataPath);
  let result: Value;
  const registered = [...new Set(listeners)];
  for (const [index, resolver] of [...registered, declaration].entries()) {
    const isAuthored = index === registered.length;
    if (isAuthored && result !== undefined) break;
    try {
      const value =
        typeof resolver === 'function'
          ? resolver(clone(held), clone(inputs))
          : resolver;
      if (value !== undefined) result = value;
    } catch (cause) {
      recordFailure({
        kind: 'inactive',
        path: dataPath,
        instance,
        declaration: field.template.order,
        schemaPath: isAuthored
          ? (declarationPath ??
            field.template.schemaPath + '/controls/inactiveValue')
          : field.template.schemaPath + '/onInactive/' + index,
        cause,
      });
    }
  }
  return result;
}
